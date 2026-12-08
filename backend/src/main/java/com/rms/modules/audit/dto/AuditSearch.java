package com.rms.modules.audit.dto;

import java.time.LocalDate;
import org.springframework.format.annotation.DateTimeFormat;

/**
 * Bộ lọc nhật ký audit. Mọi trường đều tuỳ chọn.
 *
 * @param action     vd SESSION_OPENED, MENU_ITEM_UPDATED
 * @param targetType vd TABLE, MENU_ITEM, USER
 * @param actorId    id người thực hiện
 * @param q          tìm trong mô tả và mã đối tượng
 */
public record AuditSearch(
        String action,
        String targetType,
        Long actorId,
        @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
        @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
        String q) {
}
