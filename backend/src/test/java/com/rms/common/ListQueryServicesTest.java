package com.rms.common;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.rms.exception.ApiException;
import com.rms.modules.audit.dto.AuditSearch;
import com.rms.modules.audit.entity.AuditLog;
import com.rms.modules.audit.repository.AuditLogRepository;
import com.rms.modules.audit.service.AuditQueryService;
import com.rms.modules.order.dto.OrderSearch;
import com.rms.modules.order.entity.Order;
import com.rms.modules.order.repository.OrderRepository;
import com.rms.modules.order.service.OrderQueryService;
import com.rms.modules.reservation.dto.ReservationSearch;
import com.rms.modules.reservation.entity.Reservation;
import com.rms.modules.reservation.repository.ReservationRepository;
import com.rms.modules.reservation.service.ReservationQueryService;
import com.rms.modules.table.entity.DiningTable;
import com.rms.modules.user.dto.UserSearch;
import com.rms.modules.user.entity.User;
import com.rms.modules.user.repository.UserRepository;
import com.rms.modules.user.service.AdminUserQueryService;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.test.util.ReflectionTestUtils;

/** Bốn danh sách quản trị: lọc + phân trang ở CSDL, nạp chi tiết theo đúng thứ tự trang. */
class ListQueryServicesTest {

    private static final ZoneId VN = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final Pageable SECOND_PAGE = PageRequest.of(1, 10);

    @Test
    @SuppressWarnings("unchecked")
    void ordersKeepThePageOrderEvenWhenDetailsComeBackShuffled() {
        OrderRepository orders = mock(OrderRepository.class);
        Order a = order(30L);
        Order b = order(20L);
        when(orders.findAll(any(Specification.class), eq(SECOND_PAGE)))
                .thenReturn(new PageImpl<>(List.of(a, b), SECOND_PAGE, 12));
        when(orders.findWithDetailsByIdIn(List.of(30L, 20L))).thenReturn(List.of(b, a));

        var result = new OrderQueryService(orders, VN).search(emptyOrderFilter(), SECOND_PAGE);

        assertThat(result.items()).extracting(r -> r.id()).containsExactly(30L, 20L);
        assertThat(result.total()).isEqualTo(12);
        assertThat(result.from()).isEqualTo(11);
        assertThat(result.to()).isEqualTo(12);
    }

    @Test
    @SuppressWarnings("unchecked")
    void anEmptyOrderPageSkipsTheDetailQuery() {
        OrderRepository orders = mock(OrderRepository.class);
        when(orders.findAll(any(Specification.class), eq(SECOND_PAGE)))
                .thenReturn(new PageImpl<Order>(List.of(), SECOND_PAGE, 0));

        var result = new OrderQueryService(orders, VN).search(emptyOrderFilter(), SECOND_PAGE);

        assertThat(result.items()).isEmpty();
        verify(orders, org.mockito.Mockito.never()).findWithDetailsByIdIn(anyList());
    }

    @Test
    void aTotalRangeUpsideDownIsRejectedBeforeQuerying() {
        OrderRepository orders = mock(OrderRepository.class);
        var filter = new OrderSearch(null, null, null, null, new BigDecimal("500000"), new BigDecimal("100000"), null);

        assertThatThrownBy(() -> new OrderQueryService(orders, VN).search(filter, SECOND_PAGE))
                .isInstanceOf(ApiException.class)
                .extracting("code").isEqualTo("INVALID_RANGE");
        verifyNoInteractions(orders);
    }

    @Test
    void aDateRangeUpsideDownIsRejectedForEveryList() {
        var from = LocalDate.of(2026, 12, 7);
        var to = LocalDate.of(2026, 12, 1);
        ReservationRepository reservations = mock(ReservationRepository.class);
        UserRepository users = mock(UserRepository.class);
        AuditLogRepository logs = mock(AuditLogRepository.class);

        assertThatThrownBy(() -> new ReservationQueryService(reservations, VN)
                .search(new ReservationSearch(null, from, to, null, null, null), SECOND_PAGE))
                .extracting("code").isEqualTo("INVALID_RANGE");
        assertThatThrownBy(() -> new AdminUserQueryService(users, VN)
                .search(new UserSearch(null, null, null, from, to), SECOND_PAGE))
                .extracting("code").isEqualTo("INVALID_RANGE");
        assertThatThrownBy(() -> new AuditQueryService(logs, users, VN)
                .search(new AuditSearch(null, null, null, from, to, null), SECOND_PAGE))
                .extracting("code").isEqualTo("INVALID_RANGE");
        verifyNoInteractions(reservations, users, logs);
    }

