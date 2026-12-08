package com.rms.modules.user.dto;

import java.time.LocalDate;
import org.springframework.format.annotation.DateTimeFormat;

/**
 * Bộ lọc danh sách người dùng của admin. Mọi trường đều tuỳ chọn.
 *
 * @param q      tìm trong họ tên, email, số điện thoại
 * @param role   CUSTOMER / STAFF / KITCHEN / ADMIN
 * @param active true = đang hoạt động, false = đã khoá
 * @param from   ngày tạo tài khoản từ
 * @param to     ngày tạo tài khoản đến, tính cả ngày này
 */
public record UserSearch(
        String q,
        String role,
        Boolean active,
        @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
        @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
}
