package com.rms.modules.reservation.repository;

import static com.rms.common.Likes.ESCAPE;

import com.rms.common.DateRange;
import com.rms.common.Likes;
import com.rms.modules.reservation.dto.ReservationSearch;
import com.rms.modules.reservation.entity.Reservation;
import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Predicate;
import java.util.ArrayList;
import java.util.List;
import org.springframework.data.jpa.domain.Specification;

/** Điều kiện WHERE động cho danh sách đặt bàn (xem OrderSpecifications). */
public final class ReservationSpecifications {

    private ReservationSpecifications() {
    }

    public static Specification<Reservation> matching(ReservationSearch f, DateRange start) {
        return (root, query, cb) -> {
            List<Predicate> where = new ArrayList<>();
            var table = root.join("table", JoinType.INNER);
            if (f.status() != null) {
                where.add(cb.equal(root.get("status"), f.status()));
            }
            if (start.start() != null) {
                where.add(cb.greaterThanOrEqualTo(root.get("reservationStart"), start.start()));
            }
            if (start.end() != null) {
                where.add(cb.lessThan(root.get("reservationStart"), start.end()));
            }
            if (Likes.hasText(f.area())) {
                where.add(cb.equal(cb.lower(table.get("area")), f.area().trim().toLowerCase()));
            }
            if (f.minGuests() != null) {
                where.add(cb.greaterThanOrEqualTo(root.get("guestCount"), f.minGuests()));
            }
            if (Likes.hasText(f.q())) {
                String like = Likes.contains(f.q());
                var user = root.join("user", JoinType.LEFT);
                where.add(cb.or(
                        cb.like(cb.lower(root.get("guestName")), like, ESCAPE),
                        cb.like(cb.lower(root.get("guestPhone")), like, ESCAPE),
                        cb.like(cb.lower(user.get("email")), like, ESCAPE),
                        cb.like(cb.lower(table.get("tableCode")), like, ESCAPE)));
            }
            return cb.and(where.toArray(Predicate[]::new));
        };
    }
}
