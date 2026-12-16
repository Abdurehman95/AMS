package com.asseterp.maintenance.request.application;

import com.asseterp.common.error.BusinessRuleException;
import com.asseterp.common.error.ForbiddenOperationException;
import com.asseterp.common.error.ResourceConflictException;
import com.asseterp.common.error.ResourceNotFoundException;
import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.pagination.PageableValidator;
import com.asseterp.common.security.CommonRoles;
import com.asseterp.common.security.SecuritySubjectUtils;
import com.asseterp.maintenance.approval.domain.ApprovalStatus;
import com.asseterp.maintenance.approval.domain.MaintenanceApproval;
import com.asseterp.maintenance.approval.persistence.MaintenanceApprovalRepository;
import com.asseterp.maintenance.audit.AuditPublisher;
import com.asseterp.maintenance.diagnosis.domain.MaintenanceDiagnosis;
import com.asseterp.maintenance.diagnosis.persistence.MaintenanceDiagnosisRepository;
import com.asseterp.maintenance.inspection.domain.MaintenanceInspection;
import com.asseterp.maintenance.inspection.persistence.MaintenanceInspectionRepository;
import com.asseterp.maintenance.integration.AssetServiceClient;
import com.asseterp.maintenance.request.api.dto.CreateMaintenanceRequestDto;
import com.asseterp.maintenance.request.api.dto.MaintenanceRequestResponse;
import com.asseterp.maintenance.request.api.dto.MaintenanceWorkflowDtos.CompleteMaintenanceDto;
import com.asseterp.maintenance.request.api.dto.MaintenanceWorkflowDtos.DiagnosisResponse;
import com.asseterp.maintenance.request.api.dto.MaintenanceWorkflowDtos.InspectionResponse;
import com.asseterp.maintenance.request.api.dto.MaintenanceWorkflowDtos.MaintenanceApprovalResponse;
import com.asseterp.maintenance.request.api.dto.MaintenanceWorkflowDtos.RecordDiagnosisDto;
import com.asseterp.maintenance.request.api.dto.MaintenanceWorkflowDtos.RecordInspectionDto;
import com.asseterp.maintenance.request.api.dto.MaintenanceWorkflowDtos.RecordWorkDto;
import com.asseterp.maintenance.request.api.dto.MaintenanceWorkflowDtos.WorkRecordResponse;
import com.asseterp.maintenance.request.domain.MaintenancePriority;
import com.asseterp.maintenance.request.domain.MaintenanceRequest;
import com.asseterp.maintenance.request.domain.MaintenanceStatus;
import com.asseterp.maintenance.request.persistence.MaintenanceRequestRepository;
import com.asseterp.maintenance.work.domain.MaintenanceWorkRecord;
import com.asseterp.maintenance.work.persistence.MaintenanceWorkRecordRepository;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import jakarta.persistence.criteria.Predicate;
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

    private final MaintenanceRequestRepository requestRepository;
    private final MaintenanceInspectionRepository inspectionRepository;
    private final MaintenanceDiagnosisRepository diagnosisRepository;
    private final MaintenanceApprovalRepository approvalRepository;
    private final MaintenanceWorkRecordRepository workRecordRepository;
    private final AssetServiceClient assetServiceClient;
    private final AuditPublisher auditPublisher;

    public MaintenanceWorkflowService(
            MaintenanceRequestRepository requestRepository,
            MaintenanceInspectionRepository inspectionRepository,
            MaintenanceDiagnosisRepository diagnosisRepository,
            MaintenanceApprovalRepository approvalRepository,
            MaintenanceWorkRecordRepository workRecordRepository,
            AssetServiceClient assetServiceClient,
            AuditPublisher auditPublisher) {
        this.requestRepository = requestRepository;
        this.inspectionRepository = inspectionRepository;
        this.diagnosisRepository = diagnosisRepository;
        this.approvalRepository = approvalRepository;
        this.workRecordRepository = workRecordRepository;
        this.assetServiceClient = assetServiceClient;
        this.auditPublisher = auditPublisher;
    }

    @Transactional
    public MaintenanceRequestResponse createRequest(CreateMaintenanceRequestDto dto, Authentication authentication) {
        String actor = SecuritySubjectUtils.requireSubject(authentication);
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

        String ref = "MNT-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase(Locale.ROOT);
        MaintenanceRequest saved = requestRepository.saveAndFlush(MaintenanceRequest.create(
                ref,
                dto.assetId(),
                eligibility.assetTag(),
                actor,
                dto.problemDescription(),
                dto.priority(),
                dto.majorMaintenance()));

        auditPublisher.publish("MAINTENANCE_REQUEST", saved.getId(), "CREATE_MAINTENANCE_REQUEST",
                Map.of("requestReference", saved.getRequestReference(),
                        "assetId", saved.getAssetId(),
                        "majorMaintenance", saved.isMajorMaintenance()));

        return MaintenanceRequestResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public PageResponse<MaintenanceRequestResponse> searchRequests(
            Long assetId,
            MaintenanceStatus status,
            MaintenancePriority priority,
            String technician,
            Pageable pageable) {
        Pageable validated = PageableValidator.validate(pageable, ALLOWED_SORT_FIELDS, DEFAULT_SORT);
        String cleanTech = technician != null && !technician.isBlank() ? technician.trim() : null;
        Specification<MaintenanceRequest> spec = (root, cq, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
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
            return cb.and(predicates.toArray(Predicate[]::new));
        };
        return PageResponse.from(requestRepository
                .findAll(spec, validated)
                .map(MaintenanceRequestResponse::from));
    }

    @Transactional(readOnly = true)
    public MaintenanceRequestResponse getRequest(Long requestId) {
        return MaintenanceRequestResponse.from(requireRequest(requestId));
    }

    @Transactional
    public MaintenanceRequestResponse assignTechnician(Long requestId, String technicianSubjectId) {
        MaintenanceRequest request = requireRequest(requestId);
        if (request.getStatus() != MaintenanceStatus.REQUESTED
                && request.getStatus() != MaintenanceStatus.ASSIGNED) {
            throw new ResourceConflictException(
                    "INVALID_MAINTENANCE_STATUS",
                    "Only REQUESTED or ASSIGNED maintenance requests can be assigned.");
        }

        boolean transitioningIntoWorkshop = request.getStatus() == MaintenanceStatus.REQUESTED;
        request.assignTechnician(technicianSubjectId);
        MaintenanceRequest saved = requestRepository.saveAndFlush(request);

        if (transitioningIntoWorkshop) {
            assetServiceClient.transitionAssetStatus(
                    saved.getAssetId(),
                    "UNDER_MAINTENANCE",
                    null,
                    "Assigned to internal workshop technician",
                    saved.getRequestReference());
        }

        auditPublisher.publish("MAINTENANCE_REQUEST", saved.getId(), "ASSIGN_TECHNICIAN",
                Map.of("technicianSubjectId", saved.getAssignedTechnicianSubjectId()));

        return MaintenanceRequestResponse.from(saved);
    }

    @Transactional
    public MaintenanceRequestResponse updateStatus(Long requestId, String targetStatusRaw, String notes) {
        MaintenanceRequest request = requireRequest(requestId);
        MaintenanceStatus target;
        try {
            target = MaintenanceStatus.valueOf(targetStatusRaw.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            throw new BusinessRuleException("INVALID_STATUS", HttpStatus.BAD_REQUEST, "Unknown status: " + targetStatusRaw);
        }

        if (target == MaintenanceStatus.IN_PROGRESS) {
            ensureExecutableForRepair(request);
            request.startWork();
        } else if (target == MaintenanceStatus.CANCELLED) {
            if (request.getStatus() == MaintenanceStatus.COMPLETED || request.getStatus() == MaintenanceStatus.CANCELLED) {
                throw new ResourceConflictException("INVALID_STATUS_TRANSITION", "Request is already finalized.");
            }
            boolean wasInWorkshop = request.getStatus() != MaintenanceStatus.REQUESTED;
            request.cancel(notes);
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
    public InspectionResponse recordInspection(Long requestId, RecordInspectionDto dto, String actorSubjectId) {
        MaintenanceRequest request = requireRequest(requestId);
        if (request.getStatus() == MaintenanceStatus.COMPLETED || request.getStatus() == MaintenanceStatus.CANCELLED) {
            throw new ResourceConflictException("MAINTENANCE_FINALIZED", "Cannot inspect a finalized maintenance request.");
        }
        if (request.getStatus() == MaintenanceStatus.REQUESTED) {
            throw new ResourceConflictException("TECHNICIAN_NOT_ASSIGNED", "Assign a technician before recording inspection.");
        }

        MaintenanceInspection saved = inspectionRepository.saveAndFlush(MaintenanceInspection.record(
                request, actorSubjectId, dto.findings(), dto.conditionAssessment(), dto.recommendation()));
        if (request.getStatus() == MaintenanceStatus.ASSIGNED) {
            request.markInspected();
            requestRepository.saveAndFlush(request);
        }

        auditPublisher.publish("MAINTENANCE_INSPECTION", saved.getId(), "RECORD_INSPECTION",
                Map.of("maintenanceRequestId", requestId));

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
        if (request.getStatus() == MaintenanceStatus.COMPLETED || request.getStatus() == MaintenanceStatus.CANCELLED) {
            throw new ResourceConflictException("MAINTENANCE_FINALIZED", "Cannot diagnose a finalized maintenance request.");
        }
        if (request.getStatus() == MaintenanceStatus.REQUESTED) {
            throw new ResourceConflictException("TECHNICIAN_NOT_ASSIGNED", "Assign a technician before recording diagnosis.");
        }

        MaintenanceDiagnosis saved = diagnosisRepository.saveAndFlush(MaintenanceDiagnosis.record(
                request,
                actorSubjectId,
                dto.faultDescription(),
                dto.rootCause(),
                dto.recommendedAction(),
                dto.majorRepairRequired()));

        request.markDiagnosed(dto.majorRepairRequired());
        requestRepository.saveAndFlush(request);

        auditPublisher.publish("MAINTENANCE_DIAGNOSIS", saved.getId(), "RECORD_DIAGNOSIS",
                Map.of("maintenanceRequestId", requestId, "majorRepairRequired", dto.majorRepairRequired()));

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
        if (request.getStatus() == MaintenanceStatus.COMPLETED || request.getStatus() == MaintenanceStatus.CANCELLED) {
            throw new ResourceConflictException("MAINTENANCE_FINALIZED", "Cannot submit a finalized request for approval.");
        }
        if (approvalRepository.existsByMaintenanceRequestIdAndApprovalStatus(requestId, ApprovalStatus.PENDING)) {
            throw new ResourceConflictException(
                    "PENDING_APPROVAL_EXISTS",
                    "A pending approval already exists for this maintenance request.");
        }

        MaintenanceApproval saved = approvalRepository.saveAndFlush(
                MaintenanceApproval.createPending(request, actorSubjectId, remarks));
        request.submitForApproval();
        requestRepository.saveAndFlush(request);

        auditPublisher.publish("MAINTENANCE_APPROVAL", saved.getId(), "SUBMIT_MAINTENANCE_APPROVAL",
                Map.of("maintenanceRequestId", requestId));

        return toApprovalResponse(saved);
    }

    @Transactional(readOnly = true)
    public PageResponse<MaintenanceApprovalResponse> listPendingApprovals(Pageable pageable) {
        Pageable validated = PageableValidator.validate(pageable, APPROVAL_SORT_FIELDS, APPROVAL_DEFAULT_SORT);
        return PageResponse.from(approvalRepository
                .findByApprovalStatusOrderByRequestedAtAsc(ApprovalStatus.PENDING, validated)
                .map(this::toApprovalResponse));
    }

    @Transactional(readOnly = true)
    public List<MaintenanceApprovalResponse> listApprovalsForRequest(Long requestId) {
        requireRequest(requestId);
        return approvalRepository.findByMaintenanceRequestIdOrderByRequestedAtDesc(requestId)
                .stream()
                .map(this::toApprovalResponse)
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
        if (managerSubjectId.equals(approval.getRequestedBySubjectId())) {
            throw new ForbiddenOperationException(
                    "SELF_APPROVAL_FORBIDDEN",
                    "Requester cannot approve their own maintenance approval submission.");
        }

        approval.approve(managerSubjectId, remarks);
        MaintenanceApproval saved = approvalRepository.saveAndFlush(approval);

        MaintenanceRequest req = saved.getMaintenanceRequest();
        req.markApproved();
        requestRepository.saveAndFlush(req);

        auditPublisher.publish("MAINTENANCE_APPROVAL", saved.getId(), "APPROVE_MAINTENANCE",
                Map.of("maintenanceRequestId", req.getId()));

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

        approval.reject(managerSubjectId, remarks);
        MaintenanceApproval saved = approvalRepository.saveAndFlush(approval);

        MaintenanceRequest req = saved.getMaintenanceRequest();
        req.markApprovalRejected();
        requestRepository.saveAndFlush(req);

        auditPublisher.publish("MAINTENANCE_APPROVAL", saved.getId(), "REJECT_MAINTENANCE",
                Map.of("maintenanceRequestId", req.getId(), "remarks", remarks.trim()));

        return toApprovalResponse(saved);
    }

    @Transactional
    public WorkRecordResponse recordWork(Long requestId, RecordWorkDto dto, String technicianSubjectId) {
        MaintenanceRequest request = requireRequest(requestId);
        ensureExecutableForRepair(request);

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
    public MaintenanceRequestResponse complete(Long requestId, CompleteMaintenanceDto dto) {
        MaintenanceRequest request = requireRequest(requestId);
        ensureExecutableForRepair(request);

        if (workRecordRepository.findByMaintenanceRequestIdOrderByCreatedAtDesc(requestId).isEmpty()) {
            throw new ResourceConflictException(
                    "WORK_RECORD_REQUIRED",
                    "At least one repair work record is required before completing maintenance.");
        }

        request.complete(dto.completionNotes());
        MaintenanceRequest saved = requestRepository.saveAndFlush(request);

        assetServiceClient.transitionAssetStatus(
                saved.getAssetId(),
                "AVAILABLE",
                dto.resultingAssetCondition(),
                dto.completionNotes(),
                saved.getRequestReference());

        auditPublisher.publish("MAINTENANCE_REQUEST", saved.getId(), "COMPLETE_MAINTENANCE",
                Map.of("assetId", saved.getAssetId(),
                        "totalMaterialCost", saved.getTotalMaterialCost().toPlainString()));

        return MaintenanceRequestResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public List<MaintenanceRequestResponse> historyForAsset(Long assetId) {
        return requestRepository.findByAssetIdOrderByRequestDateDesc(assetId)
                .stream()
                .map(MaintenanceRequestResponse::from)
                .toList();
    }

    public void ensureExecutableForRepair(MaintenanceRequest request) {
        if (request.getStatus() == MaintenanceStatus.COMPLETED
                || request.getStatus() == MaintenanceStatus.CANCELLED) {
            throw new ResourceConflictException(
                    "MAINTENANCE_FINALIZED",
                    "Cannot modify a completed or cancelled maintenance request.");
        }
        if (request.getStatus() == MaintenanceStatus.REQUESTED) {
            throw new ResourceConflictException(
                    "TECHNICIAN_NOT_ASSIGNED",
                    "A technician must be assigned before repair work can proceed.");
        }
        if (request.isMajorMaintenance()) {
            boolean approved = approvalRepository.existsByMaintenanceRequestIdAndApprovalStatus(
                    request.getId(), ApprovalStatus.APPROVED);
            if (!approved || request.getStatus() == MaintenanceStatus.PENDING_APPROVAL
                    || request.getStatus() == MaintenanceStatus.APPROVAL_REJECTED) {
                throw new ResourceConflictException(
                        "MAJOR_MAINTENANCE_APPROVAL_REQUIRED",
                        "Major maintenance requires Authorized Manager approval before repair execution.");
            }
        }
    }

    @Transactional(readOnly = true)
    public MaintenanceRequest requireRequest(Long requestId) {
        return requestRepository.findById(requestId)
                .orElseThrow(() -> new ResourceNotFoundException("Maintenance request not found: " + requestId));
    }

    private static boolean isCustodianOnly(Authentication authentication) {
        return SecuritySubjectUtils.hasRole(authentication, CommonRoles.DEPARTMENT_CUSTODIAN)
                && !SecuritySubjectUtils.hasRole(authentication, CommonRoles.ASSET_OFFICER)
                && !SecuritySubjectUtils.hasRole(authentication, CommonRoles.SYSTEM_ADMIN);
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
                d.isMajorRepairRequired(), d.getDiagnosedAt());
    }

    private MaintenanceApprovalResponse toApprovalResponse(MaintenanceApproval a) {
        return new MaintenanceApprovalResponse(
                a.getId(), a.getMaintenanceRequest().getId(), a.getRequestedBySubjectId(),
                a.getApprovedBySubjectId(), a.getApprovalStatus().name(), a.getApprovalRemarks(),
                a.getRequestedAt(), a.getDecidedAt());
    }

    private WorkRecordResponse toWorkRecordResponse(MaintenanceWorkRecord w) {
        return new WorkRecordResponse(
                w.getId(), w.getMaintenanceRequest().getId(), w.getTechnicianSubjectId(),
                w.getWorkDescription(), w.getWorkStartedAt(), w.getWorkCompletedAt(),
                w.getWorkResult(), w.getLaborCost(), w.getCreatedAt());
    }
}

