package com.asseterp.reporting.audit.api;

import com.asseterp.common.api.ApiResponse;
import com.asseterp.common.logging.CorrelationIdHolder;
import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.security.SecuritySubjectUtils;
import com.asseterp.reporting.audit.api.dto.AuditLogResponse;
import com.asseterp.reporting.audit.application.AuditLogService;
import java.time.Instant;
import java.util.List;
import org.springframework.data.domain.Pageable;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Strictly read-only audit query API. Audit records cannot be modified or deleted via HTTP.
 */
@RestController
@RequestMapping("/api/v1/audit")
public class AuditController {

    private final AuditLogService auditLogService;

    public AuditController(AuditLogService auditLogService) {
        this.auditLogService = auditLogService;
    }

    @GetMapping("/logs")
    @PreAuthorize("@authz.hasPermission(authentication, 'AUDIT_LOGS_VIEW')")
    public ApiResponse<PageResponse<AuditLogResponse>> listLogs(
            @RequestParam(required = false) String serviceName,
            @RequestParam(required = false) String entityType,
            @RequestParam(required = false) String entityId,
            @RequestParam(required = false) String action,
            @RequestParam(required = false) String performedBy,
            @RequestParam(required = false) String employeeId,
            @RequestParam(required = false) String businessReference,
            @RequestParam(required = false) String assetTag,
            @RequestParam(required = false) String result,
            @RequestParam(required = false) String correlationId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant fromTimestamp,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant toTimestamp,
            Pageable pageable) {
        return ApiResponse.ok(
                "Audit logs retrieved",
                auditLogService.search(
                        serviceName, entityType, entityId, action, performedBy,
                        employeeId, businessReference, assetTag, result, correlationId,
                        fromTimestamp, toTimestamp, pageable),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/logs/{auditId}")
    @PreAuthorize("@authz.hasPermission(authentication, 'AUDIT_LOGS_VIEW')")
    public ApiResponse<AuditLogResponse> getLog(
            @PathVariable Long auditId,
            Authentication authentication) {
        String viewer = authentication != null ? SecuritySubjectUtils.requireSubject(authentication) : null;
        return ApiResponse.ok(
                "Audit log retrieved",
                auditLogService.getById(auditId, viewer, CorrelationIdHolder.getCurrentCorrelationId()),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/entities/{entityType}/{entityId}")
    @PreAuthorize("@authz.hasPermission(authentication, 'AUDIT_LOGS_VIEW')")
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
    @PreAuthorize("@authz.hasPermission(authentication, 'AUDIT_USER_TRAIL_VIEW')")
    public ApiResponse<PageResponse<AuditLogResponse>> userActivity(
            @PathVariable String userId,
            Pageable pageable,
            Authentication authentication) {
        String viewer = authentication != null ? SecuritySubjectUtils.requireSubject(authentication) : null;
        return ApiResponse.ok(
                "User audit activity retrieved",
                auditLogService.getByUser(userId, pageable, viewer, CorrelationIdHolder.getCurrentCorrelationId()),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/correlations/{correlationId}")
    @PreAuthorize("@authz.hasPermission(authentication, 'AUDIT_LOGS_VIEW')")
    public ApiResponse<List<AuditLogResponse>> correlatedEvents(
            @PathVariable String correlationId,
            Authentication authentication) {
        String viewer = authentication != null ? SecuritySubjectUtils.requireSubject(authentication) : null;
        return ApiResponse.ok(
                "Correlated audit events retrieved",
                auditLogService.getByCorrelationId(correlationId, viewer, CorrelationIdHolder.getCurrentCorrelationId()),
                CorrelationIdHolder.getCurrentCorrelationId());
    }
}
