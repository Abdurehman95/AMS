package com.asseterp.reporting.audit.api;

import com.asseterp.common.api.ApiResponse;
import com.asseterp.common.logging.CorrelationIdHolder;
import com.asseterp.common.pagination.PageResponse;
import com.asseterp.reporting.audit.api.dto.AuditLogResponse;
import com.asseterp.reporting.audit.application.AuditLogService;
import java.time.Instant;
import org.springframework.data.domain.Pageable;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/audit")
public class AuditController {

    private final AuditLogService auditLogService;

    public AuditController(AuditLogService auditLogService) {
        this.auditLogService = auditLogService;
    }

    @GetMapping("/logs")
    @PreAuthorize("hasAnyRole('AUDITOR','AUTHORIZED_MANAGER','SYSTEM_ADMIN','ASSET_OFFICER')")
    public ApiResponse<PageResponse<AuditLogResponse>> listLogs(
            @RequestParam(required = false) String serviceName,
            @RequestParam(required = false) String entityType,
            @RequestParam(required = false) String entityId,
            @RequestParam(required = false) String action,
            @RequestParam(required = false) String performedBy,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant fromTimestamp,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant toTimestamp,
            Pageable pageable) {
        return ApiResponse.ok(
                "Audit logs retrieved",
                auditLogService.search(
                        serviceName, entityType, entityId, action, performedBy,
                        fromTimestamp, toTimestamp, pageable),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/logs/{auditId}")
    @PreAuthorize("hasAnyRole('AUDITOR','AUTHORIZED_MANAGER','SYSTEM_ADMIN','ASSET_OFFICER')")
    public ApiResponse<AuditLogResponse> getLog(@PathVariable Long auditId) {
        return ApiResponse.ok(
                "Audit log retrieved",
                auditLogService.getById(auditId),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/entities/{entityType}/{entityId}")
    @PreAuthorize("hasAnyRole('AUDITOR','AUTHORIZED_MANAGER','SYSTEM_ADMIN','ASSET_OFFICER')")
    public ApiResponse<PageResponse<AuditLogResponse>> entityHistory(
            @PathVariable String entityType,
            @PathVariable String entityId,
            Pageable pageable) {
        return ApiResponse.ok(
                "Entity audit history retrieved",
                auditLogService.getByEntity(entityType, entityId, pageable),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/users/{userId}")
    @PreAuthorize("hasAnyRole('AUDITOR','AUTHORIZED_MANAGER','SYSTEM_ADMIN')")
    public ApiResponse<PageResponse<AuditLogResponse>> userActivity(
            @PathVariable String userId,
            Pageable pageable) {
        return ApiResponse.ok(
                "User audit activity retrieved",
                auditLogService.getByUser(userId, pageable),
                CorrelationIdHolder.getCurrentCorrelationId());
    }
}

