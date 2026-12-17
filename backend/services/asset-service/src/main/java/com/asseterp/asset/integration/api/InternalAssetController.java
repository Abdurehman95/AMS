package com.asseterp.asset.integration.api;

import com.asseterp.asset.asset.domain.Asset;
import com.asseterp.asset.asset.domain.AssetStatus;
import com.asseterp.asset.asset.persistence.AssetRepository;
import com.asseterp.asset.assignment.domain.AssetAssignment;
import com.asseterp.asset.assignment.domain.AssignmentStatus;
import com.asseterp.asset.assignment.persistence.AssetAssignmentRepository;
import com.asseterp.asset.audit.AuditPublisher;
import com.asseterp.asset.condition.api.dto.LifecycleEventResponse;
import com.asseterp.asset.condition.application.AssetConditionService;
import com.asseterp.asset.condition.domain.AssetConditionHistory;
import com.asseterp.asset.condition.domain.ConditionChangeSource;
import com.asseterp.asset.condition.persistence.AssetConditionHistoryRepository;
import com.asseterp.asset.integration.api.dto.InternalAssetDtos.AssetEligibilityResponse;
import com.asseterp.asset.integration.api.dto.InternalAssetDtos.AssetStatusTransitionRequest;
import com.asseterp.asset.integration.api.dto.InternalAssetDtos.AssetStatusTransitionResponse;
import com.asseterp.asset.integration.api.dto.InternalAssetDtos.AssetSummaryResponse;
import com.asseterp.common.error.ResourceConflictException;
import com.asseterp.common.error.ResourceNotFoundException;
import com.asseterp.common.security.SecuritySubjectUtils;
import jakarta.validation.Valid;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Controlled internal API contract for Maintenance Service and Reporting Service.
 */
@RestController
@RequestMapping("/internal/v1/assets")
public class InternalAssetController {

    private static final List<AssignmentStatus> OPEN_ASSIGNMENT_STATUSES =
            List.of(AssignmentStatus.PENDING_CONFIRMATION, AssignmentStatus.ACTIVE);

    private final AssetRepository assetRepository;
    private final AssetAssignmentRepository assignmentRepository;
    private final AssetConditionHistoryRepository conditionHistoryRepository;
    private final AssetConditionService conditionService;
    private final AuditPublisher auditPublisher;

    public InternalAssetController(
            AssetRepository assetRepository,
            AssetAssignmentRepository assignmentRepository,
            AssetConditionHistoryRepository conditionHistoryRepository,
            AssetConditionService conditionService,
            AuditPublisher auditPublisher) {
        this.assetRepository = assetRepository;
        this.assignmentRepository = assignmentRepository;
        this.conditionHistoryRepository = conditionHistoryRepository;
        this.conditionService = conditionService;
        this.auditPublisher = auditPublisher;
    }

    @GetMapping("/{assetId}/eligibility")
    @PreAuthorize("isAuthenticated()")
    @Transactional(readOnly = true)
    public AssetEligibilityResponse checkEligibility(
            @PathVariable Long assetId,
            @RequestParam(defaultValue = "MAINTENANCE") String operation) {
        Asset asset = assetRepository.findWithDetailsById(assetId)
                .orElseThrow(() -> new ResourceNotFoundException("Asset not found: " + assetId));
        AssetAssignment current = assignmentRepository
                .findFirstByAssetIdAndStatusIn(assetId, OPEN_ASSIGNMENT_STATUSES)
                .orElse(null);

        boolean eligible;
        String reason;
        if ("MAINTENANCE".equalsIgnoreCase(operation)) {
            eligible = asset.getStatus() == AssetStatus.REGISTERED
                    || asset.getStatus() == AssetStatus.AVAILABLE
                    || asset.getStatus() == AssetStatus.ASSIGNED;
            reason = eligible ? "Eligible for internal workshop maintenance"
                    : "Asset status " + asset.getStatus() + " is not eligible for maintenance";
        } else {
            eligible = asset.getStatus() != AssetStatus.DISPOSED;
            reason = eligible ? "Eligible" : "Asset is already disposed";
        }

        return new AssetEligibilityResponse(
                asset.getId(),
                asset.getAssetTag(),
                asset.getName(),
                asset.getStatus(),
                asset.getCurrentCondition(),
                eligible,
                reason,
                current != null ? current.getDepartment().getId() : null,
                current != null ? current.getDepartment().getCode() : null,
                current != null ? current.getCustodianSubjectId() : null);
    }

