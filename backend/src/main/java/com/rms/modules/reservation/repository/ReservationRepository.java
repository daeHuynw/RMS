package com.rms.modules.reservation.repository;

import com.rms.modules.reservation.entity.Reservation;
import com.rms.modules.reservation.entity.ReservationStatus;
import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Page;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ReservationRepository extends JpaRepository<Reservation, Long>, JpaSpecificationExecutor<Reservation> {

    /** Trang kết quả của ReservationQueryService: nạp sẵn bàn và khách để không N+1 khi dựng Response. */
    @Override
    @EntityGraph(attributePaths = {"table", "user"})
    Page<Reservation> findAll(Specification<Reservation> spec, Pageable pageable);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from Reservation r where r.id = :id")
    Optional<Reservation> lockById(@Param("id") Long id);

    @Query("""
            select r from Reservation r
            where r.table.id = :tableId
              and r.status in :statuses
              and r.reservationStart < :end
              and r.reservationEnd > :start
            """)
    List<Reservation> findOverlapping(
            @Param("tableId") Long tableId,
            @Param("start") Instant start,
            @Param("end") Instant end,
            @Param("statuses") List<ReservationStatus> statuses);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
            select r from Reservation r
            where r.table.id = :tableId
              and r.id <> :excludeId
              and r.status in :statuses
              and r.reservationStart < :end
              and r.reservationEnd > :start
            """)
    List<Reservation> findOverlappingExcept(
            @Param("tableId") Long tableId,
            @Param("excludeId") Long excludeId,
            @Param("start") Instant start,
            @Param("end") Instant end,
            @Param("statuses") List<ReservationStatus> statuses);

    default boolean existsOverlap(Long tableId, Instant start, Instant end, List<ReservationStatus> statuses) {
        return !findOverlapping(tableId, start, end, statuses).isEmpty();
    }

    /** Khách này đã có lượt đặt (bất kể bàn nào) chồng lên khung giờ [start, end) chưa. */
    @Query("""
            select count(r) > 0 from Reservation r
            where r.user.id = :userId
              and r.status in :statuses
              and r.reservationStart < :end
              and r.reservationEnd > :start
            """)
    boolean existsOverlapForUser(
            @Param("userId") Long userId,
            @Param("start") Instant start,
            @Param("end") Instant end,
            @Param("statuses") List<ReservationStatus> statuses);

    /**
     * Lượt đặt ở một trạng thái mà giờ bắt đầu đã tới/qua mốc cutoff. Khoá dòng (FOR UPDATE) để
     * tác vụ quét không ghi đè thao tác staff đang làm dở trên cùng lượt đặt.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from Reservation r where r.status = :status and r.reservationStart <= :cutoff")
    List<Reservation> lockDue(@Param("status") ReservationStatus status, @Param("cutoff") Instant cutoff);

    List<Reservation> findByUserIdOrderByReservationStartDesc(Long userId);

    Optional<Reservation> findFirstByUser_IdAndStatusOrderByReservationStartDesc(
            Long userId, ReservationStatus status);
}
