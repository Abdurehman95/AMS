package com.asseterp.asset.offboarding.application;

import com.asseterp.asset.activity.application.OperationalActivityService;
import com.asseterp.asset.activity.domain.ActivityScope;
import com.asseterp.asset.audit.AuditPublisher;
import com.asseterp.common.audit.AuditResult;
import com.asseterp.asset.asset.domain.Asset;
import com.asseterp.asset.asset.domain.AssetCondition;
import com.asseterp.asset.asset.domain.AssetStatus;
import com.asseterp.asset.asset.persistence.AssetRepository;
import com.asseterp.asset.assignment.domain.AssetAssignment;
import com.asseterp.asset.assignment.domain.AssignmentStatus;
import com.asseterp.asset.assignment.persistence.AssetAssignmentRepository;
import com.asseterp.asset.condition.domain.AssetConditionHistory;
import com.asseterp.asset.condition.domain.ConditionChangeSource;
import com.asseterp.asset.condition.persistence.AssetConditionHistoryRepository;
import com.asseterp.asset.department.domain.Department;
import com.asseterp.asset.employee.domain.Employee;
import com.asseterp.asset.employee.persistence.EmployeeRepository;
import com.asseterp.asset.inventory.application.InventoryService;
import com.asseterp.asset.inventory.domain.InventoryTransaction;
import com.asseterp.asset.inventory.domain.InventoryTransactionType;
import com.asseterp.asset.inventory.persistence.InventoryTransactionRepository;
import com.asseterp.asset.offboarding.api.dto.OffboardingDtos.ApproveOffboardingExceptionRequest;
import com.asseterp.asset.offboarding.api.dto.OffboardingDtos.CloseOffboardingRequest;
import com.asseterp.asset.offboarding.api.dto.OffboardingDtos.InitiateOffboardingRequest;
import com.asseterp.asset.offboarding.api.dto.OffboardingDtos.OffboardingChecklistResponse;
import com.asseterp.asset.offboarding.api.dto.OffboardingDtos.OffboardingItemResponse;
import com.asseterp.asset.offboarding.api.dto.OffboardingDtos.ResolveOffboardingItemRequest;
import com.asseterp.asset.offboarding.domain.OffboardingChecklist;
import com.asseterp.asset.offboarding.domain.OffboardingChecklistItem;
import com.asseterp.asset.offboarding.domain.OffboardingChecklistStatus;
import com.asseterp.asset.offboarding.domain.OffboardingDeactivationTask;
import com.asseterp.asset.offboarding.domain.OffboardingItemStatus;
import com.asseterp.asset.offboarding.domain.OffboardingResourceType;
import com.asseterp.asset.offboarding.persistence.OffboardingChecklistItemRepository;
import com.asseterp.asset.offboarding.persistence.OffboardingChecklistRepository;
import org.springframework.beans.factory.annotation.Autowired;
import com.asseterp.asset.software.api.dto.DeallocateLicenseRequest;
import com.asseterp.asset.software.application.LicenseAllocationService;
import com.asseterp.asset.software.domain.LicenseAllocation;
import com.asseterp.asset.software.domain.LicenseAllocationStatus;
import com.asseterp.asset.software.persistence.LicenseAllocationRepository;
import com.asseterp.common.error.BusinessRuleException;
import com.asseterp.common.error.ForbiddenOperationException;
import com.asseterp.common.error.ResourceConflictException;
import com.asseterp.common.error.ResourceNotFoundException;
import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.security.CommonRoles;
import com.asseterp.common.security.SecuritySubjectUtils;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class OffboardingService {

    private final OffboardingChecklistRepository checklistRepository;
    private final OffboardingChecklistItemRepository itemRepository;
    private final AssetAssignmentRepository assignmentRepository;
    private final AssetRepository assetRepository;
    private final AssetConditionHistoryRepository conditionHistoryRepository;
    private final LicenseAllocationRepository allocationRepository;
    private final LicenseAllocationService allocationService;
    private final InventoryTransactionRepository inventoryTxRepository;
    private final InventoryService inventoryService;
    private final EmployeeRepository employeeRepository;
    private final OperationalActivityService activityService;
    private OffboardingDeactivationTaskService deactivationTaskService;
    private AuditPublisher auditPublisher;

    @Autowired(required = false)
    public void setDeactivationTaskService(OffboardingDeactivationTaskService deactivationTaskService) {
        this.deactivationTaskService = deactivationTaskService;
    }

    @Autowired(required = false)
    public void setAuditPublisher(AuditPublisher auditPublisher) {
        this.auditPublisher = auditPublisher;
    }

    public OffboardingService(
            OffboardingChecklistRepository checklistRepository,
            OffboardingChecklistItemRepository itemRepository,
            AssetAssignmentRepository assignmentRepository,
            AssetRepository assetRepository,
            AssetConditionHistoryRepository conditionHistoryRepository,
            LicenseAllocationRepository allocationRepository,
            LicenseAllocationService allocationService,
            InventoryTransactionRepository inventoryTxRepository,
            InventoryService inventoryService,
            EmployeeRepository employeeRepository,
            OperationalActivityService activityService) {
        this.checklistRepository = checklistRepository;
        this.itemRepository = itemRepository;
        this.assignmentRepository = assignmentRepository;
        this.assetRepository = assetRepository;
        this.conditionHistoryRepository = conditionHistoryRepository;
        this.allocationRepository = allocationRepository;
        this.allocationService = allocationService;
        this.inventoryTxRepository = inventoryTxRepository;
        this.inventoryService = inventoryService;
        this.employeeRepository = employeeRepository;
        this.activityService = activityService;
    }

    @Transactional
    public OffboardingChecklistResponse initiate(InitiateOffboardingRequest request, Authentication auth) {
        String subjectId = request.employeeSubjectId().trim();
        if (checklistRepository.existsByEmployeeSubjectIdAndStatusIn(
                subjectId, List.of(OffboardingChecklistStatus.OPEN, OffboardingChecklistStatus.IN_PROGRESS))) {
            throw new ResourceConflictException("OFFBOARDING_ALREADY_OPEN",
                    "An active offboarding checklist already exists for employee: " + subjectId);
        }

        Employee emp = employeeRepository.findWithDepartmentByKeycloakUserId(subjectId).orElse(null);
        Department department = emp != null ? emp.getDepartment() : null;
        String actor = SecuritySubjectUtils.requireSubject(auth);
        String ref = "OFF-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();

        OffboardingChecklist checklist = OffboardingChecklist.initiate(ref, subjectId, department, actor, request.notes());

        // 1. Active & pending hardware assignments
        for (AssignmentStatus status : List.of(AssignmentStatus.ACTIVE, AssignmentStatus.PENDING_CONFIRMATION)) {
            List<AssetAssignment> assignments = assignmentRepository
                    .findByCustodianSubjectIdAndStatusOrderByAssignedAtDesc(subjectId, status);
            for (AssetAssignment aa : assignments) {
                checklist.addItem(OffboardingChecklistItem.create(
                        checklist, OffboardingResourceType.HARDWARE_ASSET,
                        aa.getAsset().getId(), aa.getId(), null, null,
                        aa.getAsset().getAssetTag(), aa.getAsset().getName(), 1));
            }
        }

        // 2. Active employee license allocations
        if (emp != null) {
            List<LicenseAllocation> allocations = allocationRepository.findByStatus(LicenseAllocationStatus.ACTIVE).stream()
                    .filter(la -> la.getEmployee() != null && la.getEmployee().getId().equals(emp.getId()))
                    .toList();
            for (LicenseAllocation la : allocations) {
                checklist.addItem(OffboardingChecklistItem.create(
                        checklist, OffboardingResourceType.SOFTWARE_LICENSE,
                        null, null, la.getId(), null,
                        la.getSoftwareLicense().getLicenseCode(),
                        la.getSoftwareLicense().getSoftwareProduct().getName() + " — " + la.getSoftwareLicense().getLicenseName(),
                        1));
            }
        }

        // 3. Net issued accessories held by custodian
        Map<Long, Integer> netByItemId = new LinkedHashMap<>();
        Map<Long, String> skuByItemId = new LinkedHashMap<>();
        Map<Long, String> nameByItemId = new LinkedHashMap<>();
        for (InventoryTransaction tx : inventoryTxRepository.findByCustodianSubjectIdOrderByOccurredAtDescIdDesc(subjectId)) {
            Long itemId = tx.getInventoryItem().getId();
            skuByItemId.putIfAbsent(itemId, tx.getInventoryItem().getSku());
            nameByItemId.putIfAbsent(itemId, tx.getInventoryItem().getName());
            int delta = switch (tx.getTransactionType()) {
                case ISSUE -> Math.abs(tx.getQuantityDelta());
                case RETURN -> -Math.abs(tx.getQuantityDelta());
                default -> 0;
            };
            netByItemId.merge(itemId, delta, Integer::sum);
        }
        for (Map.Entry<Long, Integer> entry : netByItemId.entrySet()) {
            if (entry.getValue() > 0) {
                Long itemId = entry.getKey();
                checklist.addItem(OffboardingChecklistItem.create(
                        checklist, OffboardingResourceType.ACCESSORY,
                        null, null, null, itemId,
                        skuByItemId.get(itemId), nameByItemId.get(itemId), entry.getValue()));
            }
        }

        OffboardingChecklist saved = checklistRepository.saveAndFlush(checklist);
        activityService.record("INITIATE_OFFBOARDING", ActivityScope.ASSET, "OFFBOARDING_CHECKLIST",
                saved.getId(), saved.getChecklistReference(), subjectId,
                "Initiated offboarding return checklist " + saved.getChecklistReference()
                        + " with " + saved.getItems().size() + " item(s)");
        if (auditPublisher != null) {
            auditPublisher.publishChange("OFFBOARDING_CHECKLIST", saved.getId(), saved.getChecklistReference(),
                    "OFFBOARDING_INITIATED", emp != null ? emp.getEmployeeCode() : null,
                    AuditResult.SUCCESS, request.notes(),
                    Map.of(),
                    Map.of("status", saved.getStatus().name(), "itemCount", saved.getItems().size()),
                    Map.of("custodianSubjectId", subjectId, "offboardingReference", saved.getChecklistReference()));
        }
        return toResponse(saved);
    }

    @Transactional(readOnly = true)
    public PageResponse<OffboardingChecklistResponse> list(
            String employeeSubjectId, OffboardingChecklistStatus status, Authentication auth, Pageable pageable) {
        if (isCustodianOnly(auth)) {
            String caller = SecuritySubjectUtils.requireSubject(auth);
            return PageResponse.from(
                    checklistRepository.findByEmployeeSubjectIdOrderByInitiatedAtDesc(caller, pageable)
                            .map(this::toResponse));
        }
        if (employeeSubjectId != null && !employeeSubjectId.isBlank()) {
            return PageResponse.from(
                    checklistRepository.findByEmployeeSubjectIdOrderByInitiatedAtDesc(employeeSubjectId.trim(), pageable)
                            .map(this::toResponse));
        }
        if (status != null) {
            return PageResponse.from(checklistRepository.findByStatusOrderByInitiatedAtDesc(status, pageable).map(this::toResponse));
        }
        return PageResponse.from(checklistRepository.findAllByOrderByInitiatedAtDesc(pageable).map(this::toResponse));
    }

    @Transactional(readOnly = true)
    public OffboardingChecklistResponse get(Long id, Authentication auth) {
        OffboardingChecklist checklist = requireChecklist(id);
        if (isCustodianOnly(auth) && !SecuritySubjectUtils.requireSubject(auth).equals(checklist.getEmployeeSubjectId())) {
            throw new ForbiddenOperationException("You can only view your own offboarding return checklist.");
        }
        return toResponse(checklist);
    }

    @Transactional
    public OffboardingChecklistResponse resolveItem(
            Long checklistId, Long itemId, ResolveOffboardingItemRequest request, Authentication auth) {
        OffboardingChecklist checklist = requireChecklist(checklistId);
        if (checklist.getStatus() == OffboardingChecklistStatus.CLOSED) {
            throw new ResourceConflictException("OFFBOARDING_CLOSED", "Cannot modify a closed offboarding checklist.");
        }
        OffboardingChecklistItem item = itemRepository.findByIdAndChecklistId(itemId, checklistId)
                .orElseThrow(() -> new ResourceNotFoundException("Checklist item not found: " + itemId));

        if (item.isTerminalResolved()) {
            throw new ResourceConflictException("OFFBOARDING_ITEM_ALREADY_RESOLVED",
                    "This checklist item has already been finalized (" + item.getStatus() + ").");
        }

        OffboardingItemStatus target = request.actionStatus();
        if (target == OffboardingItemStatus.EXCEPTION_APPROVED) {
            throw new ForbiddenOperationException("Exception approval must go through the authorized manager approval action.");
        }
        if (target == OffboardingItemStatus.PENDING) {
            throw new BusinessRuleException("INVALID_OFFBOARDING_STATUS", HttpStatus.BAD_REQUEST,
                    "Specify a concrete resolution status instead of PENDING.");
        }

        String actor = SecuritySubjectUtils.requireSubject(auth);
        if (target == OffboardingItemStatus.MISSING
                || target == OffboardingItemStatus.DAMAGED
                || target == OffboardingItemStatus.DISPUTED) {
            if (request.exceptionReason() == null || request.exceptionReason().isBlank()) {
                throw new BusinessRuleException("EXCEPTION_REASON_REQUIRED", HttpStatus.BAD_REQUEST,
                        "An exception reason is required when marking an item " + target + ".");
            }
            item.resolve(target, 0, request.condition(), request.exceptionReason(),
                    request.evidenceReference(), request.notes(), actor);
        } else if (item.getResourceType() == OffboardingResourceType.HARDWARE_ASSET) {
            if (target != OffboardingItemStatus.RETURNED) {
                throw new BusinessRuleException("INVALID_ACTION_FOR_HARDWARE", HttpStatus.BAD_REQUEST,
                        "Hardware items must be marked RETURNED or flagged MISSING/DAMAGED/DISPUTED.");
            }
            AssetAssignment assignment = assignmentRepository.findWithDetailsById(item.getAssignmentId())
                    .orElseThrow(() -> new ResourceNotFoundException("Assignment not found: " + item.getAssignmentId()));
            if (assignment.getStatus() != AssignmentStatus.ENDED) {
                assignment.end("Returned via offboarding checklist " + checklist.getChecklistReference());
                assignmentRepository.saveAndFlush(assignment);
            }
            Asset asset = assetRepository.findByIdForUpdate(assignment.getAsset().getId())
                    .orElseThrow(() -> new ResourceNotFoundException("Asset not found"));
            if (asset.getStatus() == AssetStatus.ASSIGNED) {
                asset.transitionStatus(AssetStatus.AVAILABLE);
            }
            AssetCondition effectiveCondition = request.condition() != null ? request.condition() : asset.getCurrentCondition();
            if (effectiveCondition != asset.getCurrentCondition()) {
                AssetCondition prev = asset.getCurrentCondition();
                asset.changeCondition(effectiveCondition);
                conditionHistoryRepository.save(AssetConditionHistory.record(
                        asset, prev, effectiveCondition,
                        "Inspected on offboarding check-in (" + checklist.getChecklistReference() + ")",
                        actor, ConditionChangeSource.MANUAL));
            }
            assetRepository.saveAndFlush(asset);
            item.resolve(OffboardingItemStatus.RETURNED, 1, effectiveCondition,
                    null, request.evidenceReference(), request.notes(), actor);
        } else if (item.getResourceType() == OffboardingResourceType.SOFTWARE_LICENSE) {
            if (target != OffboardingItemStatus.RELEASED) {
                throw new BusinessRuleException("INVALID_ACTION_FOR_LICENSE", HttpStatus.BAD_REQUEST,
                        "Software license allocations must be marked RELEASED or flagged MISSING/DISPUTED.");
            }
            LicenseAllocation allocation = allocationRepository.findWithDetailsById(item.getLicenseAllocationId())
                    .orElseThrow(() -> new ResourceNotFoundException("License allocation not found"));
            if (allocation.getStatus() == LicenseAllocationStatus.ACTIVE) {
                allocationService.deallocate(
                        allocation.getId(),
                        new DeallocateLicenseRequest("Released via offboarding " + checklist.getChecklistReference()),
                        actor);
            }
            item.resolve(OffboardingItemStatus.RELEASED, 1, null,
                    null, request.evidenceReference(), request.notes(), actor);
        } else {
            if (target != OffboardingItemStatus.RETURNED) {
                throw new BusinessRuleException("INVALID_ACTION_FOR_ACCESSORY", HttpStatus.BAD_REQUEST,
                        "Accessory items must be marked RETURNED or flagged MISSING/DAMAGED/DISPUTED.");
            }
            int qty = request.returnedQuantity() != null ? request.returnedQuantity() : item.getExpectedQuantity();
            if (qty <= 0 || qty > item.getExpectedQuantity()) {
                throw new BusinessRuleException("INVALID_RETURN_QUANTITY", HttpStatus.BAD_REQUEST,
                        "Returned quantity must be between 1 and " + item.getExpectedQuantity() + ".");
            }
            inventoryService.applyLockedTransaction(
                    item.getInventoryItemId(), InventoryTransactionType.RETURN, qty,
                    "OFFBOARDING_CHECKLIST", checklist.getChecklistReference(),
                    checklist.getEmployeeSubjectId(),
                    "Returned via offboarding " + checklist.getChecklistReference(), actor);
            item.resolve(OffboardingItemStatus.RETURNED, qty, request.condition(),
                    null, request.evidenceReference(), request.notes(), actor);
        }

        checklist.markInProgress();
        checklistRepository.saveAndFlush(checklist);
        activityService.record("OFFBOARDING_ITEM_" + item.getStatus().name(), ActivityScope.ASSET,
                "OFFBOARDING_CHECKLIST", checklist.getId(), checklist.getChecklistReference(),
                checklist.getEmployeeSubjectId(),
                item.getResourceIdentifier() + " marked " + item.getStatus() + " in " + checklist.getChecklistReference());
        if (auditPublisher != null) {
            auditPublisher.publishChange("OFFBOARDING_CHECKLIST", checklist.getId(), checklist.getChecklistReference(),
                    "OFFBOARDING_ITEM_" + item.getStatus().name(), null,
                    AuditResult.SUCCESS,
                    request.exceptionReason() != null ? request.exceptionReason() : request.notes(),
                    Map.of("resourceIdentifier", item.getResourceIdentifier(), "status", "PENDING"),
                    Map.of("resourceIdentifier", item.getResourceIdentifier(), "status", item.getStatus().name()),
                    Map.of("custodianSubjectId", checklist.getEmployeeSubjectId(), "resourceType", item.getResourceType().name()));
        }
        return toResponse(requireChecklist(checklistId));
    }

    @Transactional
    public OffboardingChecklistResponse approveException(
            Long checklistId, Long itemId, ApproveOffboardingExceptionRequest request, Authentication auth) {
        OffboardingChecklist checklist = requireChecklist(checklistId);
        if (checklist.getStatus() == OffboardingChecklistStatus.CLOSED) {
            throw new ResourceConflictException("OFFBOARDING_CLOSED", "Checklist is already closed.");
        }
        OffboardingChecklistItem item = itemRepository.findByIdAndChecklistId(itemId, checklistId)
                .orElseThrow(() -> new ResourceNotFoundException("Checklist item not found: " + itemId));
        if (item.getStatus() != OffboardingItemStatus.MISSING
                && item.getStatus() != OffboardingItemStatus.DAMAGED
                && item.getStatus() != OffboardingItemStatus.DISPUTED) {
            throw new ResourceConflictException("ITEM_NOT_EXCEPTION",
                    "Only MISSING, DAMAGED, or DISPUTED items can receive exception approval.");
        }
        String actor = SecuritySubjectUtils.requireSubject(auth);
        if (actor.equals(item.getHandledBySubjectId()) || actor.equals(checklist.getEmployeeSubjectId())) {
            throw new ForbiddenOperationException("Self-approval of offboarding exceptions is not permitted.");
        }
        item.resolve(OffboardingItemStatus.EXCEPTION_APPROVED, item.getReturnedQuantity(),
                item.getRecordedCondition(), item.getExceptionReason(),
                item.getEvidenceReference(), request.remarks(), actor);
        checklistRepository.saveAndFlush(checklist);
        activityService.record("APPROVE_OFFBOARDING_EXCEPTION", ActivityScope.APPROVAL,
                "OFFBOARDING_CHECKLIST", checklist.getId(), checklist.getChecklistReference(),
                checklist.getEmployeeSubjectId(),
                "Authorized manager approved exception for " + item.getResourceIdentifier());
        if (auditPublisher != null) {
            auditPublisher.publishChange("OFFBOARDING_CHECKLIST", checklist.getId(), checklist.getChecklistReference(),
                    "OFFBOARDING_EXCEPTION_APPROVED", null, AuditResult.SUCCESS, request.remarks(),
                    Map.of("resourceIdentifier", item.getResourceIdentifier(), "status", "EXCEPTION_PENDING"),
                    Map.of("resourceIdentifier", item.getResourceIdentifier(), "status", "EXCEPTION_APPROVED"),
                    Map.of("custodianSubjectId", checklist.getEmployeeSubjectId()));
        }
        return toResponse(requireChecklist(checklistId));
    }

    @Transactional
    public OffboardingChecklistResponse close(Long checklistId, CloseOffboardingRequest request, Authentication auth) {
        OffboardingChecklist checklist = requireChecklist(checklistId);
        if (checklist.getStatus() == OffboardingChecklistStatus.CLOSED) {
            throw new ResourceConflictException("OFFBOARDING_ALREADY_CLOSED", "Checklist is already closed.");
        }
        long unresolved = checklist.getItems().stream().filter(i -> !i.isTerminalResolved()).count();
        if (unresolved > 0) {
            throw new ResourceConflictException("OFFBOARDING_ITEMS_OUTSTANDING",
                    unresolved + " item(s) still require return, license release, or approved exception before closing.");
        }
        String actor = SecuritySubjectUtils.requireSubject(auth);
        checklist.close(actor, request != null ? request.notes() : null);
        checklistRepository.saveAndFlush(checklist);
        if (deactivationTaskService != null) {
            deactivationTaskService.createForClosedChecklist(checklist, actor);
        }
        activityService.record("CLOSE_OFFBOARDING", ActivityScope.ASSET, "OFFBOARDING_CHECKLIST",
                checklist.getId(), checklist.getChecklistReference(), checklist.getEmployeeSubjectId(),
                "Closed offboarding checklist " + checklist.getChecklistReference());
        if (auditPublisher != null) {
            auditPublisher.publishChange("OFFBOARDING_CHECKLIST", checklist.getId(), checklist.getChecklistReference(),
                    "OFFBOARDING_CHECKLIST_CLOSED", null, AuditResult.SUCCESS,
                    request != null ? request.notes() : null,
                    Map.of("status", "IN_PROGRESS"),
                    Map.of("status", "CLOSED"),
                    Map.of("custodianSubjectId", checklist.getEmployeeSubjectId(),
                            "offboardingReference", checklist.getChecklistReference()));
        }
        return toResponse(checklist);
    }

    private OffboardingChecklist requireChecklist(Long id) {
        return checklistRepository.findWithItemsById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Offboarding checklist not found: " + id));
    }

    private boolean isCustodianOnly(Authentication auth) {
        List<String> roles = SecuritySubjectUtils.extractRoleNames(auth);
        return roles.contains(CommonRoles.DEPARTMENT_CUSTODIAN)
                && !roles.contains(CommonRoles.SYSTEM_ADMIN)
                && !roles.contains(CommonRoles.ASSET_OFFICER)
                && !roles.contains(CommonRoles.AUTHORIZED_MANAGER)
                && !roles.contains(CommonRoles.AUDITOR);
    }

    private OffboardingChecklistResponse toResponse(OffboardingChecklist c) {
        List<OffboardingItemResponse> itemDtos = c.getItems().stream()
                .map(i -> new OffboardingItemResponse(
                        i.getId(), i.getResourceType(), i.getAssetId(), i.getAssignmentId(),
                        i.getLicenseAllocationId(), i.getInventoryItemId(), i.getResourceIdentifier(),
                        i.getResourceName(), i.getExpectedQuantity(), i.getReturnedQuantity(),
                        i.getStatus(), i.getRecordedCondition(), i.getExceptionReason(),
                        i.getEvidenceReference(), i.getHandledBySubjectId(), i.getHandledAt(), i.getNotes()))
                .toList();
        int total = itemDtos.size();
        int resolved = (int) c.getItems().stream().filter(OffboardingChecklistItem::isTerminalResolved).count();
        OffboardingDeactivationTask task = deactivationTaskService != null && c.getId() != null
                ? deactivationTaskService.findByChecklistId(c.getId()).orElse(null)
                : null;
        return new OffboardingChecklistResponse(
                c.getId(), c.getChecklistReference(), c.getEmployeeSubjectId(),
                c.getDepartment() != null ? c.getDepartment().getId() : null,
                c.getDepartment() != null ? c.getDepartment().getCode() : null,
                c.getInitiatedBySubjectId(), c.getStatus(), c.getInitiatedAt(),
                c.getClosedAt(), c.getClosedBySubjectId(), c.getNotes(),
                total, resolved, total - resolved, itemDtos,
                task != null ? task.getId() : null,
                task != null ? task.getTaskReference() : null,
                task != null ? task.getStatus().name() : null,
                task != null ? task.getCompletedBySubjectId() : null,
                task != null ? task.getCompletedAt() : null);
    }
}
