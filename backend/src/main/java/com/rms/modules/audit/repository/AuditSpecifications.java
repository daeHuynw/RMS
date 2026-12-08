package com.rms.modules.audit.repository;

import static com.rms.common.Likes.ESCAPE;

import com.rms.common.DateRange;
import com.rms.common.Likes;
import com.rms.modules.audit.dto.AuditSearch;
import com.rms.modules.audit.entity.AuditLog;
import jakarta.persistence.criteria.Predicate;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import org.springframework.data.jpa.domain.Specification;

/** Điều kiện WHERE động cho nhật ký audit (xem OrderSpecifications). */
public final class AuditSpecifications {

    private AuditSpecifications() {
    }

    public static Specification<AuditLog> matching(AuditSearch f, DateRange created) {
        return (root, query, cb) -> {
            List<Predicate> where = new ArrayList<>();
            if (Likes.hasText(f.action())) {
                where.add(cb.equal(root.get("action"), f.action().trim().toUpperCase(Locale.ROOT)));
            }
            if (Likes.hasText(f.targetType())) {
                where.add(cb.equal(root.get("targetType"), f.targetType().trim().toUpperCase(Locale.ROOT)));
            }
            if (f.actorId() != null) {
                where.add(cb.equal(root.get("actorId"), f.actorId()));
            }
            if (created.start() != null) {
                where.add(cb.greaterThanOrEqualTo(root.get("createdAt"), created.start()));
            }
            if (created.end() != null) {
                where.add(cb.lessThan(root.get("createdAt"), created.end()));
            }
            if (Likes.hasText(f.q())) {
                String like = Likes.contains(f.q());
                where.add(cb.or(
                        cb.like(cb.lower(root.get("detail")), like, ESCAPE),
                        cb.like(cb.lower(root.get("targetId")), like, ESCAPE)));
            }
            return cb.and(where.toArray(Predicate[]::new));
        };
    }
}
