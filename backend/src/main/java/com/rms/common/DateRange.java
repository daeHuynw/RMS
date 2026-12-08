package com.rms.common;

import com.rms.exception.ApiException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;

/**
 * Khoảng ngày theo lịch nhà hàng, đổi sang [start, end) theo UTC để so với cột DATETIME lưu UTC.
 * Một hoặc cả hai đầu có thể bỏ trống (không lọc phía đó).
 */
public record DateRange(Instant start, Instant end) {

    public static DateRange of(LocalDate from, LocalDate to, ZoneId zone) {
        if (from != null && to != null && to.isBefore(from)) {
            throw ApiException.badRequest("INVALID_RANGE", "'to' must not be before 'from'");
        }
        return new DateRange(
                from == null ? null : from.atStartOfDay(zone).toInstant(),
                // "đến ngày 05" nghĩa là hết ngày 05: mốc cuối là 00:00 ngày 06 (không tính).
                to == null ? null : to.plusDays(1).atStartOfDay(zone).toInstant());
    }
}
