package com.rms.modules.reservation.controller;

import com.rms.common.PageResponse;
import com.rms.modules.reservation.dto.ReservationDtos.Response;
import com.rms.modules.reservation.dto.ReservationSearch;
import com.rms.modules.reservation.service.ReservationQueryService;
import com.rms.modules.reservation.service.ReservationService;
import org.springframework.security.core.Authentication;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/staff/reservations")
public class StaffReservationController {

    private final ReservationService reservations;
    private final ReservationQueryService queries;

    public StaffReservationController(ReservationService reservations, ReservationQueryService queries) {
        this.reservations = reservations;
        this.queries = queries;
    }

    /** ?status=&from=&to=&area=&minGuests=&q=&page=&size=&sort=&dir= */
    @GetMapping
    public PageResponse<Response> list(
            @ParameterObject @ModelAttribute ReservationSearch filter,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "start") String sort,
            @RequestParam(defaultValue = "desc") String dir) {
        return queries.search(filter, PageResponse.request(page, size, sort, dir, ReservationQueryService.SORTS));
    }

    @PatchMapping("/{id}/confirm")
    public Response confirm(@PathVariable Long id, Authentication authentication) {
        return reservations.transition(id, "confirm", (Long) authentication.getPrincipal(), true);
    }

    @PatchMapping("/{id}/reject")
    public Response reject(@PathVariable Long id, Authentication authentication) {
        return reservations.transition(id, "reject", (Long) authentication.getPrincipal(), true);
    }

    @PostMapping("/{id}/check-in")
    public Response checkIn(@PathVariable Long id, Authentication authentication) {
        return reservations.transition(id, "check-in", (Long) authentication.getPrincipal(), true);
    }

    @PostMapping("/{id}/complete")
    public Response complete(@PathVariable Long id, Authentication authentication) {
        return reservations.transition(id, "complete", (Long) authentication.getPrincipal(), true);
    }

    @PostMapping("/{id}/no-show")
    public Response noShow(@PathVariable Long id, Authentication authentication) {
        return reservations.transition(id, "no-show", (Long) authentication.getPrincipal(), true);
    }
}
