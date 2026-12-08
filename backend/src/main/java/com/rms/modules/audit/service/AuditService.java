package com.rms.modules.audit.service;

import com.rms.modules.audit.entity.AuditLog;
import com.rms.modules.audit.repository.AuditLogRepository;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuditService {

    private final AuditLogRepository logs;

    public AuditService(AuditLogRepository logs) {
        this.logs = logs;
    }

    @Transactional
    public void record(String action, String targetType, String targetId, String detail) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        Long actor = auth != null && auth.getPrincipal() instanceof Long id ? id : null;
        String safeDetail = detail == null ? null : detail.substring(0, Math.min(detail.length(), 500));
        logs.save(new AuditLog(actor, action, targetType, targetId, safeDetail));
    }
}
