package com.asseterp.reporting.audit.api;

import com.asseterp.common.audit.InternalAuditAuth;
import com.asseterp.common.error.ForbiddenOperationException;
import com.asseterp.common.security.CommonRoles;
import com.asseterp.common.security.SecuritySubjectUtils;
import com.asseterp.reporting.audit.api.dto.AuditEventRequest;
import com.asseterp.reporting.audit.api.dto.AuditLogResponse;
import com.asseterp.reporting.audit.application.AuditLogService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * Internal audit ingestion endpoint invoked by backend service outbox relays.
 * Requires either a valid internal audit service token header or ROLE_INTERNAL_SERVICE JWT.
 * Regular user accounts (including AUDITOR and DEPARTMENT_CUSTODIAN) are rejected.
 */
@RestController
@RequestMapping("/internal/v1/audit")
public class InternalAuditController {

    private final AuditLogService auditLogService;
    private final String expectedInternalToken;

    public InternalAuditController(
            AuditLogService auditLogService,
            @Value("${asseterp.audit.internal-token:}") String expectedInternalToken) {
        this.auditLogService = auditLogService;
        this.expectedInternalToken = expectedInternalToken;
    }

    @PostMapping("/events")
    @ResponseStatus(HttpStatus.CREATED)
    public AuditLogResponse ingest(
            @RequestHeader(value = InternalAuditAuth.HEADER_NAME, required = false) String providedToken,
            Authentication authentication,
            @Valid @RequestBody AuditEventRequest request) {
        boolean trustedHeader = InternalAuditAuth.matchesToken(providedToken, expectedInternalToken);
        boolean trustedJwt = authentication != null
                && authentication.isAuthenticated()
                && SecuritySubjectUtils.hasRole(authentication, CommonRoles.INTERNAL_SERVICE);
        if (!trustedHeader && !trustedJwt) {
            throw new ForbiddenOperationException(
                    "AUDIT_INGEST_FORBIDDEN",
                    "Only authenticated internal services may submit audit events.");
        }
        return auditLogService.record(request);
    }
}