    @Test
    @SuppressWarnings("unchecked")
    void reservationsMapTheDatabasePage() {
        ReservationRepository reservations = mock(ReservationRepository.class);
        DiningTable table = new DiningTable("T03", 4, "Sân vườn");
        ReflectionTestUtils.setField(table, "id", 3L);
        Instant start = Instant.parse("2026-12-10T11:00:00Z");
        Reservation r = new Reservation(null, table, "Khách", "0901", start, start.plusSeconds(7200), 2, null);
        ReflectionTestUtils.setField(r, "id", 7L);
        when(reservations.findAll(any(Specification.class), eq(SECOND_PAGE)))
                .thenReturn(new PageImpl<>(List.of(r), SECOND_PAGE, 11));

        var result = new ReservationQueryService(reservations, VN)
                .search(new ReservationSearch(null, null, null, "Sân vườn", 2, "khách"), SECOND_PAGE);

        assertThat(result.items()).extracting(x -> x.tableCode()).containsExactly("T03");
        assertThat(result.totalPages()).isEqualTo(2);
    }

    @Test
    @SuppressWarnings("unchecked")
    void usersAreReturnedInPageOrderWithTheirRoles() {
        UserRepository users = mock(UserRepository.class);
        User first = user(5L, "Bình");
        User second = user(9L, "An");
        when(users.findAll(any(Specification.class), eq(SECOND_PAGE)))
                .thenReturn(new PageImpl<>(List.of(first, second), SECOND_PAGE, 20));
        when(users.findWithRolesByIdIn(List.of(5L, 9L))).thenReturn(List.of(second, first));

        var result = new AdminUserQueryService(users, VN)
                .search(new UserSearch("n", "CUSTOMER", true, null, null), SECOND_PAGE);

        assertThat(result.items()).extracting(u -> u.fullName()).containsExactly("Bình", "An");
    }

    @Test
    @SuppressWarnings("unchecked")
    void auditRowsCarryTheActorNameLookedUpOncePerPage() {
        AuditLogRepository logs = mock(AuditLogRepository.class);
        UserRepository users = mock(UserRepository.class);
        AuditLog opened = new AuditLog(5L, "SESSION_OPENED", "TABLE_SESSION", "1", "T01");
        AuditLog closed = new AuditLog(5L, "SESSION_CLOSED", "TABLE_SESSION", "1", "T01");
        AuditLog system = new AuditLog(null, "REVIEW_HIDDEN", "DISH_REVIEW", "4", null);
        long id = 1;
        for (AuditLog log : List.of(opened, closed, system)) {
            ReflectionTestUtils.setField(log, "id", id++);
        }
        when(logs.findAll(any(Specification.class), eq(SECOND_PAGE)))
                .thenReturn(new PageImpl<>(List.of(opened, closed, system), SECOND_PAGE, 13));
        when(users.findAllById(List.of(5L))).thenReturn(List.of(user(5L, "Trần Minh Thư")));

        var result = new AuditQueryService(logs, users, VN)
                .search(new AuditSearch(null, null, null, null, null, null), SECOND_PAGE);

        assertThat(result.items()).extracting(AuditQueryService.View::actorName)
                .containsExactly("Trần Minh Thư", "Trần Minh Thư", null);
        verify(users).findAllById(List.of(5L));
    }

    private static OrderSearch emptyOrderFilter() {
        return new OrderSearch(null, null, null, null, null, null, null);
    }

    private static Order order(long id) {
        Order order = new Order("ORD-" + id, null, null, null, "key-" + id, null);
        ReflectionTestUtils.setField(order, "id", id);
        return order;
    }

    private static User user(long id, String name) {
        User user = new User(name, name.toLowerCase() + "@rms-demo.test", "hash", null);
        ReflectionTestUtils.setField(user, "id", id);
        return user;
    }
}
