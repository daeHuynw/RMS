package com.rms.common;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.rms.exception.ApiException;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;

class PageResponseTest {

    private static final Map<String, String> SORTS = Map.of("createdAt", "createdAt", "total", "totalAmount");

    @Test
    void acceptsOnlyTheOfferedPageSizes() {
        for (int size : new int[] {10, 20, 50, 100}) {
            assertThat(PageResponse.request(0, size, "createdAt", "desc", SORTS).getPageSize()).isEqualTo(size);
        }
        for (int size : new int[] {0, 5, 15, 101, 1000}) {
            assertThatThrownBy(() -> PageResponse.request(0, size, "createdAt", "desc", SORTS))
                    .isInstanceOf(ApiException.class)
                    .extracting("code").isEqualTo("INVALID_PAGE");
        }
    }

    @Test
    void rejectsNegativePages() {
        assertThatThrownBy(() -> PageResponse.request(-1, 20, "createdAt", "desc", SORTS))
                .isInstanceOf(ApiException.class)
                .extracting("code").isEqualTo("INVALID_PAGE");
    }

    @Test
    void mapsTheSortKeyToAnEntityFieldWithIdAsTieBreaker() {
        Pageable pageable = PageResponse.request(2, 50, "total", "asc", SORTS);

        assertThat(pageable.getPageNumber()).isEqualTo(2);
        assertThat(pageable.getSort().getOrderFor("totalAmount").getDirection()).isEqualTo(Sort.Direction.ASC);
        assertThat(pageable.getSort().getOrderFor("id").getDirection()).isEqualTo(Sort.Direction.ASC);
    }

    @Test
    void unknownSortKeysAndDirectionsAreRejectedNotPassedToTheDatabase() {
        assertThatThrownBy(() -> PageResponse.request(0, 20, "passwordHash", "desc", SORTS))
                .isInstanceOf(ApiException.class)
                .extracting("code").isEqualTo("INVALID_SORT");
        assertThatThrownBy(() -> PageResponse.request(0, 20, "createdAt", "sideways", SORTS))
                .isInstanceOf(ApiException.class)
                .extracting("code").isEqualTo("INVALID_SORT");
    }

    @Test
    void reportsTheRangeShownAndTheTotals() {
        var page = new PageImpl<>(List.of(21, 22, 23), PageRequest.of(1, 20), 43);

        PageResponse<String> response = PageResponse.of(page, n -> "#" + n);

        assertThat(response.items()).containsExactly("#21", "#22", "#23");
        assertThat(response.page()).isEqualTo(1);
        assertThat(response.size()).isEqualTo(20);
        assertThat(response.total()).isEqualTo(43);
        assertThat(response.totalPages()).isEqualTo(3);
        assertThat(response.from()).isEqualTo(21);
        assertThat(response.to()).isEqualTo(23);
    }

    @Test
    void anEmptyResultShowsZeroToZero() {
        var page = new PageImpl<Integer>(List.of(), PageRequest.of(0, 10), 0);

        PageResponse<Integer> response = PageResponse.of(page, n -> n);

        assertThat(response.from()).isZero();
        assertThat(response.to()).isZero();
        assertThat(response.totalPages()).isZero();
    }
}
