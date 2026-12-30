package com.asseterp.asset.kit.application;

import com.asseterp.asset.activity.application.OperationalActivityService;
import com.asseterp.asset.activity.domain.ActivityScope;
import com.asseterp.asset.audit.AuditPublisher;
import com.asseterp.common.audit.AuditResult;
import com.asseterp.asset.asset.domain.Asset;
import com.asseterp.asset.asset.domain.AssetStatus;
import com.asseterp.asset.asset.persistence.AssetRepository;
import com.asseterp.asset.assignment.api.dto.AssetAssignmentResponse;
import com.asseterp.asset.assignment.api.dto.CreateAssignmentRequest;
import com.asseterp.asset.assignment.application.AssetAssignmentService;
import com.asseterp.asset.assignment.application.AssignmentPolicyService;
import com.asseterp.asset.assignment.domain.AssignmentLimitException;
import com.asseterp.asset.assignment.persistence.AssetAssignmentRepository;
import com.asseterp.asset.category.domain.AssetCategory;
import com.asseterp.asset.config.IdentifierConfig;
import com.asseterp.asset.department.application.DepartmentService;
import com.asseterp.asset.department.domain.Department;
import com.asseterp.asset.inventory.application.InventoryService;
import com.asseterp.asset.inventory.domain.InventoryItem;
import com.asseterp.asset.inventory.domain.InventoryTransactionType;
import com.asseterp.asset.inventory.persistence.InventoryItemRepository;
import com.asseterp.asset.kit.api.dto.OnboardingKitDtos.CandidateAssetSummary;
import com.asseterp.asset.kit.api.dto.OnboardingKitDtos.CreateOnboardingKitRequest;
import com.asseterp.asset.kit.api.dto.OnboardingKitDtos.IssueKitAssetSelection;
import com.asseterp.asset.kit.api.dto.OnboardingKitDtos.IssueOnboardingKitRequest;
import com.asseterp.asset.kit.api.dto.OnboardingKitDtos.KitAvailabilityResponse;
import com.asseterp.asset.kit.api.dto.OnboardingKitDtos.KitIssueLineResponse;
import com.asseterp.asset.kit.api.dto.OnboardingKitDtos.KitItemAvailability;
import com.asseterp.asset.kit.api.dto.OnboardingKitDtos.KitItemInput;
import com.asseterp.asset.kit.api.dto.OnboardingKitDtos.KitItemResponse;
import com.asseterp.asset.kit.api.dto.OnboardingKitDtos.OnboardingKitIssueResponse;
import com.asseterp.asset.kit.api.dto.OnboardingKitDtos.OnboardingKitResponse;
import com.asseterp.asset.kit.api.dto.OnboardingKitDtos.UpdateOnboardingKitRequest;
import com.asseterp.asset.kit.domain.KitIssueStatus;
import com.asseterp.asset.kit.domain.KitItemType;
import com.asseterp.asset.kit.domain.OnboardingKit;
import com.asseterp.asset.kit.domain.OnboardingKitIssue;
import com.asseterp.asset.kit.domain.OnboardingKitIssueLine;
import com.asseterp.asset.kit.domain.OnboardingKitItem;
import com.asseterp.asset.kit.persistence.OnboardingKitIssueRepository;
import com.asseterp.asset.kit.persistence.OnboardingKitRepository;
import com.asseterp.asset.model.domain.HardwareModel;
import com.asseterp.asset.model.persistence.HardwareModelRepository;
import com.asseterp.common.error.BusinessRuleException;
import com.asseterp.common.error.ResourceConflictException;
import com.asseterp.common.error.ResourceNotFoundException;
import com.asseterp.common.identifier.BusinessIdentifierGenerator;
import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.security.CommonRoles;
import com.asseterp.common.security.SecuritySubjectUtils;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class OnboardingKitService {

    private final OnboardingKitRepository kitRepository;
    private final OnboardingKitIssueRepository issueRepository;
    private final HardwareModelRepository hardwareModelRepository;
    private final InventoryItemRepository inventoryItemRepository;
    private final AssetRepository assetRepository;
    private final AssetAssignmentService assignmentService;
    private final InventoryService inventoryService;
    private final DepartmentService departmentService;
    private final OperationalActivityService activityService;
    private final BusinessIdentifierGenerator identifierGenerator;
    private AssignmentPolicyService assignmentPolicyService;
    private AssetAssignmentRepository assignmentRepository;
    private AuditPublisher auditPublisher;

    @Autowired(required = false)
    public void setAssignmentPolicyService(AssignmentPolicyService assignmentPolicyService) {
        this.assignmentPolicyService = assignmentPolicyService;
    }

    @Autowired(required = false)
    public void setAssignmentRepository(AssetAssignmentRepository assignmentRepository) {
        this.assignmentRepository = assignmentRepository;
    }

    @Autowired(required = false)
    public void setAuditPublisher(AuditPublisher auditPublisher) {
        this.auditPublisher = auditPublisher;
    }

    public OnboardingKitService(
            OnboardingKitRepository kitRepository,
            OnboardingKitIssueRepository issueRepository,
            HardwareModelRepository hardwareModelRepository,
            InventoryItemRepository inventoryItemRepository,
            AssetRepository assetRepository,
            AssetAssignmentService assignmentService,
            InventoryService inventoryService,
            DepartmentService departmentService,
            OperationalActivityService activityService,
            BusinessIdentifierGenerator identifierGenerator) {
        this.kitRepository = kitRepository;
        this.issueRepository = issueRepository;
        this.hardwareModelRepository = hardwareModelRepository;
        this.inventoryItemRepository = inventoryItemRepository;
        this.assetRepository = assetRepository;
        this.assignmentService = assignmentService;
        this.inventoryService = inventoryService;
        this.departmentService = departmentService;
        this.activityService = activityService;
        this.identifierGenerator = identifierGenerator;
    }

    @Transactional(readOnly = true)
    public PageResponse<OnboardingKitResponse> listKits(Pageable pageable) {
        return PageResponse.from(kitRepository.findAll(pageable).map(this::toResponse));
    }

    @Transactional(readOnly = true)
    public OnboardingKitResponse getKit(Long id) {
        return toResponse(requireKit(id));
    }

    @Transactional
    public OnboardingKitResponse createKit(CreateOnboardingKitRequest request) {
        String code = request.code().trim().toUpperCase(Locale.ROOT);
        if (kitRepository.existsByCodeIgnoreCase(code)) {
            throw new ResourceConflictException("KIT_CODE_EXISTS", "Onboarding kit code already exists: " + code);
        }
        OnboardingKit kit = OnboardingKit.create(code, request.name(), request.description());
        kit.replaceItems(buildKitItems(kit, request.items()));
        OnboardingKit saved = kitRepository.saveAndFlush(kit);
        activityService.record("CREATE_ONBOARDING_KIT", ActivityScope.ASSET, "ONBOARDING_KIT",
                saved.getId(), saved.getCode(), null, "Created onboarding kit template " + saved.getName());
        return toResponse(saved);
    }

    @Transactional
    public OnboardingKitResponse updateKit(Long id, UpdateOnboardingKitRequest request) {
        OnboardingKit kit = requireKit(id);
        kit.update(request.name(), request.description());
        if (request.active() != null) {
            kit.setActive(request.active());
        }
        if (request.items() != null && !request.items().isEmpty()) {
            kit.replaceItems(buildKitItems(kit, request.items()));
        }
        OnboardingKit saved = kitRepository.saveAndFlush(kit);
        activityService.record("UPDATE_ONBOARDING_KIT", ActivityScope.ASSET, "ONBOARDING_KIT",
                saved.getId(), saved.getCode(), null, "Updated onboarding kit template " + saved.getName());
        return toResponse(saved);
    }

    @Transactional(readOnly = true)
    public KitAvailabilityResponse checkAvailability(Long kitId) {
        OnboardingKit kit = requireKit(kitId);
        List<KitItemAvailability> availabilities = new ArrayList<>();
        boolean allSufficient = true;
        for (OnboardingKitItem item : kit.getItems()) {
            if (item.getItemType() == KitItemType.HARDWARE_MODEL) {
                HardwareModel model = item.getHardwareModel();
                List<Asset> candidates = assetRepository.findByHardwareModelIdAndStatus(model.getId(), AssetStatus.AVAILABLE);
                boolean sufficient = candidates.size() >= item.getQuantity();
                if (!sufficient) allSufficient = false;
                availabilities.add(new KitItemAvailability(
                        KitItemType.HARDWARE_MODEL,
                        model.getId(),
                        model.getModelName(),
                        item.getQuantity(),
                        candidates.size(),
                        sufficient,
                        candidates.stream()
                                .map(a -> new CandidateAssetSummary(a.getId(), a.getAssetTag(), a.getName(), a.getSerialNumber(), a.getLocation()))
                                .toList()));
            } else {
                InventoryItem inv = item.getInventoryItem();
                boolean sufficient = inv.getAvailableQuantity() >= item.getQuantity();
                if (!sufficient) allSufficient = false;
                availabilities.add(new KitItemAvailability(
                        KitItemType.INVENTORY_ITEM,
                        inv.getId(),
                        inv.getName(),
                        item.getQuantity(),
                        inv.getAvailableQuantity(),
                        sufficient,
                        List.of()));
            }
        }
        return new KitAvailabilityResponse(kit.getId(), kit.getName(), allSufficient, availabilities);
    }

    @Transactional
    public OnboardingKitIssueResponse issueKit(Long kitId, IssueOnboardingKitRequest request, Authentication auth) {
        if (request.idempotencyKey() != null && !request.idempotencyKey().isBlank()) {
            Optional<OnboardingKitIssue> existing = issueRepository.findByIdempotencyKey(request.idempotencyKey().trim());
            if (existing.isPresent()) {
                return toIssueResponse(existing.get());
            }
        }
        OnboardingKit kit = requireKit(kitId);
        if (!kit.isActive()) {
            throw new BusinessRuleException("KIT_INACTIVE", HttpStatus.CONFLICT, "Cannot issue an inactive onboarding kit.");
        }
        Department department = departmentService.requireDepartment(request.departmentId());
        String actor = SecuritySubjectUtils.requireSubject(auth);

        Map<Long, List<Long>> selectedByModel = new HashMap<>();
        if (request.selectedAssets() != null) {
            for (IssueKitAssetSelection sel : request.selectedAssets()) {
                selectedByModel.computeIfAbsent(sel.hardwareModelId(), k -> new ArrayList<>()).add(sel.assetId());
            }
        }

        boolean allowPartial = Boolean.TRUE.equals(request.allowPartial());
        boolean hadShortage = false;
        String issueReference = identifierGenerator.nextId(
                IdentifierConfig.PREFIX_KIT_ISSUE, IdentifierConfig.SEQ_KIT_ISSUE);
        OnboardingKitIssue draft = OnboardingKitIssue.create(
                issueReference, kit, request.employeeSubjectId(), department, request.idempotencyKey(),
                KitIssueStatus.ISSUED, actor, request.notes());

        // Resolve all planned hardware assets and aggregate category counts BEFORE mutating stock/assignments
        List<PlannedHardwareLine> plannedHardware = new ArrayList<>();
        Map<Long, Integer> kitQtyByCategory = new HashMap<>();
        Set<Long> usedAssets = new HashSet<>();
        for (OnboardingKitItem item : kit.getItems()) {
            if (item.getItemType() != KitItemType.HARDWARE_MODEL) {
                continue;
            }
            HardwareModel model = item.getHardwareModel();
            List<Long> chosen = selectedByModel.getOrDefault(model.getId(), List.of());
            List<Asset> available = assetRepository.findByHardwareModelIdAndStatus(model.getId(), AssetStatus.AVAILABLE);
            List<Long> targetAssetIds = new ArrayList<>();
            for (Long cid : chosen) {
                if (usedAssets.add(cid)) {
                    targetAssetIds.add(cid);
                }
            }
            for (Asset cand : available) {
                if (targetAssetIds.size() >= item.getQuantity()) break;
                if (!chosen.contains(cand.getId()) && usedAssets.add(cand.getId())) {
                    targetAssetIds.add(cand.getId());
                }
            }
            if (targetAssetIds.size() < item.getQuantity()) {
                if (!allowPartial) {
                    throw new ResourceConflictException("INSUFFICIENT_MODEL_STOCK",
                            "Need " + item.getQuantity() + " available unit(s) of " + model.getModelName()
                                    + ", found " + targetAssetIds.size() + ".");
                }
                hadShortage = true;
            }
            for (int i = 0; i < Math.min(item.getQuantity(), targetAssetIds.size()); i++) {
                Long assetId = targetAssetIds.get(i);
                Asset asset = assetRepository.findWithDetailsById(assetId)
                        .orElseThrow(() -> new ResourceNotFoundException("Asset not found: " + assetId));
                if (asset.getHardwareModel() == null || !asset.getHardwareModel().getId().equals(model.getId())) {
                    throw new BusinessRuleException("ASSET_MODEL_MISMATCH", HttpStatus.BAD_REQUEST,
                            "Selected asset " + asset.getAssetTag() + " does not belong to model " + model.getModelName());
                }
                if (asset.getStatus() != AssetStatus.AVAILABLE) {
                    throw new ResourceConflictException("ASSET_NOT_AVAILABLE",
                            "Selected asset " + asset.getAssetTag() + " is not AVAILABLE (current status: " + asset.getStatus() + ").");
                }
                plannedHardware.add(new PlannedHardwareLine(item, model, asset));
                if (asset.getCategory() != null) {
                    kitQtyByCategory.merge(asset.getCategory().getId(), 1, Integer::sum);
                }
            }
        }

        // Pre-validate category assignment limits across the entire kit + existing open assignments
        List<AssignmentLimitException> approvedExceptions = assignmentPolicyService != null
                ? assignmentPolicyService.validateKitBatch(
                        request.employeeSubjectId(),
                        kitQtyByCategory,
                        request.exceptionRequestIds())
                : List.of();
        Set<Long> allocatedExceptionIds = new HashSet<>();

        for (PlannedHardwareLine planned : plannedHardware) {
            Asset asset = planned.asset();
            Long exceptionId = selectExceptionForAsset(asset, request.employeeSubjectId(), approvedExceptions, allocatedExceptionIds);
            AssetAssignmentResponse assignment = assignmentService.create(
                    new CreateAssignmentRequest(asset.getId(), department.getId(), request.employeeSubjectId(), exceptionId),
                    actor);
            if (exceptionId != null) {
                allocatedExceptionIds.add(exceptionId);
            }
            draft.addLine(OnboardingKitIssueLine.create(
                    draft, KitItemType.HARDWARE_MODEL, planned.model().getId(), null,
                    asset.getId(), asset.getAssetTag(), assignment.id(), 1, planned.item().getNotes()));
        }

        for (OnboardingKitItem item : kit.getItems()) {
            if (item.getItemType() != KitItemType.INVENTORY_ITEM) {
                continue;
            }
            InventoryItem inv = item.getInventoryItem();
            int qtyToIssue;
            if (allowPartial) {
                InventoryItem lockedInv = inventoryItemRepository.findByIdForUpdate(inv.getId())
                        .orElseThrow(() -> new ResourceNotFoundException("Inventory item not found: " + inv.getId()));
                qtyToIssue = Math.min(item.getQuantity(), lockedInv.getAvailableQuantity());
                if (qtyToIssue < item.getQuantity()) {
                    hadShortage = true;
                }
            } else {
                // Delegate authoritative stock check & deduction directly to atomic conditional UPDATE
                qtyToIssue = item.getQuantity();
            }
            if (qtyToIssue > 0) {
                inventoryService.applyLockedTransaction(
                        inv.getId(), InventoryTransactionType.ISSUE, qtyToIssue,
                        "ONBOARDING_KIT", kit.getCode(), request.employeeSubjectId(),
                        "Issued via onboarding kit " + kit.getName(), actor);
                draft.addLine(OnboardingKitIssueLine.create(
                        draft, KitItemType.INVENTORY_ITEM, null, inv.getId(),
                        null, null, null, qtyToIssue, item.getNotes()));
            }
        }

        if (draft.getLines().isEmpty()) {
            throw new ResourceConflictException("KIT_NO_ITEMS_ISSUED", "No eligible items could be issued for this kit.");
        }
        OnboardingKitIssue finalIssue = hadShortage
                ? OnboardingKitIssue.create(issueReference, kit, request.employeeSubjectId(), department, request.idempotencyKey(),
                        KitIssueStatus.PARTIAL, actor, request.notes())
                : draft;
        if (hadShortage) {
            for (OnboardingKitIssueLine l : draft.getLines()) {
                finalIssue.addLine(OnboardingKitIssueLine.create(
                        finalIssue, l.getItemType(), l.getHardwareModelId(), l.getInventoryItemId(),
                        l.getAssetId(), l.getAssetTagSnapshot(), l.getAssignmentId(), l.getQuantityIssued(), l.getNotes()));
            }
        }
        OnboardingKitIssue saved = issueRepository.saveAndFlush(finalIssue);
        activityService.record("ISSUE_ONBOARDING_KIT", ActivityScope.CUSTODIAN, "ONBOARDING_KIT_ISSUE",
                saved.getId(), saved.getIssueReference(), request.employeeSubjectId(),
                "Issued kit " + kit.getName() + " (" + saved.getIssueReference() + ", " + saved.getLines().size() + " lines) to custodian",
                saved.getStatus().name());
        if (auditPublisher != null) {
            auditPublisher.publishChange("ONBOARDING_KIT_ISSUE", saved.getId(), saved.getIssueReference(),
                    "ONBOARDING_KIT_ISSUED", null, AuditResult.SUCCESS, request.notes(),
                    Map.of(),
                    Map.of("status", saved.getStatus().name(), "lineCount", saved.getLines().size(), "kitCode", kit.getCode()),
                    Map.of("custodianSubjectId", request.employeeSubjectId(), "departmentCode", department.getCode()));
        }
        return toIssueResponse(saved);
    }

    @Transactional(readOnly = true)
    public PageResponse<OnboardingKitIssueResponse> listIssues(String employeeSubjectId, Authentication auth, Pageable pageable) {
        if (isCustodianOnly(auth)) {
            String caller = SecuritySubjectUtils.requireSubject(auth);
            return PageResponse.from(issueRepository.findByEmployeeSubjectIdOrderByIssuedAtDesc(caller, pageable).map(this::toIssueResponse));
        }
        if (employeeSubjectId != null && !employeeSubjectId.isBlank()) {
            return PageResponse.from(issueRepository.findByEmployeeSubjectIdOrderByIssuedAtDesc(employeeSubjectId.trim(), pageable).map(this::toIssueResponse));
        }
        return PageResponse.from(issueRepository.findAllByOrderByIssuedAtDesc(pageable).map(this::toIssueResponse));
    }

    private List<OnboardingKitItem> buildKitItems(OnboardingKit kit, List<KitItemInput> inputs) {
        List<OnboardingKitItem> items = new ArrayList<>();
        for (KitItemInput input : inputs) {
            if (input.itemType() == KitItemType.HARDWARE_MODEL) {
                HardwareModel model = hardwareModelRepository.findWithCategoryById(input.hardwareModelId())
                        .orElseThrow(() -> new ResourceNotFoundException("Hardware model not found: " + input.hardwareModelId()));
                if (!model.isActive()) {
                    throw new BusinessRuleException("HARDWARE_MODEL_INACTIVE", HttpStatus.CONFLICT,
                            "Cannot add inactive hardware model to kit: " + model.getModelName());
                }
                items.add(OnboardingKitItem.forHardwareModel(kit, model, input.quantity(), input.notes()));
            } else {
                InventoryItem inv = inventoryItemRepository.findWithDetailsById(input.inventoryItemId())
                        .orElseThrow(() -> new ResourceNotFoundException("Inventory item not found: " + input.inventoryItemId()));
                if (!inv.isActive()) {
                    throw new BusinessRuleException("INVENTORY_ITEM_INACTIVE", HttpStatus.CONFLICT,
                            "Cannot add inactive inventory item to kit: " + inv.getName());
                }
                items.add(OnboardingKitItem.forInventoryItem(kit, inv, input.quantity(), input.notes()));
            }
        }
        return items;
    }

    private OnboardingKit requireKit(Long id) {
        return kitRepository.findWithItemsById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Onboarding kit not found: " + id));
    }

    private boolean isCustodianOnly(Authentication auth) {
        List<String> roles = SecuritySubjectUtils.extractRoleNames(auth);
        return roles.contains(CommonRoles.DEPARTMENT_CUSTODIAN)
                && !roles.contains(CommonRoles.SYSTEM_ADMIN)
                && !roles.contains(CommonRoles.ASSET_OFFICER)
                && !roles.contains(CommonRoles.AUTHORIZED_MANAGER)
                && !roles.contains(CommonRoles.AUDITOR);
    }

    private Long selectExceptionForAsset(
            Asset asset,
            String employeeSubjectId,
            List<AssignmentLimitException> approvedExceptions,
            Set<Long> allocatedExceptionIds) {
        AssetCategory category = asset.getCategory();
        if (category == null || category.getMaxActivePerEmployee() == null || approvedExceptions.isEmpty()) {
            return null;
        }
        if (assignmentRepository != null) {
            long openCount = assignmentRepository.countByCustodianAndCategoryAndStatusIn(
                    employeeSubjectId.trim(), category.getId(), AssignmentPolicyService.OPEN_STATUSES);
            if (openCount < category.getMaxActivePerEmployee()) {
                return null;
            }
        }
        // Prefer an asset-specific approved exception first, then a category-wide one
        return approvedExceptions.stream()
                .filter(ex -> !allocatedExceptionIds.contains(ex.getId()))
                .filter(ex -> ex.getAssetCategory().getId().equals(category.getId()))
                .filter(ex -> ex.getAsset() != null && ex.getAsset().getId().equals(asset.getId()))
                .map(AssignmentLimitException::getId)
                .findFirst()
                .orElseGet(() -> approvedExceptions.stream()
                        .filter(ex -> !allocatedExceptionIds.contains(ex.getId()))
                        .filter(ex -> ex.getAssetCategory().getId().equals(category.getId()))
                        .filter(ex -> ex.getAsset() == null)
                        .map(AssignmentLimitException::getId)
                        .findFirst()
                        .orElse(null));
    }

    private record PlannedHardwareLine(OnboardingKitItem item, HardwareModel model, Asset asset) {
    }

    private OnboardingKitResponse toResponse(OnboardingKit kit) {
        List<KitItemResponse> itemDtos = kit.getItems().stream()
                .map(i -> {
                    AssetCategory cat = i.getHardwareModel() != null ? i.getHardwareModel().getCategory() : null;
                    return new KitItemResponse(
                            i.getId(),
                            i.getItemType(),
                            i.getHardwareModel() != null ? i.getHardwareModel().getId() : null,
                            i.getHardwareModel() != null ? i.getHardwareModel().getModelName() : null,
                            i.getInventoryItem() != null ? i.getInventoryItem().getId() : null,
                            i.getInventoryItem() != null ? i.getInventoryItem().getName() : null,
                            i.getQuantity(),
                            i.getNotes(),
                            cat != null ? cat.getId() : null,
                            cat != null ? cat.getName() : null,
                            cat != null ? cat.getMaxActivePerEmployee() : null);
                })
                .toList();
        return new OnboardingKitResponse(
                kit.getId(), kit.getCode(), kit.getName(), kit.getDescription(),
                kit.isActive(), itemDtos, kit.getCreatedAt(), kit.getUpdatedAt());
    }

    private OnboardingKitIssueResponse toIssueResponse(OnboardingKitIssue issue) {
        List<KitIssueLineResponse> lineDtos = issue.getLines().stream()
                .map(l -> new KitIssueLineResponse(
                        l.getId(), l.getItemType(), l.getHardwareModelId(), l.getInventoryItemId(),
                        l.getAssetId(), l.getAssetTagSnapshot(), l.getAssignmentId(),
                        l.getQuantityIssued(), l.getNotes()))
                .toList();
        return new OnboardingKitIssueResponse(
                issue.getId(), issue.getIssueReference(), issue.getKit().getId(), issue.getKitNameSnapshot(),
                issue.getEmployeeSubjectId(), issue.getDepartment().getId(), issue.getDepartment().getCode(),
                issue.getStatus(), issue.getIssuedBySubjectId(), issue.getIssuedAt(),
                issue.getNotes(), lineDtos);
    }
}
