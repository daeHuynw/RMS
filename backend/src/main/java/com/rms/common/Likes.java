package com.rms.common;

import java.util.Locale;

/** Chuỗi tìm kiếm cho LIKE: chữ thường, thoát ký tự đại diện để "%" hay "_" người dùng gõ chỉ là chữ. */
public final class Likes {

    /** Ký tự thoát dùng chung với {@code cb.like(expr, pattern, ESCAPE)}. */
    public static final char ESCAPE = '\\';

    private Likes() {
    }

    public static String contains(String text) {
        String escaped = text.trim().toLowerCase(Locale.ROOT)
                .replace("\\", "\\\\")
                .replace("%", "\\%")
                .replace("_", "\\_");
        return "%" + escaped + "%";
    }

    public static boolean hasText(String text) {
        return text != null && !text.isBlank();
    }
}
