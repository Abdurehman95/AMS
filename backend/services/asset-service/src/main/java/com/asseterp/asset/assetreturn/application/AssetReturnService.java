package com.asseterp.asset.assetreturn.application;

import com.asseterp.asset.asset.application.AssetService;
import com.asseterp.asset.asset.domain.Asset;
import com.asseterp.asset.asset.domain.AssetCondition;
import com.asseterp.asset.asset.domain.AssetStatus;
import com.asseterp.asset.asset.persistence.AssetRepository;
import com.asseterp.asset.assetreturn.api.dto.AssetReturnResponse;
import com.asseterp.asset.assetreturn.api.dto.ConfirmAssetReturnRequest;
import com.asseterp.asset.assetreturn.api.dto.CreateAssetReturnRequest;
import com.asseterp.asset.assetreturn.domain.AssetReturnRequest;
import com.asseterp.asset.assetreturn.domain.AssetReturnStatus;
import com.asseterp.asset.assetreturn.persistence.AssetReturnRepository;
import com.asseterp.asset.assignment.domain.AssetAssignment;
import com.asseterp.asset.assignment.domain.AssignmentStatus;
import com.asseterp.asset.assignment.persistence.AssetAssignmentRepository;
import com.asseterp.asset.audit.AuditPublisher;
import com.asseterp.asset.condition.domain.AssetConditionHistory;
import com.asseterp.asset.condition.domain.ConditionChangeSource;
import com.asseterp.asset.condition.persistence.AssetConditionHistoryRepository;
import com.asseterp.asset.software.application.SoftwareComplianceService;
import com.asseterp.common.error.ForbiddenOperationException;
import com.asseterp.common.error.ResourceConflictException;
import com.asseterp.common.error.ResourceNotFoundException;
import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.pagination.PageableValidator;
import com.asseterp.common.security.SecuritySubjectUtils;
import java.util.Map;
import java.util.Set;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AssetReturnService {

    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of("id", "requestedAt", "confirmedAt", "status", "createdAt");
    private static final Sort DEFAULT_SORT = Sort.by(Sort.Direction.DESC, "requestedAt").and(Sort.by(Sort.Direction.DESC, "id"));

    private final AssetReturnRepository assetReturnRepository;
    private final AssetAssignmentRepository assignmentRepository;
    private final AssetRepository assetRepository;
    private final AssetConditionHistoryRepository conditionHistoryRepository;
    private final AuditPublisher auditPublisher;
    private SoftwareComplianceService complianceService;

    @Autowired(required = false)
    public void setComplianceService(SoftwareComplianceService complianceService) {
        this.complianceService = complianceService;
    }

    public AssetReturnService(
            AssetReturnRepository assetReturnRepository,
            AssetAssignmentRepository assignmentRepository,
            AssetRepository assetRepository,
            AssetConditionHistoryRepository conditionHistoryRepository,
            AuditPublisher auditPublisher) {
        this.assetReturnRepository = assetReturnRepository;
        this.assignmentRepository = assignmentRepository;
        this.assetRepository = assetRepository;
        this.conditionHistoryRepository = conditionHistoryRepository;
        this.auditPublisher = auditPublisher;
    }

    @Transactional
    public AssetReturnResponse requestReturn(CreateAssetReturnRequest request, Authentication authentication) {
        AssetAssignment assignment = assignmentRepository.findWithDetailsById(request.assignmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Assignment not found: " + request.assignmentId()));

        String callerSubject = SecuritySubjectUtils.requireSubject(authentication);
        if (!callerSubject.equals(assignment.getCustodianSubjectId())) {
            throw new ForbiddenOperationException(
                    "RETURN_NOT_OWNED",
                    "Only the assigned custodian may submit a return request for this asset.");
        }

        if (assignment.getStatus() != AssignmentStatus.ACTIVE) {
            throw new ResourceConflictException(
                    "ASSIGNMENT_NOT_ACTIVE",
                    "Only ACTIVE asset assignments can be returned.");
        }

        Asset asset = assignment.getAsset();
        if (asset.getStatus() != AssetStatus.ASSIGNED) {
            throw new ResourceConflictException(
                    "ASSET_NOT_RETURNABLE",
                    "Asset with status " + asset.getStatus() + " cannot be returned while in this state.");
        }

        if (assetReturnRepository.existsByAssignmentIdAndStatus(assignment.getId(), AssetReturnStatus.PENDING_CONFIRMATION)) {
            throw new ResourceConflictException(
                    "RETURN_ALREADY_PENDING",
                    "A return request is already pending for this assignment.");
        }

        try {
            AssetReturnRequest saved = assetReturnRepository.saveAndFlush(AssetReturnRequest.request(
                    assignment,
                    callerSubject,
                    request.returnReason(),
                    request.reportedCondition()));

            auditPublisher.publish("ASSET_RETURN", saved.getId(), "REQUEST_ASSET_RETURN",
                    Map.of("assignmentId", assignment.getId(),
                            "assetId", asset.getId(),
                            "requestedBy", callerSubject));

            return AssetReturnResponse.from(saved);
        } catch (DataIntegrityViolationException ex) {
            throw new ResourceConflictException(
                    "RETURN_ALREADY_PENDING",
                    "A return request is already pending for this assignment.");
        }
    }

    @Transactional
    public AssetReturnResponse confirmReturn(
            Long returnId,
            ConfirmAssetReturnRequest request,
            Authentication authentication) {
        AssetReturnRequest returnRequest = assetReturnRepository.findWithDetailsById(returnId)
                .orElseThrow(() -> new ResourceNotFoundException("Asset return request not found: " + returnId));

        if (returnRequest.getStatus() != AssetReturnStatus.PENDING_CONFIRMATION) {
            throw new ResourceConflictException(
                    "RETURN_NOT_PENDING",
                    "Only PENDING_CONFIRMATION asset returns can be confirmed.");
        }

        AssetAssignment assignment = returnRequest.getAssignment();
        if (assignment.getStatus() == AssignmentStatus.ENDED) {
            throw new ResourceConflictException(
                    "ASSIGNMENT_ALREADY_ENDED",
                    "Linked assignment has already ended.");
        }

        String actorSubject = SecuritySubjectUtils.requireSubject(authentication);
        AssetCondition effectiveCondition = request != null && request.confirmedCondition() != null
                ? request.confirmedCondition()
                : returnRequest.getReportedCondition();

        String reasonSuffix = returnRequest.getReturnReason();
        assignment.end("Returned by custodian: " + reasonSuffix);
        assignmentRepository.saveAndFlush(assignment);

        Asset asset = returnRequest.getAsset();
        if (asset.getStatus() == AssetStatus.ASSIGNED) {
            asset.transitionStatus(AssetStatus.AVAILABLE);
        }
        if (effectiveCondition != null && effectiveCondition != asset.getCurrentCondition()) {
            AssetCondition previousCondition = asset.getCurrentCondition();
            asset.changeCondition(effectiveCondition);
            conditionHistoryRepository.saveAndFlush(AssetConditionHistory.record(
                    asset,
                    previousCondition,
                    effectiveCondition,
                    "Asset condition inspected upon custodian return",
                    actorSubject,
                    ConditionChangeSource.MANUAL));
        }
        assetRepository.saveAndFlush(asset);

        if (complianceService != null) {
            complianceService.recalculateForAsset(
                    asset.getId(),
                    "Asset returned by custodian " + assignment.getCustodianSubjectId());
        }

        returnRequest.confirm(
                actorSubject,
                effectiveCondition != null ? effectiveCondition : asset.getCurrentCondition(),
                request != null ? request.confirmationNotes() : null);
        AssetReturnRequest saved = assetReturnRepository.saveAndFlush(returnRequest);

        auditPublisher.publish("ASSET_RETURN", saved.getId(), "CONFIRM_ASSET_RETURN",
                Map.of("assignmentId", assignment.getId(),
                        "assetId", asset.getId(),
                        "confirmedBy", actorSubject));

        return AssetReturnResponse.from(saved);
    }

    @Transactional
    public AssetReturnResponse cancelReturn(Long returnId, Authentication authentication) {
        AssetReturnRequest returnRequest = assetReturnRepository.findWithDetailsById(returnId)
                .orElseThrow(() -> new ResourceNotFoundException("Asset return request not found: " + returnId));

        if (returnRequest.getStatus() != AssetReturnStatus.PENDING_CONFIRMATION) {
            throw new ResourceConflictException(
                    "RETURN_NOT_PENDING",
                    "Only PENDING_CONFIRMATION asset returns can be cancelled.");
        }

        String actorSubject = SecuritySubjectUtils.requireSubject(authentication);
        if (AssetService.isCustodianOnly(authentication)
                && !actorSubject.equals(returnRequest.getRequestedBySubjectId())) {
            throw new ForbiddenOperationException(
                    "RETURN_NOT_OWNED",
                    "Only the requesting custodian may cancel this return request.");
        }

        returnRequest.cancel(actorSubject, "Cancelled before confirmation");
        AssetReturnRequest saved = assetReturnRepository.saveAndFlush(returnRequest);

        auditPublisher.publish("ASSET_RETURN", saved.getId(), "CANCEL_ASSET_RETURN",
                Map.of("assignmentId", returnRequest.getAssignment().getId(),
                        "assetId", returnRequest.getAsset().getId()));

        return AssetReturnResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public PageResponse<AssetReturnResponse> search(
            AssetReturnStatus status,
            Long departmentId,
            Long assetId,
            Pageable pageable,
            Authentication authentication) {
        Pageable validated = PageableValidator.validate(pageable, ALLOWED_SORT_FIELDS, DEFAULT_SORT);
        String requester = AssetService.isCustodianOnly(authentication)
                ? SecuritySubjectUtils.requireSubject(authentication)
                : null;
        return PageResponse.from(assetReturnRepository
                .search(status, departmentId, assetId, requester, validated)
                .map(AssetReturnResponse::from));
    }
}

