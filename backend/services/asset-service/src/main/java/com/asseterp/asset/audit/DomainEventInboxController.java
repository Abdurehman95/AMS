package com.asseterp.asset.audit;

import com.asseterp.asset.audit.DomainEventInboxService.InboxResult;
import com.asseterp.asset.audit.DomainEventInboxService.MaintenanceEventRequest;
import com.asseterp.common.audit.InternalAuditAuth;
import com.asseterp.common.error.ForbiddenOperationException;
import com.asseterp.common.security.CommonRoles;
import com.asseterp.common.security.SecuritySubjectUtils;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Internal idempotent domain event inbox invoked by maintenance-service outbox relays.
 * Not routed through api-gateway; protected by internal service token or ROLE_INTERNAL_SERVICE.
 */
@RestController
@RequestMapping("/internal/v1/events")
public class DomainEventInboxController {

    private final DomainEventInboxService inboxService;
    private final String expectedInternalToken;

    public DomainEventInboxController(
            DomainEventInboxService inboxService,
            @Value("${asseterp.audit.internal-token:}") String expectedInternalToken) {
        this.inboxService = inboxService;
        this.expectedInternalToken = expectedInternalToken;
    }

    @PostMapping("/maintenance")
    public InboxResult receiveMaintenanceEvent(
            @RequestHeader(value = InternalAuditAuth.HEADER_NAME, required = false) String providedToken,
            Authentication authentication,
            @Valid @RequestBody MaintenanceEventRequest request) {
        boolean trustedHeader = InternalAuditAuth.matchesToken(providedToken, expectedInternalToken);
        boolean trustedJwt = authentication != null
                && authentication.isAuthenticated()
                && SecuritySubjectUtils.hasRole(authentication, CommonRoles.INTERNAL_SERVICE);
        if (!trustedHeader && !trustedJwt) {
            throw new ForbiddenOperationException(
                    "EVENT_INGEST_FORBIDDEN",
                    "Only authenticated internal services may submit domain events.");
        }
        return inboxService.processMaintenanceEvent(request);
    }
}

