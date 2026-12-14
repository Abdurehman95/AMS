package com.asseterp.reporting.audit.api;

import com.asseterp.reporting.audit.api.dto.AuditEventRequest;
import com.asseterp.reporting.audit.api.dto.AuditLogResponse;
import com.asseterp.reporting.audit.application.AuditLogService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * Internal audit ingestion endpoint invoked by backend services; never exposed as a public mutation API.
 */
@RestController
@RequestMapping("/internal/v1/audit")
public class InternalAuditController {

    private final AuditLogService auditLogService;

    public InternalAuditController(AuditLogService auditLogService) {
        this.auditLogService = auditLogService;
    }

    @PostMapping("/events")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("isAuthenticated()")
    public AuditLogResponse ingest(@Valid @RequestBody AuditEventRequest request) {
        return auditLogService.record(request);
    }
}

