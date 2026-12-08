package com.rms.modules.order.dto;

import com.rms.modules.order.entity.OrderStatus;
import java.math.BigDecimal;
import java.time.LocalDate;
import org.springframework.format.annotation.DateTimeFormat;

/**
 * Bộ lọc danh sách đơn của staff (query string). Mọi trường đều tuỳ chọn.
 *
 * @param table    mã bàn, vd T03
 * @param from     ngày tạo đơn từ (lịch nhà hàng)
 * @param to       ngày tạo đơn đến, tính cả ngày này
 * @param q        tìm trong mã đơn, tên hoặc email khách
 */
public record OrderSearch(
        OrderStatus status,
        String table,
        @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
        @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
        BigDecimal minTotal,
        BigDecimal maxTotal,
        String q) {
}
