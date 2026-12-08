package com.rms.modules.order.service;

import com.rms.common.DateRange;
import com.rms.common.PageResponse;
import com.rms.exception.ApiException;
import com.rms.modules.order.dto.OrderDtos.Response;
import com.rms.modules.order.dto.OrderSearch;
import com.rms.modules.order.entity.Order;
import com.rms.modules.order.repository.OrderRepository;
import com.rms.modules.order.repository.OrderSpecifications;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Phía "đọc" của đơn hàng: tìm, lọc, sắp xếp, phân trang cho màn staff. Ghi vẫn ở OrderService. */
@Service
public class OrderQueryService {

    /** Khoá sắp xếp công khai → field của entity. */
    public static final Map<String, String> SORTS = Map.of(
            "createdAt", "createdAt",
            "total", "totalAmount",
            "status", "status",
            "number", "orderNumber");

    private final OrderRepository orders;
    private final ZoneId zone;

    public OrderQueryService(OrderRepository orders, @Value("${rms.time-zone:Asia/Ho_Chi_Minh}") ZoneId zone) {
        this.orders = orders;
        this.zone = zone;
    }

    @Transactional(readOnly = true)
    public PageResponse<Response> search(OrderSearch filter, Pageable pageable) {
        if (filter.minTotal() != null && filter.maxTotal() != null && filter.maxTotal().compareTo(filter.minTotal()) < 0) {
            throw ApiException.badRequest("INVALID_RANGE", "maxTotal must not be below minTotal");
        }
        DateRange created = DateRange.of(filter.from(), filter.to(), zone);
        // Bước 1: một trang id + tổng số dòng (COUNT) theo bộ lọc.
        Page<Order> page = orders.findAll(OrderSpecifications.matching(filter, created), pageable);
        if (page.isEmpty()) {
            return PageResponse.of(page, List.of());
        }
        // Bước 2: nạp chi tiết (món, bàn, khách) cho đúng các id đó. Không fetch join "items" ở bước 1
        // vì phân trang cùng fetch join một tập con buộc Hibernate cắt trang trong bộ nhớ.
        List<Long> ids = page.getContent().stream().map(Order::getId).toList();
        Map<Long, Order> detailed = orders.findWithDetailsByIdIn(ids).stream()
                .collect(Collectors.toMap(Order::getId, Function.identity()));
        return PageResponse.of(page, ids.stream().map(detailed::get).map(Response::from).toList());
    }
}
