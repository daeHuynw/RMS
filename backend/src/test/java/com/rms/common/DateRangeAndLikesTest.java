package com.rms.common;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.rms.exception.ApiException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import org.junit.jupiter.api.Test;

class DateRangeAndLikesTest {

    private static final ZoneId VN = ZoneId.of("Asia/Ho_Chi_Minh");

    @Test
    void restaurantDaysBecomeUtcHalfOpenRanges() {
        DateRange range = DateRange.of(LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 5), VN);

        assertThat(range.start()).isEqualTo(Instant.parse("2026-11-30T17:00:00Z"));
        assertThat(range.end()).isEqualTo(Instant.parse("2026-12-05T17:00:00Z"));
    }

    @Test
    void eitherEndMayBeOpen() {
        assertThat(DateRange.of(null, null, VN)).isEqualTo(new DateRange(null, null));
        assertThat(DateRange.of(LocalDate.of(2026, 12, 1), null, VN).end()).isNull();
    }

    @Test
    void anEndBeforeTheStartIsRejected() {
        assertThatThrownBy(() -> DateRange.of(LocalDate.of(2026, 12, 5), LocalDate.of(2026, 12, 1), VN))
                .isInstanceOf(ApiException.class)
                .extracting("code").isEqualTo("INVALID_RANGE");
    }

    @Test
    void searchTextIsLowercasedAndWildcardsAreEscaped() {
        assertThat(Likes.contains("  ORD-12 ")).isEqualTo("%ord-12%");
        assertThat(Likes.contains("50%_off")).isEqualTo("%50\\%\\_off%");
        assertThat(Likes.hasText("   ")).isFalse();
        assertThat(Likes.hasText(null)).isFalse();
    }
}
