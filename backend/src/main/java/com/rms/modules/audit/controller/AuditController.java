package com.rms.modules.audit.controller;

import com.rms.common.PageResponse;
import com.rms.modules.audit.dto.AuditSearch;
import com.rms.modules.audit.service.AuditQueryService;
import com.rms.modules.audit.service.AuditQueryService.View;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/audit")
public class AuditController {

    private final AuditQueryService audit;

    public AuditController(AuditQueryService audit) {
        this.audit = audit;
    }

    /** ?action=&targetType=&actorId=&from=&to=&q=&page=&size=&sort=&dir= */
    @GetMapping
    public PageResponse<View> list(
            @ParameterObject @ModelAttribute AuditSearch filter,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "createdAt") String sort,
            @RequestParam(defaultValue = "desc") String dir) {
        return audit.search(filter, PageResponse.request(page, size, sort, dir, AuditQueryService.SORTS));
    }
}
