package com.asseterp.maintenance.request.application;

import com.asseterp.common.error.BusinessRuleException;
import com.asseterp.common.error.ForbiddenOperationException;
import com.asseterp.common.error.ResourceConflictException;
import com.asseterp.common.error.ResourceNotFoundException;
import com.asseterp.common.identifier.BusinessIdentifierGenerator;
import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.pagination.PageableValidator;
import com.asseterp.common.security.CommonRoles;
import com.asseterp.common.security.SecuritySubjectUtils;
import com.asseterp.maintenance.activity.application.MaintenanceActivityService;
import com.asseterp.maintenance.config.IdentifierConfig;
import com.asseterp.maintenance.approval.domain.ApprovalStatus;
import com.asseterp.maintenance.approval.domain.MaintenanceApproval;
import com.asseterp.maintenance.approval.persistence.MaintenanceApprovalRepository;
import com.asseterp.maintenance.audit.AuditPublisher;
import com.asseterp.maintenance.diagnosis.domain.MaintenanceDiagnosis;
import com.asseterp.maintenance.diagnosis.domain.RepairClassification;
import com.asseterp.maintenance.diagnosis.persistence.MaintenanceDiagnosisRepository;
import com.asseterp.maintenance.inspection.domain.MaintenanceInspection;
import com.asseterp.maintenance.inspection.persistence.MaintenanceInspectionRepository;
import com.asseterp.maintenance.integration.AssetServiceClient;
import com.asseterp.maintenance.request.api.dto.CreateMaintenanceRequestDto;
import com.asseterp.maintenance.request.api.dto.MaintenanceRequestResponse;
import com.asseterp.maintenance.request.api.dto.MaintenanceWorkflowDtos.AssignmentHistoryResponse;
import com.asseterp.maintenance.request.api.dto.MaintenanceWorkflowDtos.CompleteMaintenanceDto;
import com.asseterp.maintenance.request.api.dto.MaintenanceWorkflowDtos.DiagnosisResponse;
import com.asseterp.maintenance.request.api.dto.MaintenanceWorkflowDtos.InspectionResponse;
import com.asseterp.maintenance.request.api.dto.MaintenanceWorkflowDtos.MaintenanceApprovalResponse;
import com.asseterp.maintenance.request.api.dto.MaintenanceWorkflowDtos.RecordDiagnosisDto;
import com.asseterp.maintenance.request.api.dto.MaintenanceWorkflowDtos.RecordInspectionDto;
import com.asseterp.maintenance.request.api.dto.MaintenanceWorkflowDtos.RecordWorkDto;
import com.asseterp.maintenance.request.api.dto.MaintenanceWorkflowDtos.ReopenMaintenanceDto;
import com.asseterp.maintenance.request.api.dto.MaintenanceWorkflowDtos.TechnicianAvailabilityResponse;
import com.asseterp.maintenance.request.api.dto.MaintenanceWorkflowDtos.WorkRecordResponse;
import com.asseterp.maintenance.request.domain.MaintenanceAssignmentHistory;
import com.asseterp.maintenance.request.domain.MaintenancePriority;
import com.asseterp.maintenance.request.domain.MaintenanceRequest;
import com.asseterp.maintenance.request.domain.MaintenanceStatus;
import com.asseterp.maintenance.request.persistence.MaintenanceAssignmentHistoryRepository;
import com.asseterp.maintenance.request.persistence.MaintenanceRequestRepository;
import com.asseterp.maintenance.work.domain.MaintenanceWorkRecord;
import com.asseterp.maintenance.work.persistence.MaintenanceWorkRecordRepository;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import jakarta.persistence.criteria.Predicate;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class MaintenanceWorkflowService {

    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of("id", "requestDate", "priority", "status", "createdAt");
    private static final Sort DEFAULT_SORT = Sort.by(Sort.Direction.DESC, "requestDate").and(Sort.by(Sort.Direction.DESC, "id"));

    private static final Set<String> APPROVAL_SORT_FIELDS = Set.of("id", "requestedAt", "approvalStatus");
    private static final Sort APPROVAL_DEFAULT_SORT = Sort.by(Sort.Direction.ASC, "requestedAt").and(Sort.by("id"));
    private static final Set<String> VALID_CONDITIONS = Set.of("NEW", "GOOD", "FAIR", "POOR", "DAMAGED");
    private static final List<MaintenanceStatus> FINALIZED_STATUSES =
            List.of(MaintenanceStatus.CLOSED, MaintenanceStatus.COMPLETED, MaintenanceStatus.CANCELLED);
    private static final List<MaintenanceStatus> ACTIVE_TECH_WORKLOAD_STATUSES =
            List.of(
                    MaintenanceStatus.ASSIGNED,
                    MaintenanceStatus.INSPECTED,
                    MaintenanceStatus.DIAGNOSED,
                    MaintenanceStatus.PENDING_APPROVAL,
                    MaintenanceStatus.APPROVED,
                    MaintenanceStatus.IN_PROGRESS);
    private static final List<MaintenanceStatus> REASSIGNABLE_STATUSES =
            List.of(
                    MaintenanceStatus.REQUESTED,
                    MaintenanceStatus.ASSIGNED,
                    MaintenanceStatus.INSPECTED,
                    MaintenanceStatus.DIAGNOSED,
                    MaintenanceStatus.APPROVED,
                    MaintenanceStatus.IN_PROGRESS);

    private final MaintenanceRequestRepository requestRepository;
    private final MaintenanceInspectionRepository inspectionRepository;
    private final MaintenanceDiagnosisRepository diagnosisRepository;
    private final MaintenanceApprovalRepository approvalRepository;
    private final MaintenanceWorkRecordRepository workRecordRepository;
    private final AssetServiceClient assetServiceClient;
    private final AuditPublisher auditPublisher;
    private final BusinessIdentifierGenerator identifierGenerator;
    private MaintenanceAssignmentHistoryRepository assignmentHistoryRepository;
    private MaintenanceActivityService activityService;

    @Autowired(required = false)
    public void setLifecycleCollaborators(
            MaintenanceAssignmentHistoryRepository assignmentHistoryRepository,
            MaintenanceActivityService activityService) {
        this.assignmentHistoryRepository = assignmentHistoryRepository;
        this.activityService = activityService;
    }

    public MaintenanceWorkflowService(
            MaintenanceRequestRepository requestRepository,
            MaintenanceInspectionRepository inspectionRepository,
            MaintenanceDiagnosisRepository diagnosisRepository,
            MaintenanceApprovalRepository approvalRepository,
            MaintenanceWorkRecordRepository workRecordRepository,
            AssetServiceClient assetServiceClient,
            AuditPublisher auditPublisher,
            BusinessIdentifierGenerator identifierGenerator) {
        this.requestRepository = requestRepository;
        this.inspectionRepository = inspectionRepository;
        this.diagnosisRepository = diagnosisRepository;
        this.approvalRepository = approvalRepository;
        this.workRecordRepository = workRecordRepository;
        this.assetServiceClient = assetServiceClient;
        this.auditPublisher = auditPublisher;
        this.identifierGenerator = identifierGenerator;
    }

    @Transactional
    public MaintenanceRequestResponse createRequest(CreateMaintenanceRequestDto dto, Authentication authentication) {
        String actor = SecuritySubjectUtils.requireSubject(authentication);
        if (requestRepository.existsByAssetIdAndStatusNotIn(dto.assetId(), FINALIZED_STATUSES)) {
            throw new ResourceConflictException(
                    "OPEN_MAINTENANCE_EXISTS",
                    "An open maintenance request already exists for this asset.");
        }
        AssetServiceClient.AssetEligibilityResponse eligibility =
                assetServiceClient.checkMaintenanceEligibility(dto.assetId());

        if (eligibility == null || !eligibility.eligible()) {
            throw new ResourceConflictException(
                    "ASSET_NOT_ELIGIBLE",
                    eligibility != null ? eligibility.reason() : "Asset is not eligible for maintenance.");
        }

        if (isCustodianOnly(authentication)) {
            if (eligibility.currentCustodianSubjectId() == null
                    || !actor.equals(eligibility.currentCustodianSubjectId())) {
                throw new ForbiddenOperationException(
                        "ASSET_NOT_ASSIGNED_TO_CUSTODIAN",
                        "Department custodians may only report maintenance issues for assets assigned to them.");
            }
        }

        String ref = identifierGenerator.nextId(
                IdentifierConfig.PREFIX_MAINTENANCE, IdentifierConfig.SEQ_MAINTENANCE);
        // Manager approval is determined by the technician's diagnosis and proposed repair action,
        // never forced automatically at request submission time.
        MaintenanceRequest draft = MaintenanceRequest.create(
                ref,
                dto.assetId(),
                eligibility.assetTag(),
                actor,
                dto.problemDescription(),
                dto.priority(),
                false);
        draft.setOwnershipContext(
                eligibility.currentDepartmentId(),
                eligibility.currentDepartmentCode(),
                eligibility.currentCustodianSubjectId());
        MaintenanceRequest saved = requestRepository.saveAndFlush(draft);

        logActivity("CREATE_MAINTENANCE_REQUEST", actor, saved,
                "Submitted maintenance request " + saved.getRequestReference() + " for " + saved.getAssetTagSnapshot());
        auditPublisher.publish("MAINTENANCE_REQUEST", saved.getId(), "CREATE_MAINTENANCE_REQUEST",
                Map.of("requestReference", saved.getRequestReference(),
                        "assetId", saved.getAssetId(),
                        "custodianSuspectedMajor", dto.majorMaintenance()));

        return MaintenanceRequestResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public PageResponse<MaintenanceRequestResponse> searchRequests(
            Long assetId,
            MaintenanceStatus status,
            MaintenancePriority priority,
            String technician,
            Pageable pageable) {
        return searchRequests(assetId, status, priority, technician, null, null, null, pageable, null);
    }

    @Transactional(readOnly = true)
    public PageResponse<MaintenanceRequestResponse> searchRequests(
            Long assetId,
            MaintenanceStatus status,
            MaintenancePriority priority,
            String technician,
            Long departmentId,
            Instant submittedFrom,
            Instant submittedTo,
            Pageable pageable,
            Authentication authentication) {
        Pageable validated = PageableValidator.validate(pageable, ALLOWED_SORT_FIELDS, DEFAULT_SORT);
        String cleanTech = technician != null && !technician.isBlank() ? technician.trim() : null;
        boolean custodianScoped = isCustodianOnly(authentication);
        String caller = custodianScoped && authentication != null
                ? SecuritySubjectUtils.requireSubject(authentication)
                : null;
        Specification<MaintenanceRequest> spec = (root, cq, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (custodianScoped && caller != null) {
                predicates.add(cb.or(
                        cb.equal(root.get("requestedBySubjectId"), caller),
                        cb.equal(root.get("custodianSubjectId"), caller)));
            }
            if (assetId != null) {
                predicates.add(cb.equal(root.get("assetId"), assetId));
            }
            if (status != null) {
                predicates.add(cb.equal(root.get("status"), status));
            }
            if (priority != null) {
                predicates.add(cb.equal(root.get("priority"), priority));
            }
            if (cleanTech != null) {
                predicates.add(cb.equal(root.get("assignedTechnicianSubjectId"), cleanTech));
            }
            if (departmentId != null) {
                predicates.add(cb.equal(root.get("departmentId"), departmentId));
            }
            if (submittedFrom != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("requestDate"), submittedFrom));
            }
            if (submittedTo != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("requestDate"), submittedTo));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };
        return PageResponse.from(requestRepository
                .findAll(spec, validated)
                .map(MaintenanceRequestResponse::from));
    }

    @Transactional(readOnly = true)
    public List<TechnicianAvailabilityResponse> listTechnicians() {
        List<AssetServiceClient.TechnicianAccountResponse> accounts = assetServiceClient.listTechnicians(false);
        List<String> techIds = accounts.stream()
                .map(AssetServiceClient.TechnicianAccountResponse::keycloakUserId)
                .filter(id -> id != null && !id.isBlank())
                .distinct()
                .toList();
        Map<String, Long> workloadByTech = new java.util.HashMap<>();
        if (!techIds.isEmpty()) {
            for (Object[] row : requestRepository.countWorkloadByTechnicianIdsAndStatusIn(
                    techIds, ACTIVE_TECH_WORKLOAD_STATUSES)) {
                workloadByTech.put((String) row[0], ((Number) row[1]).longValue());
            }
        }
        return accounts.stream()
                .map(acc -> {
                    long workload = workloadByTech.getOrDefault(acc.keycloakUserId(), 0L);
                    boolean active = "ACTIVE".equalsIgnoreCase(acc.status());
                    return new TechnicianAvailabilityResponse(
                            acc.keycloakUserId(),
                            acc.username(),
                            acc.fullName(),
                            acc.email(),
                            acc.status(),
                            acc.departmentId(),
                            acc.departmentCode(),
                            acc.departmentName(),
                            workload,
                            active);
                })
                .toList();
    }

    @Transactional(readOnly = true)
    public List<AssignmentHistoryResponse> listAssignmentHistory(Long requestId) {
        return listAssignmentHistory(requestId, null);
    }

    @Transactional(readOnly = true)
    public List<AssignmentHistoryResponse> listAssignmentHistory(Long requestId, Authentication authentication) {
        MaintenanceRequest request = requireRequest(requestId);
        if (authentication != null && isCustodianOnly(authentication)) {
            String actor = SecuritySubjectUtils.requireSubject(authentication);
            if (!actor.equals(request.getRequestedBySubjectId())) {
                AssetServiceClient.AssetEligibilityResponse eligibility =
                        assetServiceClient.checkMaintenanceEligibility(request.getAssetId());
                if (eligibility == null || !actor.equals(eligibility.currentCustodianSubjectId())) {
                    throw new ForbiddenOperationException(
                            "MAINTENANCE_ACCESS_DENIED",
                            "Custodians may only view assignment history for their own requests or assigned assets.");
                }
            }
        }
        if (assignmentHistoryRepository == null) {
            return List.of();
        }
        return assignmentHistoryRepository
                .findByMaintenanceRequestIdOrderByAssignedAtDescIdDesc(requestId)
                .stream()
                .map(h -> new AssignmentHistoryResponse(
                        h.getId(),
                        h.getMaintenanceRequest().getId(),
                        h.getPreviousTechnicianSubjectId(),
                        h.getAssignedTechnicianSubjectId(),
                        h.getAssignedBySubjectId(),
                        h.getReason(),
                        h.getAssignedAt()))
                .toList();
    }

    @Transactional(readOnly = true)
    public MaintenanceRequestResponse getRequest(Long requestId, Authentication authentication) {
        MaintenanceRequest request = requireRequest(requestId);
        if (isCustodianOnly(authentication)) {
            String actor = SecuritySubjectUtils.requireSubject(authentication);
            if (!actor.equals(request.getRequestedBySubjectId())) {
                AssetServiceClient.AssetEligibilityResponse eligibility =
                        assetServiceClient.checkMaintenanceEligibility(request.getAssetId());
                if (eligibility == null || !actor.equals(eligibility.currentCustodianSubjectId())) {
                    throw new ForbiddenOperationException(
                            "MAINTENANCE_ACCESS_DENIED",
                            "Custodians may only view maintenance requests for their own requests or assigned assets.");
                }
            }
        }
        return MaintenanceRequestResponse.from(request);
    }

    @Transactional(readOnly = true)
    public MaintenanceRequestResponse getRequest(Long requestId) {
        return MaintenanceRequestResponse.from(requireRequest(requestId));
    }

    @Transactional
    public MaintenanceRequestResponse assignTechnician(Long requestId, String technicianSubjectId) {
        return assignTechnician(requestId, technicianSubjectId, null, null);
    }

    @Transactional
    public MaintenanceRequestResponse assignTechnician(
            Long requestId,
            String technicianSubjectId,
            String reason,
            String assignedBySubjectId) {
        MaintenanceRequest request = requireRequest(requestId);
        if (!REASSIGNABLE_STATUSES.contains(request.getStatus())) {
            throw new ResourceConflictException(
                    "INVALID_MAINTENANCE_STATUS",
                    "Maintenance request in status " + request.getStatus() + " cannot be assigned or reassigned.");
        }
        String cleanTech = technicianSubjectId.trim();
        String previousTech = request.getAssignedTechnicianSubjectId();
        boolean isReassignment = previousTech != null && !previousTech.isBlank();
        if (isReassignment && previousTech.equals(cleanTech)) {
            throw new ResourceConflictException(
                    "DUPLICATE_TECHNICIAN_ASSIGNMENT",
                    "Technician is already assigned to this maintenance request.");
        }
        if (isReassignment && (reason == null || reason.isBlank())) {
            throw new BusinessRuleException(
                    "REASSIGNMENT_REASON_REQUIRED",
                    HttpStatus.BAD_REQUEST,
                    "A reason is required when reassigning a maintenance request to another technician.");
        }

        // Validate against active WORKSHOP_TECHNICIAN accounts when Asset Service directory is available
        if (assignedBySubjectId != null) {
            List<AssetServiceClient.TechnicianAccountResponse> activeTechs = assetServiceClient.listTechnicians(true);
            boolean eligibleTech = activeTechs.stream()
                    .anyMatch(t -> cleanTech.equals(t.keycloakUserId()) && "ACTIVE".equalsIgnoreCase(t.status()));
            if (!eligibleTech) {
                throw new BusinessRuleException(
                        "TECHNICIAN_INACTIVE_OR_INVALID",
                        HttpStatus.UNPROCESSABLE_ENTITY,
                        "Selected user is not an active WORKSHOP_TECHNICIAN account.");
            }
        }

        boolean transitioningIntoWorkshop = request.getStatus() == MaintenanceStatus.REQUESTED;
        String actor = assignedBySubjectId != null && !assignedBySubjectId.isBlank() ? assignedBySubjectId : "system";
        request.assignTechnician(cleanTech, actor);
        MaintenanceRequest saved = requestRepository.saveAndFlush(request);

        if (assignmentHistoryRepository != null) {
            assignmentHistoryRepository.save(MaintenanceAssignmentHistory.record(
                    saved, previousTech, cleanTech, actor, reason));
        }

        if (transitioningIntoWorkshop) {
            assetServiceClient.transitionAssetStatus(
                    saved.getAssetId(),
                    "UNDER_MAINTENANCE",
                    null,
                    "Assigned to internal workshop technician",
                    saved.getRequestReference());
        }

        String eventType = isReassignment ? "REASSIGN_TECHNICIAN" : "ASSIGN_TECHNICIAN";
        logActivity(eventType, actor, saved,
                (isReassignment ? "Reassigned " : "Assigned ") + saved.getRequestReference()
                        + " to technician " + cleanTech + (reason != null && !reason.isBlank() ? " (" + reason.trim() + ")" : ""));
        auditPublisher.publish("MAINTENANCE_REQUEST", saved.getId(), eventType,
                Map.of("technicianSubjectId", saved.getAssignedTechnicianSubjectId(),
                        "assignedBySubjectId", actor));

        return MaintenanceRequestResponse.from(saved);
    }

    @Transactional
    public MaintenanceRequestResponse updateStatus(
            Long requestId,
            String targetStatusRaw,
            String notes,
            Authentication authentication) {
        MaintenanceRequest request = requireRequest(requestId);
        MaintenanceStatus target;
        try {
            target = MaintenanceStatus.valueOf(targetStatusRaw.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            throw new BusinessRuleException("INVALID_STATUS", HttpStatus.BAD_REQUEST, "Unknown status: " + targetStatusRaw);
        }

        String actor = authentication != null ? SecuritySubjectUtils.requireSubject(authentication) : null;
        boolean canAssignOrAdmin = authentication == null
                || SecuritySubjectUtils.hasRole(authentication, CommonRoles.ASSET_OFFICER)
                || SecuritySubjectUtils.hasRole(authentication, CommonRoles.SYSTEM_ADMIN)
                || hasAuthority(authentication, "PERM_MAINTENANCE_ASSIGN");

        if (target == MaintenanceStatus.IN_PROGRESS) {
            if (!canAssignOrAdmin && actor != null) {
                ensureAssignedTechnician(request, actor);
            }
            ensureExecutableForRepair(request);
            request.startWork();
        } else if (target == MaintenanceStatus.CANCELLED) {
            if (!canAssignOrAdmin && actor != null) {
                ensureAssignedTechnician(request, actor);
            }
            if (request.getStatus() == MaintenanceStatus.COMPLETED || request.getStatus() == MaintenanceStatus.CANCELLED) {
                throw new ResourceConflictException("INVALID_STATUS_TRANSITION", "Request is already finalized.");
            }
            boolean wasInWorkshop = request.getStatus() != MaintenanceStatus.REQUESTED;
            request.cancel(notes);
            approvalRepository.findByMaintenanceRequestIdOrderByRequestedAtDesc(requestId).stream()
                    .filter(a -> a.getApprovalStatus() == ApprovalStatus.PENDING)
                    .forEach(a -> {
                        a.cancel(notes);
                        approvalRepository.saveAndFlush(a);
                    });
            if (wasInWorkshop) {
                assetServiceClient.transitionAssetStatus(
                        request.getAssetId(),
                        "AVAILABLE",
                        null,
                        "Maintenance request cancelled",
                        request.getRequestReference());
            }
        } else {
            throw new ResourceConflictException(
                    "INVALID_STATUS_TRANSITION",
                    "Use the dedicated workflow endpoints to transition to " + target + ".");
        }

        MaintenanceRequest saved = requestRepository.saveAndFlush(request);
        auditPublisher.publish("MAINTENANCE_REQUEST", saved.getId(), "UPDATE_MAINTENANCE_STATUS",
                Map.of("status", saved.getStatus().name()));
        return MaintenanceRequestResponse.from(saved);
    }

    @Transactional
    public MaintenanceRequestResponse updateStatus(Long requestId, String targetStatusRaw, String notes) {
        return updateStatus(requestId, targetStatusRaw, notes, null);
    }

    @Transactional
    public InspectionResponse recordInspection(Long requestId, RecordInspectionDto dto, String actorSubjectId) {
        MaintenanceRequest request = requireRequest(requestId);
        if (request.getStatus() == MaintenanceStatus.COMPLETED
                || request.getStatus() == MaintenanceStatus.CLOSED
                || request.getStatus() == MaintenanceStatus.READY_FOR_COLLECTION
                || request.getStatus() == MaintenanceStatus.CANCELLED) {
            throw new ResourceConflictException("MAINTENANCE_FINALIZED", "Cannot inspect a finalized or completed maintenance request.");
        }
        if (request.getStatus() == MaintenanceStatus.REQUESTED) {
            throw new ResourceConflictException("TECHNICIAN_NOT_ASSIGNED", "Assign a technician before recording inspection.");
        }
        ensureAssignedTechnician(request, actorSubjectId);

        MaintenanceInspection saved = inspectionRepository.saveAndFlush(MaintenanceInspection.record(
                request, actorSubjectId, dto.findings(), dto.conditionAssessment(), dto.recommendation()));
        if (request.getStatus() == MaintenanceStatus.ASSIGNED) {
            request.markInspected();
            requestRepository.saveAndFlush(request);
        }

        auditPublisher.publish("MAINTENANCE_INSPECTION", saved.getId(), "RECORD_INSPECTION",
                Map.of("maintenanceRequestId", requestId));
        logActivity("RECORD_INSPECTION", actorSubjectId, request,
                "Recorded inspection for " + request.getRequestReference());

        return toInspectionResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<InspectionResponse> listInspections(Long requestId) {
        requireRequest(requestId);
        return inspectionRepository.findByMaintenanceRequestIdOrderByInspectionDateDesc(requestId)
                .stream()
                .map(this::toInspectionResponse)
                .toList();
    }

    @Transactional
    public DiagnosisResponse recordDiagnosis(Long requestId, RecordDiagnosisDto dto, String actorSubjectId) {
        MaintenanceRequest request = requireRequest(requestId);
        if (request.getStatus() == MaintenanceStatus.COMPLETED
                || request.getStatus() == MaintenanceStatus.CLOSED
                || request.getStatus() == MaintenanceStatus.READY_FOR_COLLECTION
                || request.getStatus() == MaintenanceStatus.CANCELLED) {
            throw new ResourceConflictException("MAINTENANCE_FINALIZED", "Cannot diagnose a finalized or completed maintenance request.");
        }
        if (request.getStatus() == MaintenanceStatus.REQUESTED) {
            throw new ResourceConflictException("TECHNICIAN_NOT_ASSIGNED", "Assign a technician before recording diagnosis.");
        }
        if (request.getStatus() == MaintenanceStatus.PENDING_APPROVAL) {
            throw new ResourceConflictException(
                    "INVALID_DIAGNOSIS_STATE",
                    "Wait for the pending manager approval decision before replacing the diagnosis.");
        }
        ensureAssignedTechnician(request, actorSubjectId);

        RepairClassification classification = dto.repairClassification() != null
                ? dto.repairClassification()
                : (dto.majorRepairRequired()
                        ? RepairClassification.MAJOR_REPLACEMENT
                        : RepairClassification.ROUTINE_REPAIR);
        boolean requiresApproval = classification.requiresManagerApproval();

        if (requiresApproval
                && (dto.replacementDetails() == null || dto.replacementDetails().isBlank())
                && (dto.recommendedAction() == null || dto.recommendedAction().isBlank())) {
            throw new BusinessRuleException(
                    "REPLACEMENT_DETAILS_REQUIRED",
                    HttpStatus.BAD_REQUEST,
                    "Specify the component replacement details or recommended action for a major replacement.");
        }

        MaintenanceStatus previousStatus = request.getStatus();
        MaintenanceDiagnosis saved = diagnosisRepository.saveAndFlush(MaintenanceDiagnosis.record(
                request,
                actorSubjectId,
                dto.faultDescription(),
                dto.rootCause(),
                dto.recommendedAction(),
                classification,
                dto.replacementDetails(),
                dto.requiredParts(),
                dto.estimatedCost()));

        MaintenanceApproval autoApproval = null;
        if (requiresApproval) {
            // If an earlier diagnosis was approved/pending, reassess approval against this new plan.
            request.markDiagnosed(true);
            String autoRemarks = dto.replacementDetails() != null && !dto.replacementDetails().isBlank()
                    ? dto.replacementDetails().trim()
                    : (dto.recommendedAction() != null && !dto.recommendedAction().isBlank()
                            ? dto.recommendedAction().trim()
                            : dto.faultDescription().trim());
            if (!approvalRepository.existsByMaintenanceRequestIdAndApprovalStatus(
                    requestId, ApprovalStatus.PENDING)) {
                autoApproval = approvalRepository.saveAndFlush(
                        MaintenanceApproval.createPendingForDiagnosis(
                                request, saved, actorSubjectId, autoRemarks));
                request.submitForApproval();
            }
        } else {
            // Routine repair or minor replacement — clear any non-diagnosis major flag and cancel obsolete PENDING approval.
            approvalRepository.findByMaintenanceRequestIdOrderByRequestedAtDesc(requestId).stream()
                    .filter(a -> a.getApprovalStatus() == ApprovalStatus.PENDING)
                    .forEach(a -> {
                        a.cancel("Superseded by " + classification.name() + " diagnosis");
                        approvalRepository.saveAndFlush(a);
                    });
            request.markDiagnosed(false);
            if (previousStatus == MaintenanceStatus.IN_PROGRESS) {
                request.startWork();
            }
        }
        requestRepository.saveAndFlush(request);

        auditPublisher.publish("MAINTENANCE_DIAGNOSIS", saved.getId(), "RECORD_DIAGNOSIS",
                Map.of("maintenanceRequestId", requestId,
                        "repairClassification", classification.name(),
                        "majorRepairRequired", requiresApproval));
        logActivity("RECORD_DIAGNOSIS", actorSubjectId, request,
                "Recorded " + classification.name() + " diagnosis for " + request.getRequestReference()
                        + (requiresApproval
                                ? " (automatically submitted for manager approval)"
                                : " (no manager approval required)"));

        if (autoApproval != null) {
            auditPublisher.publish("MAINTENANCE_APPROVAL", autoApproval.getId(), "SUBMIT_MAINTENANCE_APPROVAL",
                    Map.of("maintenanceRequestId", requestId,
                            "repairClassification", classification.name(),
                            "autoSubmitted", true));
            logActivity("SUBMIT_MAINTENANCE_APPROVAL", actorSubjectId, request,
                    "Automatically submitted " + request.getRequestReference()
                            + " for Authorized Manager approval (" + classification.name() + ")");
        }

        return toDiagnosisResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<DiagnosisResponse> listDiagnoses(Long requestId) {
        requireRequest(requestId);
        return diagnosisRepository.findByMaintenanceRequestIdOrderByDiagnosedAtDesc(requestId)
                .stream()
                .map(this::toDiagnosisResponse)
                .toList();
    }

    @Transactional
    public MaintenanceApprovalResponse submitForApproval(Long requestId, String remarks, String actorSubjectId) {
        MaintenanceRequest request = requireRequest(requestId);
        if (request.getStatus() == MaintenanceStatus.COMPLETED
                || request.getStatus() == MaintenanceStatus.CLOSED
                || request.getStatus() == MaintenanceStatus.READY_FOR_COLLECTION
                || request.getStatus() == MaintenanceStatus.CANCELLED) {
            throw new ResourceConflictException("MAINTENANCE_FINALIZED", "Cannot submit a finalized request for approval.");
        }
        if (request.getStatus() == MaintenanceStatus.REQUESTED) {
            throw new ResourceConflictException(
                    "TECHNICIAN_NOT_ASSIGNED",
                    "Assign a workshop technician before submitting for major maintenance approval.");
        }
        if (request.getStatus() == MaintenanceStatus.PENDING_APPROVAL
                || request.getStatus() == MaintenanceStatus.APPROVED
                || request.getStatus() == MaintenanceStatus.IN_PROGRESS) {
            throw new ResourceConflictException(
                    "APPROVAL_SUBMISSION_INVALID_STATUS",
                    "Request in status " + request.getStatus() + " cannot be submitted for approval.");
        }
        List<MaintenanceDiagnosis> diagnoses =
                diagnosisRepository.findByMaintenanceRequestIdOrderByDiagnosedAtDesc(requestId);
        MaintenanceDiagnosis latestDiag = diagnoses != null && !diagnoses.isEmpty() ? diagnoses.get(0) : null;
        boolean requiresApproval = latestDiag != null
                ? latestDiag.getRepairClassification().requiresManagerApproval()
                : request.isMajorMaintenance();
        if (!requiresApproval) {
            throw new BusinessRuleException(
                    "APPROVAL_NOT_REQUIRED",
                    HttpStatus.BAD_REQUEST,
                    "Manager approval is only required for MAJOR_REPLACEMENT diagnoses.");
        }

        if (approvalRepository.existsByMaintenanceRequestIdAndApprovalStatus(requestId, ApprovalStatus.PENDING)) {
            throw new ResourceConflictException(
                    "PENDING_APPROVAL_EXISTS",
                    "A pending approval already exists for this maintenance request.");
        }

        MaintenanceApproval saved = approvalRepository.saveAndFlush(
                MaintenanceApproval.createPendingForDiagnosis(request, latestDiag, actorSubjectId, remarks));
        request.submitForApproval();
        requestRepository.saveAndFlush(request);

        auditPublisher.publish("MAINTENANCE_APPROVAL", saved.getId(), "SUBMIT_MAINTENANCE_APPROVAL",
                Map.of("maintenanceRequestId", requestId));
        logActivity("SUBMIT_MAINTENANCE_APPROVAL", actorSubjectId, request,
                "Submitted " + request.getRequestReference() + " for major replacement approval");

        return toApprovalResponse(saved);
    }

    @Transactional(readOnly = true)
    public PageResponse<MaintenanceApprovalResponse> listPendingApprovals(Pageable pageable) {
        Pageable validated = PageableValidator.validate(pageable, APPROVAL_SORT_FIELDS, APPROVAL_DEFAULT_SORT);
        var page = approvalRepository
                .findByApprovalStatusAndMaintenanceRequestMajorMaintenanceTrueOrderByRequestedAtAsc(
                        ApprovalStatus.PENDING, validated);
        List<Long> reqIds = page.getContent().stream()
                .map(a -> a.getMaintenanceRequest().getId())
                .distinct()
                .toList();
        Map<Long, MaintenanceDiagnosis> latestDiagByReq = new java.util.HashMap<>();
        Map<Long, MaintenanceInspection> latestInspByReq = new java.util.HashMap<>();
        if (!reqIds.isEmpty()) {
            diagnosisRepository.findLatestByRequestIds(reqIds)
                    .forEach(d -> latestDiagByReq.put(d.getMaintenanceRequest().getId(), d));
            inspectionRepository.findLatestByRequestIds(reqIds)
                    .forEach(i -> latestInspByReq.put(i.getMaintenanceRequest().getId(), i));
        }
        return PageResponse.from(page.map(a -> {
            Long reqId = a.getMaintenanceRequest().getId();
            return toApprovalResponse(a, latestDiagByReq.get(reqId), latestInspByReq.get(reqId));
        }));
    }

    @Transactional(readOnly = true)
    public List<MaintenanceApprovalResponse> listApprovalsForRequest(Long requestId) {
        requireRequest(requestId);
        List<MaintenanceApproval> approvals = approvalRepository
                .findByMaintenanceRequestIdOrderByRequestedAtDesc(requestId);
        if (approvals.isEmpty()) {
            return List.of();
        }
        MaintenanceDiagnosis latestDiag = diagnosisRepository
                .findFirstByMaintenanceRequestIdOrderByDiagnosedAtDesc(requestId)
                .orElse(null);
        MaintenanceInspection latestInsp = inspectionRepository
                .findFirstByMaintenanceRequestIdOrderByInspectionDateDesc(requestId)
                .orElse(null);
        return approvals.stream()
                .map(a -> toApprovalResponse(a, latestDiag, latestInsp))
                .toList();
    }

    @Transactional
    public MaintenanceApprovalResponse approve(Long approvalId, String remarks, String managerSubjectId) {
        MaintenanceApproval approval = approvalRepository.findWithRequestById(approvalId)
                .orElseThrow(() -> new ResourceNotFoundException("Maintenance approval not found: " + approvalId));

        if (approval.getApprovalStatus() != ApprovalStatus.PENDING) {
            throw new ResourceConflictException(
                    "APPROVAL_ALREADY_DECIDED",
                    "This maintenance approval decision has already been finalized.");
        }
        MaintenanceRequest req = approval.getMaintenanceRequest();
        if (managerSubjectId.equals(approval.getRequestedBySubjectId())
                || managerSubjectId.equals(req.getRequestedBySubjectId())) {
            throw new ForbiddenOperationException(
                    "SELF_APPROVAL_FORBIDDEN",
                    "Requester cannot approve their own maintenance approval submission.");
        }
        if (req.getStatus() != MaintenanceStatus.PENDING_APPROVAL) {
            throw new ResourceConflictException(
                    "REQUEST_NOT_PENDING_APPROVAL",
                    "Maintenance request is in status " + req.getStatus() + " and cannot be approved.");
        }

        approval.approve(managerSubjectId, remarks);
        MaintenanceApproval saved = approvalRepository.saveAndFlush(approval);

        req.markApproved();
        requestRepository.saveAndFlush(req);

        auditPublisher.publish("MAINTENANCE_APPROVAL", saved.getId(), "APPROVE_MAINTENANCE",
                Map.of("maintenanceRequestId", req.getId()));
        logActivity("APPROVE_MAINTENANCE", managerSubjectId, req,
                "Approved major repair for " + req.getRequestReference());

        return toApprovalResponse(saved);
    }

    @Transactional
    public MaintenanceApprovalResponse reject(Long approvalId, String remarks, String managerSubjectId) {
        if (remarks == null || remarks.isBlank()) {
            throw new BusinessRuleException(
                    "REJECTION_REMARKS_REQUIRED",
                    HttpStatus.BAD_REQUEST,
                    "Rejection remarks are required.");
        }
        MaintenanceApproval approval = approvalRepository.findWithRequestById(approvalId)
                .orElseThrow(() -> new ResourceNotFoundException("Maintenance approval not found: " + approvalId));

        if (approval.getApprovalStatus() != ApprovalStatus.PENDING) {
            throw new ResourceConflictException(
                    "APPROVAL_ALREADY_DECIDED",
                    "This maintenance approval decision has already been finalized.");
        }
        MaintenanceRequest req = approval.getMaintenanceRequest();
        if (managerSubjectId.equals(approval.getRequestedBySubjectId())
                || managerSubjectId.equals(req.getRequestedBySubjectId())) {
            throw new ForbiddenOperationException(
                    "SELF_APPROVAL_FORBIDDEN",
                    "Requester cannot decide their own maintenance approval submission.");
        }
        if (req.getStatus() != MaintenanceStatus.PENDING_APPROVAL) {
            throw new ResourceConflictException(
                    "REQUEST_NOT_PENDING_APPROVAL",
                    "Maintenance request is in status " + req.getStatus() + " and cannot be rejected.");
        }

        approval.reject(managerSubjectId, remarks);
        MaintenanceApproval saved = approvalRepository.saveAndFlush(approval);

        req.markApprovalRejected();
        requestRepository.saveAndFlush(req);

        auditPublisher.publish("MAINTENANCE_APPROVAL", saved.getId(), "REJECT_MAINTENANCE",
                Map.of("maintenanceRequestId", req.getId(), "remarks", remarks.trim()));
        logActivity("REJECT_MAINTENANCE", managerSubjectId, req,
                "Rejected major repair for " + req.getRequestReference() + ": " + remarks.trim());

        return toApprovalResponse(saved);
    }

    @Transactional
    public WorkRecordResponse recordWork(Long requestId, RecordWorkDto dto, String technicianSubjectId) {
        if (dto.workStartedAt() != null && dto.workCompletedAt() != null
                && dto.workCompletedAt().isBefore(dto.workStartedAt())) {
            throw new BusinessRuleException(
                    "INVALID_WORK_TIMESTAMPS",
                    HttpStatus.BAD_REQUEST,
                    "Work completion timestamp must not precede start timestamp.");
        }
        MaintenanceRequest request = requireRequest(requestId);
        ensureExecutableForRepair(request);
        ensureAssignedTechnician(request, technicianSubjectId);

        MaintenanceWorkRecord saved = workRecordRepository.saveAndFlush(MaintenanceWorkRecord.record(
                request,
                technicianSubjectId,
                dto.workDescription(),
                dto.workStartedAt(),
                dto.workCompletedAt(),
                dto.workResult(),
                dto.laborCost() != null ? dto.laborCost() : BigDecimal.ZERO));

        if (request.getStatus() != MaintenanceStatus.IN_PROGRESS) {
            request.startWork();
            requestRepository.saveAndFlush(request);
        }

        auditPublisher.publish("MAINTENANCE_WORK_RECORD", saved.getId(), "RECORD_REPAIR_WORK",
                Map.of("maintenanceRequestId", requestId));
        logActivity("RECORD_REPAIR_WORK", technicianSubjectId, request,
                "Logged repair work on " + request.getRequestReference());

        return toWorkRecordResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<WorkRecordResponse> listWorkRecords(Long requestId) {
        requireRequest(requestId);
        return workRecordRepository.findByMaintenanceRequestIdOrderByCreatedAtDesc(requestId)
                .stream()
                .map(this::toWorkRecordResponse)
                .toList();
    }

    @Transactional
    public MaintenanceRequestResponse complete(
            Long requestId,
            CompleteMaintenanceDto dto,
            String technicianSubjectId) {
        MaintenanceRequest request = requireRequest(requestId);
        ensureExecutableForRepair(request);
        if (technicianSubjectId != null) {
            ensureAssignedTechnician(request, technicianSubjectId);
        }

        String normalizedCondition = null;
        if (dto.resultingAssetCondition() != null && !dto.resultingAssetCondition().isBlank()) {
            normalizedCondition = dto.resultingAssetCondition().trim().toUpperCase(Locale.ROOT);
            if (!VALID_CONDITIONS.contains(normalizedCondition)) {
                throw new BusinessRuleException(
                        "INVALID_ASSET_CONDITION",
                        HttpStatus.BAD_REQUEST,
                        "Unsupported resulting asset condition: " + dto.resultingAssetCondition());
            }
        }

        if (workRecordRepository.findByMaintenanceRequestIdOrderByCreatedAtDesc(requestId).isEmpty()) {
            throw new ResourceConflictException(
                    "WORK_RECORD_REQUIRED",
                    "At least one repair work record is required before completing maintenance.");
        }

        if (dto.collectionLocationId() == null) {
            throw new BusinessRuleException(
                    "COLLECTION_LOCATION_REQUIRED",
                    HttpStatus.BAD_REQUEST,
                    "Select a registered collection location before marking the repair ready for collection.");
        }
        AssetServiceClient.LocationSummaryResponse collectionLocation = assetServiceClient
                .listLocations(true)
                .stream()
                .filter(loc -> loc.id() != null && loc.id().equals(dto.collectionLocationId()) && loc.active())
                .findFirst()
                .orElseThrow(() -> new BusinessRuleException(
                        "COLLECTION_LOCATION_INVALID",
                        HttpStatus.UNPROCESSABLE_ENTITY,
                        "Selected collection location does not exist or is inactive."));

        request.markReadyForCollection(
                dto.repairSummary(),
                dto.completionNotes(),
                normalizedCondition,
                collectionLocation.id(),
                collectionLocation.code(),
                collectionLocation.name());
        MaintenanceRequest saved = requestRepository.saveAndFlush(request);

        // Do NOT change asset status to AVAILABLE yet; preserve custodian ownership in UNDER_MAINTENANCE
        // until the assigned custodian confirms physical receipt of the repaired equipment.
        String locationLabel = collectionLocation.name() + " (" + collectionLocation.code() + ")";
        logActivity("READY_FOR_COLLECTION", technicianSubjectId != null ? technicianSubjectId : "system", saved,
                "Repair completed for " + saved.getRequestReference()
                        + "; ready for collection at " + locationLabel);
        auditPublisher.publish("MAINTENANCE_REQUEST", saved.getId(), "READY_FOR_COLLECTION",
                Map.of("assetId", saved.getAssetId(),
                        "totalMaterialCost", saved.getTotalMaterialCost().toPlainString(),
                        "collectionLocationId", collectionLocation.id(),
                        "collectionLocationCode", collectionLocation.code()));

        return MaintenanceRequestResponse.from(saved);
    }

    @Transactional
    public MaintenanceRequestResponse confirmReceipt(Long requestId, String remarks, Authentication authentication) {
        MaintenanceRequest request = requireRequest(requestId);
        String actor = SecuritySubjectUtils.requireSubject(authentication);

        boolean isCheckInLinked = request.getAssetReturnId() != null;
        if (isCheckInLinked) {
            boolean isOfficer = SecuritySubjectUtils.hasRole(authentication, CommonRoles.ASSET_OFFICER)
                    || hasAuthority(authentication, "ACTOR_ASSET_OFFICER");
            if (!isOfficer) {
                throw new ForbiddenOperationException(
                        "ASSET_OFFICER_CONFIRMATION_REQUIRED",
                        "Repaired check-in hardware must be physically verified and confirmed by an Asset Officer.");
            }
        } else if (!SecuritySubjectUtils.hasRole(authentication, CommonRoles.DEPARTMENT_CUSTODIAN)
                && !hasAuthority(authentication, "ACTOR_DEPARTMENT_CUSTODIAN")) {
            throw new ForbiddenOperationException(
                    "CUSTODIAN_CONFIRMATION_REQUIRED",
                    "Only the assigned department custodian can confirm receipt of repaired equipment.");
        }

        // Idempotent closure if already confirmed by the same actor
        if (request.getStatus() == MaintenanceStatus.CLOSED
                && actor.equals(request.getReceiptConfirmedBySubjectId())) {
            return MaintenanceRequestResponse.from(request);
        }
        if (request.getStatus() != MaintenanceStatus.READY_FOR_COLLECTION) {
            throw new ResourceConflictException(
                    "INVALID_COLLECTION_STATUS",
                    "Only READY_FOR_COLLECTION maintenance requests can be confirmed for receipt (current: " + request.getStatus() + ").");
        }

        if (!isCheckInLinked) {
            String expectedCustodian = request.getCustodianSubjectId();
            if (expectedCustodian == null || expectedCustodian.isBlank()) {
                AssetServiceClient.AssetEligibilityResponse eligibility =
                        assetServiceClient.checkMaintenanceEligibility(request.getAssetId());
                expectedCustodian = eligibility != null ? eligibility.currentCustodianSubjectId() : null;
            }
            if (expectedCustodian == null || !actor.equals(expectedCustodian)) {
                throw new ForbiddenOperationException(
                        "CUSTODIAN_MISMATCH",
                        "Only the original assigned custodian may confirm receipt of this equipment.");
            }
        }

        request.confirmReceipt(actor);
        MaintenanceRequest saved = requestRepository.saveAndFlush(request);

        String reason = remarks != null && !remarks.isBlank()
                ? remarks.trim()
                : (isCheckInLinked
                        ? "Repaired check-in asset verified by Asset Officer"
                        : "Repaired equipment receipt confirmed by custodian");
        // Enqueue durable domain outbox event atomically with maintenance CLOSED confirmation.
        // asset-service processes it idempotently via processed_events so temporary outages never lose sync
        // and duplicate deliveries never repeat the status transition or condition history entry.
        java.util.Map<String, Object> syncPayload = new java.util.LinkedHashMap<>();
        syncPayload.put("assetId", saved.getAssetId());
        syncPayload.put("targetStatus", isCheckInLinked ? "AVAILABLE" : "ASSIGNED");
        if (saved.getResultingAssetCondition() != null) {
            syncPayload.put("newCondition", saved.getResultingAssetCondition());
        }
        syncPayload.put("reason", reason);
        syncPayload.put("sourceReference", saved.getRequestReference());
        syncPayload.put("actorSubjectId", actor);
        auditPublisher.publishDomainEvent(
                "asset-service",
                "MAINTENANCE_REQUEST",
                saved.getId(),
                saved.getRequestReference(),
                "MAINTENANCE_ASSET_STATUS_SYNC",
                syncPayload);

        logActivity("CONFIRM_COLLECTION_RECEIPT", actor, saved,
                "Custodian confirmed receipt of repaired " + saved.getAssetTagSnapshot()
                        + " (" + saved.getRequestReference() + ") — CLOSED");
        auditPublisher.publish("MAINTENANCE_REQUEST", saved.getId(), "CONFIRM_COLLECTION_RECEIPT",
                Map.of("assetId", saved.getAssetId(),
                        "confirmedBy", actor));

        return MaintenanceRequestResponse.from(saved);
    }

    @Transactional
    public MaintenanceRequestResponse reopenRequest(Long requestId, ReopenMaintenanceDto dto, Authentication authentication) {
        MaintenanceRequest previous = requireRequest(requestId);
        if (previous.getStatus() != MaintenanceStatus.CLOSED
                && previous.getStatus() != MaintenanceStatus.COMPLETED) {
            throw new ResourceConflictException(
                    "INVALID_REOPEN_STATUS",
                    "Only CLOSED or COMPLETED maintenance requests can be reopened as a follow-up issue.");
        }
        String actor = SecuritySubjectUtils.requireSubject(authentication);
        if (isCustodianOnly(authentication)) {
            String owner = previous.getCustodianSubjectId() != null
                    ? previous.getCustodianSubjectId()
                    : previous.getRequestedBySubjectId();
            if (!actor.equals(owner)) {
                throw new ForbiddenOperationException(
                        "CUSTODIAN_MISMATCH",
                        "You can only reopen maintenance issues for your own assigned equipment.");
            }
        }
        if (requestRepository.existsByAssetIdAndStatusNotIn(previous.getAssetId(), FINALIZED_STATUSES)) {
            throw new ResourceConflictException(
                    "OPEN_MAINTENANCE_EXISTS",
                    "An open maintenance request already exists for this asset.");
        }

        String ref = identifierGenerator.nextId(
                IdentifierConfig.PREFIX_MAINTENANCE, IdentifierConfig.SEQ_MAINTENANCE);
        MaintenanceRequest reopened = MaintenanceRequest.create(
                ref,
                previous.getAssetId(),
                previous.getAssetTagSnapshot(),
                actor,
                dto.reason().trim(),
                dto.priority() != null ? dto.priority() : previous.getPriority(),
                false);
        reopened.setOwnershipContext(
                previous.getDepartmentId(),
                previous.getDepartmentCode(),
                previous.getCustodianSubjectId());
        reopened.linkReopenedFrom(previous.getId());
        MaintenanceRequest saved = requestRepository.saveAndFlush(reopened);

        logActivity("REOPEN_MAINTENANCE_REQUEST", actor, saved,
                "Reopened fault linked to " + previous.getRequestReference()
                        + " as " + saved.getRequestReference());
        auditPublisher.publish("MAINTENANCE_REQUEST", saved.getId(), "REOPEN_MAINTENANCE_REQUEST",
                Map.of("reopenedFromRequestId", previous.getId(),
                        "previousReference", previous.getRequestReference(),
                        "requestReference", saved.getRequestReference()));

        return MaintenanceRequestResponse.from(saved);
    }

    @Transactional
    public MaintenanceRequestResponse complete(Long requestId, CompleteMaintenanceDto dto) {
        return complete(requestId, dto, null);
    }

    @Transactional(readOnly = true)
    public List<MaintenanceRequestResponse> historyForAsset(Long assetId) {
        return historyForAsset(assetId, null);
    }

    @Transactional(readOnly = true)
    public List<MaintenanceRequestResponse> historyForAsset(Long assetId, Authentication authentication) {
        if (authentication != null && isCustodianOnly(authentication)) {
            String actor = SecuritySubjectUtils.requireSubject(authentication);
            AssetServiceClient.AssetEligibilityResponse eligibility =
                    assetServiceClient.checkMaintenanceEligibility(assetId);
            if (eligibility == null || !actor.equals(eligibility.currentCustodianSubjectId())) {
                throw new ForbiddenOperationException(
                        "MAINTENANCE_ACCESS_DENIED",
                        "Custodians may only view maintenance history for assets assigned to their custody.");
            }
        }
        return requestRepository.findByAssetIdOrderByRequestDateDesc(assetId)
                .stream()
                .map(MaintenanceRequestResponse::from)
                .toList();
    }

    public void ensureExecutableForRepair(MaintenanceRequest request) {
        if (request.getStatus() == MaintenanceStatus.COMPLETED
                || request.getStatus() == MaintenanceStatus.CLOSED
                || request.getStatus() == MaintenanceStatus.READY_FOR_COLLECTION
                || request.getStatus() == MaintenanceStatus.CANCELLED) {
            throw new ResourceConflictException(
                    "MAINTENANCE_FINALIZED",
                    "Cannot modify a completed, ready-for-collection, closed, or cancelled maintenance request.");
        }
        if (request.getStatus() == MaintenanceStatus.REQUESTED) {
            throw new ResourceConflictException(
                    "TECHNICIAN_NOT_ASSIGNED",
                    "A technician must be assigned before repair work can proceed.");
        }
        List<MaintenanceDiagnosis> diagnoses =
                diagnosisRepository.findByMaintenanceRequestIdOrderByDiagnosedAtDesc(request.getId());
        MaintenanceDiagnosis latestDiag = diagnoses != null && !diagnoses.isEmpty() ? diagnoses.get(0) : null;
        boolean requiresApproval = latestDiag != null
                ? latestDiag.getRepairClassification().requiresManagerApproval()
                : request.isMajorMaintenance();

        if (requiresApproval) {
            if (request.getStatus() == MaintenanceStatus.PENDING_APPROVAL
                    || request.getStatus() == MaintenanceStatus.APPROVAL_REJECTED) {
                throw new ResourceConflictException(
                        "MAJOR_MAINTENANCE_APPROVAL_REQUIRED",
                        "Major replacement requires Authorized Manager approval before repair execution.");
            }
            List<MaintenanceApproval> approvals = approvalRepository
                    .findByMaintenanceRequestIdOrderByRequestedAtDesc(request.getId());
            if (approvals.isEmpty() || approvals.get(0).getApprovalStatus() != ApprovalStatus.APPROVED) {
                throw new ResourceConflictException(
                        "MAJOR_MAINTENANCE_APPROVAL_REQUIRED",
                        "Major replacement requires Authorized Manager approval before repair execution.");
            }
            MaintenanceApproval latestApproval = approvals.get(0);
            if (latestDiag != null
                    && latestDiag.getId() != null
                    && latestApproval.getDiagnosisId() != null
                    && !latestApproval.getDiagnosisId().equals(latestDiag.getId())) {
                throw new ResourceConflictException(
                        "MAJOR_MAINTENANCE_APPROVAL_REQUIRED",
                        "The proposed major replacement changed since the last approval; submit a new approval request.");
            }
        }
    }

    public void ensureAssignedTechnician(MaintenanceRequest request, String actorSubjectId) {
        if (request.getAssignedTechnicianSubjectId() == null
                || !request.getAssignedTechnicianSubjectId().equals(actorSubjectId)) {
            throw new ForbiddenOperationException(
                    "WORK_ORDER_NOT_ASSIGNED_TO_TECHNICIAN",
                    "Only the assigned workshop technician may execute work on this maintenance request.");
        }
    }

    @Transactional(readOnly = true)
    public MaintenanceRequest requireRequest(Long requestId) {
        return requestRepository.findById(requestId)
                .orElseThrow(() -> new ResourceNotFoundException("Maintenance request not found: " + requestId));
    }

    private void logActivity(String eventType, String actor, MaintenanceRequest req, String summary) {
        if (activityService == null) {
            return;
        }
        activityService.record(
                UUID.randomUUID().toString(),
                eventType,
                actor != null && !actor.isBlank() ? actor : "system",
                "MAINTENANCE_REQUEST",
                String.valueOf(req.getId()),
                req.getRequestReference(),
                req.getAssetId(),
                req.getAssignedTechnicianSubjectId(),
                req.getRequestedBySubjectId(),
                summary);
    }

    private static boolean hasAuthority(Authentication authentication, String authority) {
        return authentication != null && authentication.getAuthorities().stream()
                .anyMatch(ga -> authority.equals(ga.getAuthority()));
    }

    private static boolean isCustodianOnly(Authentication authentication) {
        if (authentication == null) {
            return false;
        }
        boolean isCustodian = SecuritySubjectUtils.hasRole(authentication, CommonRoles.DEPARTMENT_CUSTODIAN)
                || hasAuthority(authentication, "ACTOR_DEPARTMENT_CUSTODIAN");
        boolean isPrivileged = SecuritySubjectUtils.hasRole(authentication, CommonRoles.ASSET_OFFICER)
                || SecuritySubjectUtils.hasRole(authentication, CommonRoles.WORKSHOP_TECHNICIAN)
                || SecuritySubjectUtils.hasRole(authentication, CommonRoles.AUTHORIZED_MANAGER)
                || SecuritySubjectUtils.hasRole(authentication, CommonRoles.AUDITOR)
                || SecuritySubjectUtils.hasRole(authentication, CommonRoles.SYSTEM_ADMIN)
                || SecuritySubjectUtils.hasRole(authentication, CommonRoles.INTERNAL_SERVICE)
                || hasAuthority(authentication, "ACTOR_ASSET_OFFICER")
                || hasAuthority(authentication, "ACTOR_WORKSHOP_TECHNICIAN")
                || hasAuthority(authentication, "ACTOR_AUTHORIZED_MANAGER")
                || hasAuthority(authentication, "ACTOR_AUDITOR")
                || hasAuthority(authentication, "ACTOR_SYSTEM_ADMIN");
        return isCustodian && !isPrivileged;
    }

    private InspectionResponse toInspectionResponse(MaintenanceInspection i) {
        return new InspectionResponse(
                i.getId(), i.getMaintenanceRequest().getId(), i.getInspectionDate(),
                i.getInspectedBySubjectId(), i.getFindings(), i.getConditionAssessment(), i.getRecommendation());
    }

    private DiagnosisResponse toDiagnosisResponse(MaintenanceDiagnosis d) {
        return new DiagnosisResponse(
                d.getId(), d.getMaintenanceRequest().getId(), d.getDiagnosedBySubjectId(),
                d.getFaultDescription(), d.getRootCause(), d.getRecommendedAction(),
                d.isMajorRepairRequired(),
                d.getRepairClassification().name(),
                d.getReplacementDetails(),
                d.getRequiredParts(),
                d.getEstimatedCost(),
                d.getDiagnosedAt());
    }

    private MaintenanceApprovalResponse toApprovalResponse(MaintenanceApproval a) {
        Long reqId = a.getMaintenanceRequest().getId();
        MaintenanceDiagnosis latestDiag = diagnosisRepository
                .findFirstByMaintenanceRequestIdOrderByDiagnosedAtDesc(reqId)
                .orElse(null);
        MaintenanceInspection latestInsp = inspectionRepository
                .findFirstByMaintenanceRequestIdOrderByInspectionDateDesc(reqId)
                .orElse(null);
        return toApprovalResponse(a, latestDiag, latestInsp);
    }

    private MaintenanceApprovalResponse toApprovalResponse(
            MaintenanceApproval a,
            MaintenanceDiagnosis latestDiag,
            MaintenanceInspection latestInsp) {
        MaintenanceRequest req = a.getMaintenanceRequest();
        Long reqId = req.getId();

        return new MaintenanceApprovalResponse(
                a.getId(),
                reqId,
                a.getRequestedBySubjectId(),
                a.getApprovedBySubjectId(),
                a.getApprovalStatus().name(),
                a.getApprovalRemarks(),
                a.getRequestedAt(),
                a.getDecidedAt(),
                req.getRequestReference(),
                req.getAssetId(),
                req.getAssetTagSnapshot(),
                req.getPriority() != null ? req.getPriority().name() : null,
                req.getProblemDescription(),
                latestDiag != null ? latestDiag.getFaultDescription() : null,
                latestDiag != null ? latestDiag.getRootCause() : null,
                latestDiag != null ? latestDiag.getRecommendedAction() : null,
                req.getTotalMaterialCost(),
                latestInsp != null ? latestInsp.getFindings() : null,
                latestInsp != null ? latestInsp.getConditionAssessment() : null,
                latestInsp != null ? latestInsp.getRecommendation() : null,
                a.getDiagnosisId(),
                a.getRepairClassification() != null
                        ? a.getRepairClassification().name()
                        : (latestDiag != null ? latestDiag.getRepairClassification().name() : null),
                a.getReplacementDetails() != null
                        ? a.getReplacementDetails()
                        : (latestDiag != null ? latestDiag.getReplacementDetails() : null),
                a.getEstimatedCost() != null
                        ? a.getEstimatedCost()
                        : (latestDiag != null ? latestDiag.getEstimatedCost() : null));
    }

    private WorkRecordResponse toWorkRecordResponse(MaintenanceWorkRecord w) {
        return new WorkRecordResponse(
                w.getId(), w.getMaintenanceRequest().getId(), w.getTechnicianSubjectId(),
                w.getWorkDescription(), w.getWorkStartedAt(), w.getWorkCompletedAt(),
                w.getWorkResult(), w.getLaborCost(), w.getCreatedAt());
    }
}

