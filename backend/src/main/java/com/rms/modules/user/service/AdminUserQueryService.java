package com.rms.modules.user.service;

import com.rms.common.DateRange;
import com.rms.common.PageResponse;
import com.rms.modules.user.dto.AdminUserDtos.UserView;
import com.rms.modules.user.dto.UserSearch;
import com.rms.modules.user.entity.User;
import com.rms.modules.user.repository.UserRepository;
import com.rms.modules.user.repository.UserSpecifications;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Phía "đọc" của quản lý người dùng: tìm, lọc theo vai/trạng thái, phân trang. */
@Service
public class AdminUserQueryService {

    public static final Map<String, String> SORTS = Map.of(
            "createdAt", "createdAt",
            "name", "fullName",
            "email", "email");

    private final UserRepository users;
    private final ZoneId zone;

    public AdminUserQueryService(UserRepository users, @Value("${rms.time-zone:Asia/Ho_Chi_Minh}") ZoneId zone) {
        this.users = users;
        this.zone = zone;
    }

    @Transactional(readOnly = true)
    public PageResponse<UserView> search(UserSearch filter, Pageable pageable) {
        DateRange created = DateRange.of(filter.from(), filter.to(), zone);
        Page<User> page = users.findAll(UserSpecifications.matching(filter, created), pageable);
        if (page.isEmpty()) {
            return PageResponse.of(page, List.of());
        }
        // roles là quan hệ nhiều-nhiều: nạp ở bước 2 theo id, không fetch join khi đang phân trang.
        List<Long> ids = page.getContent().stream().map(User::getId).toList();
        Map<Long, User> withRoles = users.findWithRolesByIdIn(ids).stream()
                .collect(Collectors.toMap(User::getId, Function.identity()));
        return PageResponse.of(page, ids.stream().map(withRoles::get).map(AdminUserService::view).toList());
    }
}
