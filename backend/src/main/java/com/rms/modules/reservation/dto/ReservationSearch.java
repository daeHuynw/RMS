package com.rms.modules.reservation.dto;

import com.rms.modules.reservation.entity.ReservationStatus;
import java.time.LocalDate;
import org.springframework.format.annotation.DateTimeFormat;

/**
 * Bộ lọc danh sách đặt bàn của staff. Mọi trường đều tuỳ chọn.
 *
 * @param from      ngày bắt đầu lượt đặt từ (lịch nhà hàng)
 * @param to        đến ngày, tính cả ngày này
 * @param area      khu vực bàn, vd "Sân vườn"
 * @param minGuests số khách tối thiểu
 * @param q         tìm trong tên khách, số điện thoại, email, mã bàn
 */
public record ReservationSearch(
        ReservationStatus status,
        @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
        @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
        String area,
        Integer minGuests,
        String q) {
}
