package com.rms.modules.order;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.rms.common.GlobalExceptionHandler;
import com.rms.common.PageResponse;
import com.rms.modules.order.controller.StaffOrderController;
import com.rms.modules.order.dto.OrderSearch;
import com.rms.modules.order.service.OrderQueryService;
import com.rms.modules.order.dto.OrderDtos.CreateRequest;
import com.rms.modules.order.dto.OrderDtos.Response;
import com.rms.modules.order.entity.OrderStatus;
import com.rms.modules.order.service.OrderService;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.data.domain.Pageable;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

class StaffOrderControllerTest {

    private OrderService orders;
    private OrderQueryService queries;
    private MockMvc mvc;

    @BeforeEach
    void setUp() {
        orders = mock(OrderService.class);
        queries = mock(OrderQueryService.class);
        mvc = MockMvcBuilders.standaloneSetup(new StaffOrderController(orders, queries))
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
    }

    @Test
    void listBindsEveryFilterAndThePageRequest() throws Exception {
        when(queries.search(any(), any())).thenReturn(new PageResponse<>(List.of(), 1, 50, 0, 0, 0, 0));

        mvc.perform(get("/api/v1/staff/orders")
                        .param("status", "COMPLETED").param("table", "T03")
                        .param("from", "2026-12-01").param("to", "2026-12-07")
                        .param("minTotal", "100000").param("maxTotal", "900000").param("q", "nguyen")
                        .param("page", "1").param("size", "50").param("sort", "total").param("dir", "asc"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.size").value(50));

        ArgumentCaptor<OrderSearch> filter = ArgumentCaptor.forClass(OrderSearch.class);
        ArgumentCaptor<Pageable> page = ArgumentCaptor.forClass(Pageable.class);
        verify(queries).search(filter.capture(), page.capture());
        assertThat(filter.getValue()).isEqualTo(new OrderSearch(
                OrderStatus.COMPLETED, "T03", LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 7),
                new BigDecimal("100000"), new BigDecimal("900000"), "nguyen"));
        assertThat(page.getValue().getPageNumber()).isEqualTo(1);
        assertThat(page.getValue().getPageSize()).isEqualTo(50);
        assertThat(page.getValue().getSort().getOrderFor("totalAmount").isAscending()).isTrue();
    }

    @Test
    void listRejectsPageSizesTheScreenDoesNotOffer() throws Exception {
        mvc.perform(get("/api/v1/staff/orders").param("size", "1000"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_PAGE"));
        verifyNoInteractions(queries);
    }

    @Test
    void listRejectsAnUnknownStatus() throws Exception {
        mvc.perform(get("/api/v1/staff/orders").param("status", "PAID"))
                .andExpect(status().isBadRequest());
        verifyNoInteractions(queries);
    }

    @Test
    void createOrderHappyPath() throws Exception {
        var response = new Response(
                99L,
                "ORD-99",
                "DINE_IN",
                OrderStatus.PENDING,
                new BigDecimal("45000"),
                BigDecimal.ZERO,
                new BigDecimal("3600"),
                new BigDecimal("48600"),
                null,
                null,
                Instant.parse("2026-01-01T10:00:00Z"),
                3L,
                "Nguyễn Văn An",
                5L,
                "T01",
                List.of());

        when(orders.createFromStaff(eq(5L), any(CreateRequest.class), isNull(), eq(3L)))
                .thenReturn(response);

        var authentication = new UsernamePasswordAuthenticationToken(3L, null, List.of());

        mvc.perform(post("/api/v1/staff/orders")
                        .principal(authentication)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "tableSessionId": 5,
                                  "items": [{"menuItemId": 10, "quantity": 1, "note": null}],
                                  "customerNote": null,
                                  "discountCode": null
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(99))
                .andExpect(jsonPath("$.orderNumber").value("ORD-99"))
                .andExpect(jsonPath("$.status").value("PENDING"))
                .andExpect(jsonPath("$.tableCode").value("T01"));
    }
}
