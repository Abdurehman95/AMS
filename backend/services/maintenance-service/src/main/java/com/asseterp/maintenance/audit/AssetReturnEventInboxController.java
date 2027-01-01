package com.asseterp.maintenance.audit;

import com.asseterp.common.audit.InternalAuditAuth;
import com.asseterp.common.error.ForbiddenOperationException;
import com.asseterp.common.security.CommonRoles;
import com.asseterp.common.security.SecuritySubjectUtils;
import com.asseterp.maintenance.audit.AssetReturnEventInboxService.AssetReturnInboxResult;
import com.asseterp.maintenance.audit.AssetReturnEventInboxService.AssetReturnMaintenanceRequest;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Internal idempotent inbox for damaged/faulty Asset Check-In maintenance referrals.
 * Not routed through api-gateway; protected by internal service token or ROLE_INTERNAL_SERVICE.
 */
@RestController
@RequestMapping("/internal/v1/events")
public class AssetReturnEventInboxController {

    private final AssetReturnEventInboxService inboxService;
    private final String expectedInternalToken;

    public AssetReturnEventInboxController(
            AssetReturnEventInboxService inboxService,
            @Value("${asseterp.audit.internal-token:}") String expectedInternalToken) {
        this.inboxService = inboxService;
        this.expectedInternalToken = expectedInternalToken;
    }

    @PostMapping("/asset-returns")
    public AssetReturnInboxResult receiveAssetReturnReferral(
            @RequestHeader(value = InternalAuditAuth.HEADER_NAME, required = false) String providedToken,
            Authentication authentication,
            @Valid @RequestBody AssetReturnMaintenanceRequest request) {
        boolean trustedHeader = InternalAuditAuth.matchesToken(providedToken, expectedInternalToken);
        boolean trustedJwt = authentication != null
                && authentication.isAuthenticated()
                && SecuritySubjectUtils.hasRole(authentication, CommonRoles.INTERNAL_SERVICE);
        if (!trustedHeader && !trustedJwt) {
            throw new ForbiddenOperationException(
                    "EVENT_INGEST_FORBIDDEN",
                    "Only authenticated internal services may submit asset return referrals.");
        }
        return inboxService.processAssetReturnEvent(request);
    }
}

