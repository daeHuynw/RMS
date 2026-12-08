package com.rms.modules.order.controller;

import com.rms.common.PageResponse;
import com.rms.modules.order.dto.OrderDtos.CancelRequest;
import com.rms.modules.order.dto.OrderDtos.CreateRequest;
import com.rms.modules.order.dto.OrderDtos.Response;
import com.rms.modules.order.dto.OrderDtos.StaffCreateRequest;
import com.rms.modules.order.dto.OrderDtos.StatusRequest;
import com.rms.modules.order.dto.OrderSearch;
import com.rms.modules.order.service.OrderQueryService;
import com.rms.modules.order.service.OrderService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.validation.annotation.Validated;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@Validated
@RequestMapping("/api/v1/staff/orders")
public class StaffOrderController {

    private final OrderService orders;
    private final OrderQueryService queries;

    public StaffOrderController(OrderService orders, OrderQueryService queries) {
        this.orders = orders;
        this.queries = queries;
    }

    /** Danh sách đơn có lọc, sắp xếp, phân trang: ?status=&table=&from=&to=&minTotal=&maxTotal=&q=&page=&size=&sort=&dir= */
    @GetMapping
    public PageResponse<Response> list(
            @ParameterObject @ModelAttribute OrderSearch filter,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "createdAt") String sort,
            @RequestParam(defaultValue = "desc") String dir) {
        return queries.search(filter, PageResponse.request(page, size, sort, dir, OrderQueryService.SORTS));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Response create(
            @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKey,
            @Valid @RequestBody StaffCreateRequest request,
            Authentication authentication) {
        CreateRequest body = new CreateRequest(request.items(), request.customerNote(), request.discountCode());
        return orders.createFromStaff(
                request.tableSessionId(),
                body,
                idempotencyKey,
                (Long) authentication.getPrincipal());
    }

    @PatchMapping("/{id}/status")
    public Response status(@PathVariable Long id, @Valid @RequestBody StatusRequest request) {
        return orders.transition(id, request.status());
    }

    @PostMapping("/{id}/cancel")
    public Response cancel(@PathVariable Long id, @Valid @RequestBody CancelRequest request) {
        return orders.cancel(id, request.reason());
    }
}
