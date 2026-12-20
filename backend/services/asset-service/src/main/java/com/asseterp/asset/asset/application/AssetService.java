package com.asseterp.asset.asset.application;

import com.asseterp.asset.asset.api.dto.AssetResponse;
import com.asseterp.asset.asset.api.dto.RegisterAssetRequest;
import com.asseterp.asset.asset.api.dto.UpdateAssetMetadataRequest;
import com.asseterp.asset.asset.domain.Asset;
import com.asseterp.asset.asset.domain.AssetCondition;
import com.asseterp.asset.asset.domain.AssetStatus;
import com.asseterp.asset.asset.persistence.AssetRepository;
import com.asseterp.asset.assignment.domain.AssetAssignment;
import com.asseterp.asset.assignment.domain.AssignmentStatus;
import com.asseterp.asset.assignment.persistence.AssetAssignmentRepository;
import com.asseterp.asset.audit.AuditPublisher;
import com.asseterp.asset.category.application.AssetCategoryService;
import com.asseterp.asset.category.domain.AssetCategory;
import com.asseterp.asset.category.domain.CategoryType;
import com.asseterp.asset.condition.domain.AssetConditionHistory;
import com.asseterp.asset.condition.domain.ConditionChangeSource;
import com.asseterp.asset.condition.persistence.AssetConditionHistoryRepository;
import com.asseterp.asset.receiving.application.ReceivingService;
import com.asseterp.asset.receiving.domain.QualificationStatus;
import com.asseterp.asset.receiving.domain.ReceivedItem;
import com.asseterp.asset.receiving.persistence.ReceivedItemRepository;
import com.asseterp.common.error.BusinessRuleException;
import com.asseterp.common.error.ForbiddenOperationException;
import com.asseterp.common.error.ResourceConflictException;
import com.asseterp.common.error.ResourceNotFoundException;
import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.pagination.PageableValidator;
import com.asseterp.common.security.CommonRoles;
import com.asseterp.common.security.DefaultRolePermissions;
import com.asseterp.common.security.SecuritySubjectUtils;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AssetService {

    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of(
            "id", "assetTag", "name", "status", "currentCondition", "acquisitionDate", "createdAt");
    private static final Sort DEFAULT_SORT = Sort.by(Sort.Direction.DESC, "createdAt").and(Sort.by(Sort.Direction.DESC, "id"));
    private static final List<AssignmentStatus> CURRENT_ASSIGNMENT_STATUSES =
            List.of(AssignmentStatus.PENDING_CONFIRMATION, AssignmentStatus.ACTIVE);

    private final AssetRepository assetRepository;
    private final ReceivedItemRepository receivedItemRepository;
    private final ReceivingService receivingService;
    private final AssetCategoryService categoryService;
    private final AssetAssignmentRepository assignmentRepository;
    private final AssetConditionHistoryRepository conditionHistoryRepository;
    private final AuditPublisher auditPublisher;

    public AssetService(
            AssetRepository assetRepository,
            ReceivedItemRepository receivedItemRepository,
            ReceivingService receivingService,
            AssetCategoryService categoryService,
            AssetAssignmentRepository assignmentRepository,
            AssetConditionHistoryRepository conditionHistoryRepository,
            AuditPublisher auditPublisher) {
        this.assetRepository = assetRepository;
        this.receivedItemRepository = receivedItemRepository;
        this.receivingService = receivingService;
        this.categoryService = categoryService;
        this.assignmentRepository = assignmentRepository;
        this.conditionHistoryRepository = conditionHistoryRepository;
        this.auditPublisher = auditPublisher;
    }

    @Transactional
    public AssetResponse register(RegisterAssetRequest request, String actorSubjectId) {
        ReceivedItem receivedItem = receivingService.requireReceivedItem(request.receivedItemId());
        if (receivedItem.getQualificationStatus() != QualificationStatus.FIXED_ASSET) {
            throw new ResourceConflictException(
                    "ITEM_NOT_QUALIFIED",
                    "Only items qualified as FIXED_ASSET can be registered.");
        }
        if (receivedItem.getQualifiedAssetId() != null) {
            throw new ResourceConflictException(
                    "ITEM_ALREADY_REGISTERED",
                    "Received item has already been registered as an asset.");
        }

        AssetCategory category = categoryService.requireCategory(request.categoryId());
        if (!category.isActive()) {
            throw new BusinessRuleException(
                    "CATEGORY_INACTIVE",
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "Asset category '" + category.getCode() + "' is inactive.");
        }
        if (category.getCategoryType() == CategoryType.SOFTWARE) {
            throw new BusinessRuleException(
                    "HARDWARE_CATEGORY_REQUIRED",
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "Hardware assets must be registered under a HARDWARE category, not SOFTWARE.");
        }

        String normalizedTag = Asset.normalizeTag(request.assetTag());
        if (assetRepository.existsByAssetTagIgnoreCase(normalizedTag)) {
            throw new ResourceConflictException(
                    "ASSET_TAG_EXISTS",
                    "Asset tag '" + normalizedTag + "' is already registered.");
        }

        String resolvedSerial = request.serialNumber() != null && !request.serialNumber().isBlank()
                ? request.serialNumber().trim()
                : receivedItem.getSerialNumber();
        if (resolvedSerial != null && !resolvedSerial.isBlank()
                && assetRepository.existsBySerialNumberIgnoreCase(resolvedSerial.trim())) {
            throw new ResourceConflictException(
                    "SERIAL_NUMBER_EXISTS",
                    "Hardware asset with serial number '" + resolvedSerial.trim() + "' is already registered.");
        }
        String resolvedModel = request.model() != null && !request.model().isBlank()
                ? request.model().trim()
                : receivedItem.getModel();
        String resolvedManufacturer = request.manufacturer() != null && !request.manufacturer().isBlank()
                ? request.manufacturer().trim()
                : receivedItem.getManufacturer();
        AssetCondition resolvedCondition = request.initialCondition() != null
                ? request.initialCondition()
                : receivedItem.getItemCondition();

        try {
            Asset asset = Asset.register(
                    normalizedTag,
                    request.name(),
                    request.description(),
                    category,
                    receivedItem,
                    resolvedSerial,
                    resolvedModel,
                    resolvedManufacturer,
                    request.acquisitionDate(),
                    request.acquisitionCost(),
                    request.currencyCode(),
                    resolvedCondition,
                    request.location(),
                    request.notes(),
                    request.warrantyExpiryDate(),
                    request.processor(),
                    request.ramSpec(),
                    request.storageSpec(),
                    request.operatingSystem(),
                    request.ipAddress(),
                    request.macAddress(),
                    request.hostname());
            Asset saved = assetRepository.saveAndFlush(asset);

            receivedItem.linkQualifiedAsset(saved.getId());
            receivedItemRepository.saveAndFlush(receivedItem);

            conditionHistoryRepository.saveAndFlush(AssetConditionHistory.record(
                    saved,
                    null,
                    saved.getCurrentCondition(),
                    "Initial condition recorded upon asset registration",
                    actorSubjectId,
                    ConditionChangeSource.RECEIVING));

            auditPublisher.publish("ASSET", saved.getId(), "REGISTER_ASSET",
                    Map.of("assetTag", saved.getAssetTag(),
                            "name", saved.getName(),
                            "categoryCode", category.getCode(),
                            "receivedItemId", receivedItem.getId()));

            return AssetResponse.from(saved, null);
        } catch (DataIntegrityViolationException ex) {
            throw new ResourceConflictException(
                    "ASSET_TAG_EXISTS",
                    "Asset tag '" + normalizedTag + "' or received item registration conflicts with an existing asset.");
        }
    }

    @Transactional(readOnly = true)
    public PageResponse<AssetResponse> search(
            String assetTag,
            String name,
            Long categoryId,
            AssetStatus status,
            AssetCondition condition,
            Long departmentId,
            String custodianSubjectId,
            String location,
            LocalDate acquiredFrom,
            LocalDate acquiredTo,
            Pageable pageable,
            Authentication authentication) {
        Pageable validated = PageableValidator.validate(pageable, ALLOWED_SORT_FIELDS, DEFAULT_SORT);
        String effectiveCustodian = custodianSubjectId;
        if (isCustodianOnly(authentication)) {
            effectiveCustodian = SecuritySubjectUtils.requireSubject(authentication);
        }

        Specification<Asset> spec = AssetSpecifications.withFilters(
                assetTag, name, categoryId, status, condition,
                departmentId, effectiveCustodian, location, acquiredFrom, acquiredTo);

        Page<Asset> page = assetRepository.findAll(spec, validated);
        Page<AssetResponse> mapped = page.map(asset -> {
            AssetAssignment current = assignmentRepository
                    .findFirstByAssetIdAndStatusIn(asset.getId(), CURRENT_ASSIGNMENT_STATUSES)
                    .orElse(null);
            return AssetResponse.from(asset, current);
        });
        return PageResponse.from(mapped);
    }

    @Transactional(readOnly = true)
    public AssetResponse getById(Long id, Authentication authentication) {
        Asset asset = requireAssetWithDetails(id);
        AssetAssignment current = assignmentRepository
                .findFirstByAssetIdAndStatusIn(asset.getId(), CURRENT_ASSIGNMENT_STATUSES)
                .orElse(null);
        if (isCustodianOnly(authentication)) {
            String subject = SecuritySubjectUtils.requireSubject(authentication);
            if (current == null || !subject.equals(current.getCustodianSubjectId())) {
                throw new ForbiddenOperationException("You can only view assets currently assigned to you.");
            }
        }
        return AssetResponse.from(asset, current);
    }

    @Transactional
    public AssetResponse updateMetadata(Long id, UpdateAssetMetadataRequest request) {
        Asset asset = requireAssetWithDetails(id);
        if (asset.getStatus() == AssetStatus.DISPOSED) {
            throw new ResourceConflictException(
                    "ASSET_DISPOSED",
                    "Disposed assets cannot be modified.");
        }
        if (request.serialNumber() != null && !request.serialNumber().isBlank()) {
            String trimmedSerial = request.serialNumber().trim();
            if (assetRepository.existsBySerialNumberIgnoreCaseAndIdNot(trimmedSerial, id)) {
                throw new ResourceConflictException(
                        "SERIAL_NUMBER_EXISTS",
                        "Hardware asset with serial number '" + trimmedSerial + "' is already registered.");
            }
        }
        asset.updateMetadata(request.name(), request.description(), request.location(), request.notes());
        asset.updateHardwareSpecs(
                request.serialNumber(),
                request.model(),
                request.manufacturer(),
                request.warrantyExpiryDate(),
                request.processor(),
                request.ramSpec(),
                request.storageSpec(),
                request.operatingSystem(),
                request.ipAddress(),
                request.macAddress(),
                request.hostname());
        Asset saved = assetRepository.saveAndFlush(asset);
        AssetAssignment current = assignmentRepository
                .findFirstByAssetIdAndStatusIn(saved.getId(), CURRENT_ASSIGNMENT_STATUSES)
                .orElse(null);
        auditPublisher.publish("ASSET", saved.getId(), "UPDATE_ASSET_METADATA",
                Map.of("assetTag", saved.getAssetTag(), "name", saved.getName()));
        return AssetResponse.from(saved, current);
    }

    @Transactional(readOnly = true)
    public Asset requireAssetWithDetails(Long id) {
        return assetRepository.findWithDetailsById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Asset not found: " + id));
    }

    public static boolean isCustodianOnly(Authentication authentication) {
        if (authentication == null) {
            return false;
        }
        boolean isCustodian = SecuritySubjectUtils.hasRole(authentication, CommonRoles.DEPARTMENT_CUSTODIAN)
                || hasAuthority(authentication, "ACTOR_DEPARTMENT_CUSTODIAN");
        boolean hasPrivilegedRead = SecuritySubjectUtils.hasRole(authentication, CommonRoles.SYSTEM_ADMIN)
                || SecuritySubjectUtils.hasRole(authentication, CommonRoles.ASSET_OFFICER)
                || SecuritySubjectUtils.hasRole(authentication, CommonRoles.AUTHORIZED_MANAGER)
                || SecuritySubjectUtils.hasRole(authentication, CommonRoles.AUDITOR)
                || SecuritySubjectUtils.hasRole(authentication, CommonRoles.WORKSHOP_TECHNICIAN)
                || SecuritySubjectUtils.hasRole(authentication, CommonRoles.STORE_OFFICER)
                || SecuritySubjectUtils.hasRole(authentication, CommonRoles.INTERNAL_SERVICE)
                || hasAuthority(authentication, "ACTOR_SYSTEM_ADMIN")
                || hasAuthority(authentication, "ACTOR_ASSET_OFFICER")
                || hasAuthority(authentication, "ACTOR_AUTHORIZED_MANAGER")
                || hasAuthority(authentication, "ACTOR_AUDITOR")
                || hasAuthority(authentication, "ACTOR_WORKSHOP_TECHNICIAN")
                || hasAuthority(authentication, "ACTOR_STORE_OFFICER");
        boolean hasBroadPermission = authentication.getAuthorities().stream()
                .map(ga -> ga.getAuthority())
                .filter(auth -> auth != null && auth.startsWith("PERM_"))
                .map(auth -> auth.substring("PERM_".length()))
                .anyMatch(DefaultRolePermissions.BROAD_READ_PERMISSIONS::contains);
        return isCustodian && !hasPrivilegedRead && !hasBroadPermission;
    }

    private static boolean hasAuthority(Authentication authentication, String authority) {
        return authentication.getAuthorities().stream()
                .anyMatch(ga -> authority.equals(ga.getAuthority()));
    }
}

