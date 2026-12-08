package com.rms.modules.order.repository;

import static com.rms.common.Likes.ESCAPE;

import com.rms.common.DateRange;
import com.rms.common.Likes;
import com.rms.modules.order.dto.OrderSearch;
import com.rms.modules.order.entity.Order;
import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Predicate;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import org.springframework.data.jpa.domain.Specification;

/**
 * Điều kiện WHERE động cho danh sách đơn (Specification pattern): mỗi bộ lọc có giá trị thêm một
 * predicate, Hibernate sinh câu SQL có tham số — không nối chuỗi nên không có SQL injection.
 */
public final class OrderSpecifications {

    private OrderSpecifications() {
    }

    public static Specification<Order> matching(OrderSearch f, DateRange created) {
        return (root, query, cb) -> {
            List<Predicate> where = new ArrayList<>();
            if (f.status() != null) {
                where.add(cb.equal(root.get("status"), f.status()));
            }
            if (Likes.hasText(f.table())) {
                var table = root.join("tableSession", JoinType.LEFT).join("table", JoinType.LEFT);
                where.add(cb.equal(cb.upper(table.get("tableCode")), f.table().trim().toUpperCase(Locale.ROOT)));
            }
            if (created.start() != null) {
                where.add(cb.greaterThanOrEqualTo(root.get("createdAt"), created.start()));
            }
            if (created.end() != null) {
                where.add(cb.lessThan(root.get("createdAt"), created.end()));
            }
            if (f.minTotal() != null) {
                where.add(cb.greaterThanOrEqualTo(root.get("totalAmount"), f.minTotal()));
            }
            if (f.maxTotal() != null) {
                where.add(cb.lessThanOrEqualTo(root.get("totalAmount"), f.maxTotal()));
            }
            if (Likes.hasText(f.q())) {
                String like = Likes.contains(f.q());
                var user = root.join("user", JoinType.LEFT);
                where.add(cb.or(
                        cb.like(cb.lower(root.get("orderNumber")), like, ESCAPE),
                        cb.like(cb.lower(user.get("fullName")), like, ESCAPE),
                        cb.like(cb.lower(user.get("email")), like, ESCAPE)));
            }
            return cb.and(where.toArray(Predicate[]::new));
        };
    }
}
