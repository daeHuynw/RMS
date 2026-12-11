package com.rms.modules.auth.service;

import com.rms.config.SecurityProperties;
import com.rms.exception.ApiException;
import com.rms.modules.auth.dto.AuthResponse;
import com.rms.modules.auth.dto.ChangePasswordRequest;
import com.rms.modules.auth.dto.LoginRequest;
import com.rms.modules.auth.dto.RegisterRequest;
import com.rms.modules.auth.dto.UpdateProfileRequest;
import com.rms.modules.auth.dto.UserResponse;
import com.rms.modules.auth.entity.RefreshToken;
import com.rms.modules.auth.repository.RefreshTokenRepository;
import com.rms.modules.role.entity.Role;
import com.rms.modules.role.repository.RoleRepository;
import com.rms.modules.user.entity.User;
import com.rms.modules.user.repository.UserRepository;
import com.rms.security.JwtService;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;



@Service
public class AuthService {

    private final JwtService jwt;

    private final UserRepository users;
    private final RoleRepository roles;
    private final PasswordEncoder passwords;
    private final RefreshTokenRepository refreshTokens;
    private final SecurityProperties security;
    private final LoginAttemptService loginAttempts;
    private final SecureRandom random = new SecureRandom();

    public AuthService(UserRepository users, RoleRepository roles, PasswordEncoder passwords, JwtService jwt,
                       RefreshTokenRepository refreshTokens, SecurityProperties security,
                       LoginAttemptService loginAttempts) {
        this.users = users;
        this.roles = roles;
        this.passwords = passwords;
        this.jwt = jwt;
        this.refreshTokens = refreshTokens;
        this.security = security;
        this.loginAttempts = loginAttempts;
    }

    @Transactional
    public UserResponse register(RegisterRequest request) {
        int passwordBytes = request.password().getBytes(StandardCharsets.UTF_8).length;
        if (passwordBytes < 8 || passwordBytes > 72) {
            throw ApiException.badRequest("VALIDATION_ERROR", "Password must be 8–72 UTF-8 bytes");
        }
        String email = request.email().trim().toLowerCase(Locale.ROOT);
        if (users.findByEmail(email).isPresent()) {
            throw ApiException.conflict("EMAIL_EXISTS", "Email already registered");
        }
        User user = new User(request.fullName().trim(), email, passwords.encode(request.password()), request.phone());
        Role customer = roles.findByName("CUSTOMER") //assign role CUSTOMER to new user
                .orElseThrow(() -> new IllegalStateException("CUSTOMER role missing"));
        user.getRoles().add(customer);
        try {
            users.saveAndFlush(user);
        } catch (DataIntegrityViolationException ex) {
            throw ApiException.conflict("EMAIL_EXISTS", "Email already registered");
        }
        return new UserResponse(
                user.getId(),
                user.getFullName(),
                user.getEmail(),
                user.getPhone(),
                user.isActive(),
                user.getRoles().stream().map(Role::getName).toList());
    }

    @Transactional
    public AuthResponse login(LoginRequest request) {
        String email = request.email().trim().toLowerCase(Locale.ROOT);
        // Đếm lần thử TRƯỚC khi kiểm mật khẩu: đang khoá thì 429 luôn, kể cả mật khẩu đúng.
        loginAttempts.acquire(email);
        User user = users.findByEmail(email).orElse(null);
        if (user == null || !user.isActive() || !passwords.matches(request.password(), user.getPasswordHash())) {
            throw ApiException.unauthorized("Invalid credentials");
        }
        loginAttempts.succeeded(email);
        return issue(user);
    }

    @Transactional
    public AuthResponse refresh(String rawToken) {
        RefreshToken current = refreshTokens.findByTokenHash(hash(rawToken)).orElse(null);
        if (current == null || !current.isUsable(Instant.now()) || !current.getUser().isActive()) {
            throw ApiException.unauthorized("Invalid refresh token");
        }
        current.revoke();
        return issue(current.getUser());
    }

    /** Xoá refresh token đã thu hồi hoặc hết hạn trước {@code cutoff}. Gọi từ RefreshTokenCleanupJob. */
    @Transactional
    public int purgeRefreshTokensBefore(Instant cutoff) {
        return refreshTokens.deleteRevokedOrExpiredBefore(cutoff);
    }

    @Transactional
    public void logout(String rawToken, Long userId) {
        RefreshToken token = refreshTokens.findByTokenHash(hash(rawToken)).orElse(null);
        if (token == null || !token.getUser().getId().equals(userId)) {
            return;
        }
        token.revoke();
    }
//issue() method generates a new access token and refresh token for the given user. It creates a list of role names from the user's roles, constructs a UserResponse object with the user's details, generates a random refresh token, saves it in the database, and returns an AuthResponse containing the access token, refresh token, expiration time, and user details.
    private AuthResponse issue(User user) {
        List<String> roleNames = user.getRoles().stream().map(Role::getName).toList();
        UserResponse body = new UserResponse(
                user.getId(), user.getFullName(), user.getEmail(), user.getPhone(), user.isActive(), roleNames);
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        String refreshToken = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        refreshTokens.save(new RefreshToken(
                user,
                hash(refreshToken),
                Instant.now().plusSeconds(security.refreshTokenDays() * 24L * 60L * 60L)));
        return new AuthResponse(
                jwt.createAccessToken(user.getId(), user.getEmail(), roleNames),
                refreshToken,
                jwt.expiresInSeconds(),
                body);
    }

    private static String hash(String raw) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(raw.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException(ex);
        }
    }


    @Transactional(readOnly = true)
    public UserResponse me(Long userId) {
        User user = users.findWithRolesById(userId).filter(User::isActive)
                .orElseThrow(() -> ApiException.unauthorized("Authentication required"));
        List<String> roleNames = user.getRoles().stream().map(Role::getName).toList();
        return new UserResponse(
                user.getId(),
                user.getFullName(),
                user.getEmail(),
                user.getPhone(),
                user.isActive(),
                roleNames);
    }

    @Transactional
    public UserResponse updateProfile(Long userId, UpdateProfileRequest request) {
        User user = users.findWithRolesById(userId).filter(User::isActive)
                .orElseThrow(() -> ApiException.unauthorized("Authentication required"));
        user.updateProfile(request.fullName().trim(), blankToNull(request.phone()));
        return me(userId);
    }

    @Transactional
    public void changePassword(Long userId, ChangePasswordRequest request) {
        User user = users.findWithRolesById(userId).filter(User::isActive)
                .orElseThrow(() -> ApiException.unauthorized("Authentication required"));
        if (!passwords.matches(request.currentPassword(), user.getPasswordHash())) {
            throw ApiException.badRequest("INVALID_PASSWORD", "Current password is incorrect");
        }
        int n = request.newPassword().getBytes(StandardCharsets.UTF_8).length;
        if (n < 8 || n > 72) {
            throw ApiException.badRequest("VALIDATION_ERROR", "Password must be 8–72 UTF-8 bytes");
        }
        user.changePassword(passwords.encode(request.newPassword()));
        // Đổi mật khẩu = mật khẩu cũ có thể đã lộ: thu hồi MỌI phiên đăng nhập của tài khoản,
        // kể cả phiên đang dùng (REVIEW B9). Thiết bị nào cũng phải đăng nhập lại bằng mật khẩu mới.
        refreshTokens.findByUser_IdAndRevokedAtIsNull(userId).forEach(RefreshToken::revoke);
    }

    private static String blankToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}