    @GetMapping("/{assetId}/summary")
    @PreAuthorize("isAuthenticated()")
    @Transactional(readOnly = true)
    public AssetSummaryResponse getSummary(@PathVariable Long assetId) {
        Asset asset = assetRepository.findWithDetailsById(assetId)
                .orElseThrow(() -> new ResourceNotFoundException("Asset not found: " + assetId));
        AssetAssignment current = assignmentRepository
                .findFirstByAssetIdAndStatusIn(assetId, OPEN_ASSIGNMENT_STATUSES)
                .orElse(null);
        return new AssetSummaryResponse(
                asset.getId(),
                asset.getAssetTag(),
                asset.getName(),
                asset.getCategory().getCode(),
                asset.getCategory().getName(),
                asset.getStatus(),
                asset.getCurrentCondition(),
                asset.getLocation(),
                current != null ? current.getDepartment().getId() : null,
                current != null ? current.getDepartment().getCode() : null,
                current != null ? current.getCustodianSubjectId() : null);
    }

    @PostMapping("/{assetId}/status-transitions")
    @PreAuthorize("hasAnyRole('WORKSHOP_TECHNICIAN','ASSET_OFFICER','SYSTEM_ADMIN','INTERNAL_SERVICE')")
    @Transactional
    public AssetStatusTransitionResponse transitionStatus(
            @PathVariable Long assetId,
            @Valid @RequestBody AssetStatusTransitionRequest request,
            Authentication authentication) {
        Asset asset = assetRepository.findByIdForUpdate(assetId)
                .orElseThrow(() -> new ResourceNotFoundException("Asset not found: " + assetId));

        AssetStatus previous = asset.getStatus();
        AssetStatus target = request.targetStatus();

        if (!isPermittedExternalTransition(previous, target)) {
            throw new ResourceConflictException(
                    "INVALID_STATUS_TRANSITION",
                    "Transition from " + previous + " to " + target + " is not permitted.");
        }

        AssetStatus resolvedTarget = target;
        if (previous == AssetStatus.UNDER_MAINTENANCE
                && (target == AssetStatus.AVAILABLE || target == AssetStatus.ASSIGNED)) {
            boolean hasActiveAssignment = assignmentRepository
                    .findFirstByAssetIdAndStatusIn(assetId, List.of(AssignmentStatus.ACTIVE, AssignmentStatus.PENDING_CONFIRMATION))
                    .isPresent();
            resolvedTarget = hasActiveAssignment ? AssetStatus.ASSIGNED : AssetStatus.AVAILABLE;
        }

        asset.transitionStatus(resolvedTarget);
        String actor = SecuritySubjectUtils.requireSubject(authentication);

        if (request.newCondition() != null && request.newCondition() != asset.getCurrentCondition()) {
            var prevCond = asset.getCurrentCondition();
            asset.changeCondition(request.newCondition());
            conditionHistoryRepository.saveAndFlush(AssetConditionHistory.record(
                    asset, prevCond, request.newCondition(), request.reason(),
                    actor, ConditionChangeSource.MAINTENANCE_HANDOFF));
        }

        assetRepository.saveAndFlush(asset);

        auditPublisher.publish("ASSET", asset.getId(), "INTERNAL_STATUS_TRANSITION",
                Map.of("previousStatus", previous.name(),
                        "currentStatus", resolvedTarget.name(),
                        "sourceReference", request.sourceReference()));

        return new AssetStatusTransitionResponse(
                asset.getId(), previous, resolvedTarget, request.sourceReference(), Instant.now());
    }

    @GetMapping("/{assetId}/history")
    @PreAuthorize("hasAnyRole('ASSET_OFFICER','AUDITOR','SYSTEM_ADMIN','AUTHORIZED_MANAGER','INTERNAL_SERVICE') or @authz.hasAnyPermission(authentication, 'REPORTS_MANAGEMENT_SUMMARY_VIEW','AUDIT_LOGS_VIEW','ASSIGNMENT_READ')")
    public List<LifecycleEventResponse> getHistory(@PathVariable Long assetId) {
        return conditionService.getLifecycleHistory(assetId);
    }

    private static boolean isPermittedExternalTransition(AssetStatus previous, AssetStatus target) {
        if (target == AssetStatus.UNDER_MAINTENANCE) {
            return previous == AssetStatus.REGISTERED
                    || previous == AssetStatus.AVAILABLE
                    || previous == AssetStatus.ASSIGNED;
        }
        if (previous == AssetStatus.UNDER_MAINTENANCE) {
            return target == AssetStatus.AVAILABLE || target == AssetStatus.ASSIGNED;
        }
        return false;
    }
}

