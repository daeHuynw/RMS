package com.rms.modules.reservation.service;

import com.rms.common.DateRange;
import com.rms.common.PageResponse;
import com.rms.modules.reservation.dto.ReservationDtos.Response;
import com.rms.modules.reservation.dto.ReservationSearch;
import com.rms.modules.reservation.repository.ReservationRepository;
import com.rms.modules.reservation.repository.ReservationSpecifications;
import java.time.ZoneId;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Phía "đọc" của đặt bàn: tìm, lọc, sắp xếp, phân trang cho màn staff. */
@Service
public class ReservationQueryService {

    public static final Map<String, String> SORTS = Map.of(
            "start", "reservationStart",
            "createdAt", "createdAt",
            "guests", "guestCount",
            "status", "status");

    private final ReservationRepository reservations;
    private final ZoneId zone;

    public ReservationQueryService(
            ReservationRepository reservations, @Value("${rms.time-zone:Asia/Ho_Chi_Minh}") ZoneId zone) {
        this.reservations = reservations;
        this.zone = zone;
    }

    @Transactional(readOnly = true)
    public PageResponse<Response> search(ReservationSearch filter, Pageable pageable) {
        DateRange start = DateRange.of(filter.from(), filter.to(), zone);
        return PageResponse.of(
                reservations.findAll(ReservationSpecifications.matching(filter, start), pageable),
                Response::from);
    }
}
