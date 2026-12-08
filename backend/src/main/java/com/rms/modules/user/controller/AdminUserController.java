package com.rms.modules.user.controller;

import com.rms.common.PageResponse;
import com.rms.modules.user.dto.AdminUserDtos.Create;
import com.rms.modules.user.dto.AdminUserDtos.Roles;
import com.rms.modules.user.dto.AdminUserDtos.Status;
import com.rms.modules.user.dto.AdminUserDtos.UserView;
import com.rms.modules.user.dto.UserSearch;
import com.rms.modules.user.service.AdminUserQueryService;
import com.rms.modules.user.service.AdminUserService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/users")
public class AdminUserController {

    private final AdminUserService users;
    private final AdminUserQueryService queries;

    public AdminUserController(AdminUserService users, AdminUserQueryService queries) {
        this.users = users;
        this.queries = queries;
    }

    /** ?q=&role=&active=&from=&to=&page=&size=&sort=&dir= */
    @GetMapping
    public PageResponse<UserView> list(
            @ParameterObject @ModelAttribute UserSearch filter,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "createdAt") String sort,
            @RequestParam(defaultValue = "desc") String dir) {
        return queries.search(filter, PageResponse.request(page, size, sort, dir, AdminUserQueryService.SORTS));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public UserView create(@Valid @RequestBody Create request) {
        return users.create(request);
    }

    @PutMapping("/{id}/roles")
    public UserView roles(@PathVariable Long id, @Valid @RequestBody Roles request) {
        return users.assignRoles(id, request.roles());
    }

    @PatchMapping("/{id}/status")
    public UserView status(@PathVariable Long id, @Valid @RequestBody Status request) {
        return users.setActive(id, request.active());
    }
}
