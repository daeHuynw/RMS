package com.rms.modules.audit.service;

import com.rms.common.DateRange;
import com.rms.common.PageResponse;
import com.rms.modules.audit.dto.AuditSearch;
import com.rms.modules.audit.entity.AuditLog;
import com.rms.modules.audit.repository.AuditLogRepository;
import com.rms.modules.audit.repository.AuditSpecifications;
import com.rms.modules.user.entity.User;
import com.rms.modules.user.repository.UserRepository;
import java.time.Instant;
import java.time.ZoneId;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Tìm và phân trang nhật ký audit; kèm tên người thực hiện để admin không phải tra id. */
@Service
public class AuditQueryService {

    public static final Map<String, String> SORTS = Map.of(
            "createdAt", "createdAt",
            "action", "action");

    private final AuditLogRepository logs;
    private final UserRepository users;
    private final ZoneId zone;

    public AuditQueryService(
            AuditLogRepository logs, UserRepository users, @Value("${rms.time-zone:Asia/Ho_Chi_Minh}") ZoneId zone) {
        this.logs = logs;
        this.users = users;
        this.zone = zone;
    }

    @Transactional(readOnly = true)
    public PageResponse<View> search(AuditSearch filter, Pageable pageable) {
        DateRange created = DateRange.of(filter.from(), filter.to(), zone);
        Page<AuditLog> page = logs.findAll(AuditSpecifications.matching(filter, created), pageable);
        // audit_logs chỉ lưu actor_id (không quan hệ JPA): tra tên một lần cho cả trang, không N+1.
        var actorIds = page.getContent().stream().map(AuditLog::getActorId).filter(Objects::nonNull).distinct().toList();
        Map<Long, String> names = users.findAllById(actorIds).stream()
                .collect(Collectors.toMap(User::getId, User::getFullName));
        return PageResponse.of(page, log -> View.from(log, names.get(log.getActorId())));
    }

    public record View(
            long id,
            Long actorId,
            String actorName,
            String action,
            String targetType,
            String targetId,
            String detail,
            Instant createdAt) {

        static View from(AuditLog log, String actorName) {
            return new View(
                    log.getId(),
                    log.getActorId(),
                    actorName,
                    log.getAction(),
                    log.getTargetType(),
                    log.getTargetId(),
                    log.getDetail(),
                    log.getCreatedAt());
        }
    }
}
