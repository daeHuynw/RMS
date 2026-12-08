package com.rms.modules.user.repository;

import static com.rms.common.Likes.ESCAPE;

import com.rms.common.DateRange;
import com.rms.common.Likes;
import com.rms.modules.user.dto.UserSearch;
import com.rms.modules.user.entity.User;
import jakarta.persistence.criteria.Predicate;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import org.springframework.data.jpa.domain.Specification;

/** Điều kiện WHERE động cho danh sách người dùng (xem OrderSpecifications). */
public final class UserSpecifications {

    private UserSpecifications() {
    }

    public static Specification<User> matching(UserSearch f, DateRange created) {
        return (root, query, cb) -> {
            List<Predicate> where = new ArrayList<>();
            if (Likes.hasText(f.q())) {
                String like = Likes.contains(f.q());
                where.add(cb.or(
                        cb.like(cb.lower(root.get("fullName")), like, ESCAPE),
                        cb.like(cb.lower(root.get("email")), like, ESCAPE),
                        cb.like(cb.lower(root.get("phone")), like, ESCAPE)));
            }
            if (Likes.hasText(f.role())) {
                // EXISTS thay vì JOIN: một user nhiều vai không bị đếm trùng, COUNT của trang vẫn đúng.
                var sub = query.subquery(Long.class);
                var subUser = sub.from(User.class);
                var role = subUser.join("roles");
                sub.select(subUser.get("id")).where(
                        cb.equal(subUser.get("id"), root.get("id")),
                        cb.equal(role.get("name"), f.role().trim().toUpperCase(Locale.ROOT)));
                where.add(cb.exists(sub));
            }
            if (f.active() != null) {
                where.add(cb.equal(root.get("active"), f.active()));
            }
            if (created.start() != null) {
                where.add(cb.greaterThanOrEqualTo(root.get("createdAt"), created.start()));
            }
            if (created.end() != null) {
                where.add(cb.lessThan(root.get("createdAt"), created.end()));
            }
            return cb.and(where.toArray(Predicate[]::new));
        };
    }
}
