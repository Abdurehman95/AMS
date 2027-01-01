package com.asseterp.asset.asset.application;

import com.asseterp.asset.activity.application.OperationalActivityService;
import com.asseterp.asset.activity.domain.ActivityScope;
import com.asseterp.asset.asset.api.dto.AssetResponse;
import com.asseterp.asset.location.domain.AssetLocationHistory;
import com.asseterp.asset.location.domain.Location;
import com.asseterp.asset.location.persistence.AssetLocationHistoryRepository;
import com.asseterp.asset.location.persistence.LocationRepository;
import com.asseterp.asset.model.domain.HardwareModel;
import com.asseterp.asset.model.persistence.HardwareModelRepository;
import org.springframework.beans.factory.annotation.Autowired;
import com.asseterp.asset.asset.api.dto.RegisterAssetBatchRequest;
import com.asseterp.asset.asset.api.dto.RegisterAssetRequest;
import com.asseterp.asset.asset.api.dto.UpdateAssetMetadataRequest;
import com.asseterp.asset.asset.domain.Asset;
import com.asseterp.asset.asset.domain.AssetCondition;
import com.asseterp.asset.asset.domain.AssetStatus;
import com.asseterp.asset.asset.persistence.AssetRepository;
import com.asseterp.asset.assignment.domain.AssetAssignment;
import com.asseterp.asset.assignment.domain.AssignmentStatus;
import com.asseterp.asset.assignment.persistence.AssetAssignmentRepository;
import com.asseterp.asset.config.IdentifierConfig;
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
import com.asseterp.common.identifier.BusinessIdentifierGenerator;
import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.pagination.PageableValidator;
import com.asseterp.common.security.CommonRoles;
import com.asseterp.common.security.DefaultRolePermissions;
import com.asseterp.common.security.SecuritySubjectUtils;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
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
    private final BusinessIdentifierGenerator identifierGenerator;
    private HardwareModelRepository hardwareModelRepository;
    private LocationRepository locationRepository;
    private AssetLocationHistoryRepository locationHistoryRepository;
    private OperationalActivityService activityService;

    @Autowired(required = false)
    public void setP8Collaborators(
            HardwareModelRepository hardwareModelRepository,
            LocationRepository locationRepository,
            AssetLocationHistoryRepository locationHistoryRepository,
            OperationalActivityService activityService) {
        this.hardwareModelRepository = hardwareModelRepository;
        this.locationRepository = locationRepository;
        this.locationHistoryRepository = locationHistoryRepository;
        this.activityService = activityService;
    }

    public AssetService(
            AssetRepository assetRepository,
            ReceivedItemRepository receivedItemRepository,
            ReceivingService receivingService,
            AssetCategoryService categoryService,
            AssetAssignmentRepository assignmentRepository,
            AssetConditionHistoryRepository conditionHistoryRepository,
            AuditPublisher auditPublisher,
            BusinessIdentifierGenerator identifierGenerator) {
        this.assetRepository = assetRepository;
        this.receivedItemRepository = receivedItemRepository;
        this.receivingService = receivingService;
        this.categoryService = categoryService;
        this.assignmentRepository = assignmentRepository;
        this.conditionHistoryRepository = conditionHistoryRepository;
        this.auditPublisher = auditPublisher;
        this.identifierGenerator = identifierGenerator;
    }

    @Transactional
    public AssetResponse register(RegisterAssetRequest request, String actorSubjectId) {
        ReceivedItem receivedItem = receivedItemRepository.findByIdForUpdate(request.receivedItemId())
                .orElseGet(() -> receivingService.requireReceivedItem(request.receivedItemId()));
        if (receivedItem.getQualificationStatus() != QualificationStatus.FIXED_ASSET) {
            throw new ResourceConflictException(
                    "ITEM_NOT_QUALIFIED",
                    "Only items qualified as FIXED_ASSET can be registered.");
        }
        long registeredCount = assetRepository.countByReceivedItemId(receivedItem.getId());
        int verifiedQuantity = receivedItem.getQuantity() != null ? receivedItem.getQuantity() : 1;
        if (registeredCount >= verifiedQuantity) {
            throw new ResourceConflictException(
                    "ITEM_ALREADY_REGISTERED",
                    "This received item has already been fully registered.");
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

        String normalizedTag = identifierGenerator.nextId(
                IdentifierConfig.PREFIX_ASSET, IdentifierConfig.SEQ_ASSET);

        String resolvedSerial = request.serialNumber() != null && !request.serialNumber().isBlank()
                ? request.serialNumber().trim()
                : (registeredCount == 0 ? receivedItem.getSerialNumber() : null);
        if (resolvedSerial != null && !resolvedSerial.isBlank()
                && assetRepository.existsBySerialNumberIgnoreCase(resolvedSerial.trim())) {
            throw new ResourceConflictException(
                    "SERIAL_NUMBER_EXISTS",
                    "Serial number already exists.");
        }
        HardwareModel linkedModel = null;
        if (request.hardwareModelId() != null && hardwareModelRepository != null) {
            linkedModel = hardwareModelRepository.findWithCategoryById(request.hardwareModelId())
                    .orElseThrow(() -> new ResourceNotFoundException("Hardware model not found: " + request.hardwareModelId()));
            if (!linkedModel.isActive()) {
                throw new BusinessRuleException("HARDWARE_MODEL_INACTIVE", HttpStatus.CONFLICT,
                        "Hardware model is inactive and cannot be selected for new registrations.");
            }
            if (!linkedModel.getCategory().getId().equals(category.getId())) {
                throw new BusinessRuleException("HARDWARE_MODEL_CATEGORY_MISMATCH", HttpStatus.UNPROCESSABLE_ENTITY,
                        "Selected hardware model '" + linkedModel.getModelCode() + "' belongs to category '"
                                + linkedModel.getCategory().getCode() + "', not '" + category.getCode() + "'.");
            }
        }
        Location linkedLocation = null;
        if (request.locationId() != null && locationRepository != null) {
            linkedLocation = locationRepository.findWithParentById(request.locationId())
                    .orElseThrow(() -> new ResourceNotFoundException("Location not found: " + request.locationId()));
            if (!linkedLocation.isActive()) {
                throw new BusinessRuleException("LOCATION_INACTIVE", HttpStatus.CONFLICT,
                        "Cannot register new assets at an inactive location.");
            }
        }

        String resolvedModel = request.model() != null && !request.model().isBlank()
                ? request.model().trim()
                : (linkedModel != null ? linkedModel.getModelName() : receivedItem.getModel());
        String resolvedManufacturer = request.manufacturer() != null && !request.manufacturer().isBlank()
                ? request.manufacturer().trim()
                : (linkedModel != null ? linkedModel.getManufacturer() : receivedItem.getManufacturer());
        AssetCondition resolvedCondition = request.initialCondition() != null
                ? request.initialCondition()
                : receivedItem.getItemCondition();
        String resolvedProcessor = request.processor();
        String resolvedRam = request.ramSpec();
        String resolvedStorage = request.storageSpec();
        String resolvedOs = request.operatingSystem();
        LocalDate warrantyStartBase = request.warrantyStartDate() != null
                ? request.warrantyStartDate()
                : request.acquisitionDate();
        LocalDate resolvedWarranty = request.warrantyExpiryDate() != null
                ? request.warrantyExpiryDate()
                : (linkedModel != null && linkedModel.getDefaultWarrantyMonths() != null && warrantyStartBase != null
                        ? warrantyStartBase.plusMonths(linkedModel.getDefaultWarrantyMonths())
                        : null);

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
                    linkedLocation != null ? linkedLocation.getName() : request.location(),
                    request.notes(),
                    resolvedWarranty,
                    resolvedProcessor,
                    resolvedRam,
                    resolvedStorage,
                    resolvedOs,
                    request.ipAddress(),
                    request.macAddress(),
                    request.hostname());
            asset.setDeviceExtendedSpecs(request.warrantyStartDate(), request.otherSpecs());
            if (linkedModel != null) {
                asset.setHardwareModel(linkedModel);
            }
            if (linkedLocation != null) {
                asset.applyStructuredLocation(linkedLocation);
            }
            Asset saved = assetRepository.saveAndFlush(asset);

            if (linkedLocation != null && locationHistoryRepository != null) {
                locationHistoryRepository.save(AssetLocationHistory.create(
                        saved, null, null, linkedLocation, linkedLocation.getName(),
                        "Initial location assigned on registration", actorSubjectId, null));
            }
            if (activityService != null) {
                activityService.record("REGISTER_ASSET", ActivityScope.ASSET, "ASSET",
                        saved.getId(), saved.getAssetTag(), null,
                        "Registered hardware asset " + saved.getAssetTag() + " (" + saved.getName() + ")"
                                + " [" + (registeredCount + 1) + "/" + verifiedQuantity + "]");
            }

            if (receivedItem.getQualifiedAssetId() == null) {
                receivedItem.linkQualifiedAsset(saved.getId());
                receivedItemRepository.saveAndFlush(receivedItem);
            }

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
                    "Asset tag or serial number already exists.");
        }
    }

    @Transactional
    public List<AssetResponse> registerBatch(RegisterAssetBatchRequest request, String actorSubjectId) {
        if (request.hardwareModelId() == null) {
            throw new BusinessRuleException(
                    "HARDWARE_MODEL_REQUIRED",
                    HttpStatus.BAD_REQUEST,
                    "Please select a hardware model.");
        }
        ReceivedItem receivedItem = receivedItemRepository.findByIdForUpdate(request.receivedItemId())
                .orElseGet(() -> receivingService.requireReceivedItem(request.receivedItemId()));
        if (receivedItem.getQualificationStatus() != QualificationStatus.FIXED_ASSET) {
            throw new ResourceConflictException(
                    "ITEM_NOT_QUALIFIED",
                    "Only items qualified as FIXED_ASSET can be registered.");
        }

        long registeredCount = assetRepository.countByReceivedItemId(receivedItem.getId());
        int verifiedQuantity = receivedItem.getQuantity() != null ? receivedItem.getQuantity() : 1;
        int remaining = (int) Math.max(0, verifiedQuantity - registeredCount);
        if (remaining == 0) {
            throw new ResourceConflictException(
                    "ITEM_ALREADY_REGISTERED",
                    "This received item has already been fully registered.");
        }
        if (request.devices().size() > remaining) {
            throw new ResourceConflictException(
                    "REGISTRATION_QUANTITY_EXCEEDED",
                    "Registration quantity exceeds the remaining quantity.");
        }

        HardwareModel linkedModel = null;
        if (hardwareModelRepository != null) {
            linkedModel = hardwareModelRepository.findWithCategoryById(request.hardwareModelId())
                    .orElseThrow(() -> new ResourceNotFoundException(
                            "Hardware model not found: " + request.hardwareModelId()));
            if (!linkedModel.isActive()) {
                throw new BusinessRuleException(
                        "HARDWARE_MODEL_INACTIVE",
                        HttpStatus.CONFLICT,
                        "Hardware model is inactive and cannot be selected for new registrations.");
            }
        }

        Long effectiveCategoryId = request.categoryId() != null
                ? request.categoryId()
                : (linkedModel != null ? linkedModel.getCategory().getId() : null);
        if (effectiveCategoryId == null) {
            throw new BusinessRuleException(
                    "HARDWARE_MODEL_REQUIRED",
                    HttpStatus.BAD_REQUEST,
                    "Please select a hardware model.");
        }

        Set<String> seenSerials = new HashSet<>();
        for (RegisterAssetBatchRequest.DeviceEntry entry : request.devices()) {
            if (entry.serialNumber() != null && !entry.serialNumber().isBlank()) {
                String normalizedSerial = entry.serialNumber().trim().toLowerCase(Locale.ROOT);
                if (!seenSerials.add(normalizedSerial)) {
                    throw new ResourceConflictException(
                            "SERIAL_NUMBER_EXISTS",
                            "Serial number already exists.");
                }
            }
        }

        List<AssetResponse> created = new ArrayList<>(request.devices().size());
        for (RegisterAssetBatchRequest.DeviceEntry entry : request.devices()) {
            RegisterAssetRequest single = new RegisterAssetRequest(
                    request.receivedItemId(),
                    entry.name(),
                    entry.description(),
                    effectiveCategoryId,
                    entry.serialNumber(),
                    linkedModel != null ? linkedModel.getModelName() : null,
                    linkedModel != null ? linkedModel.getManufacturer() : null,
                    entry.acquisitionDate(),
                    entry.acquisitionCost(),
                    entry.currencyCode(),
                    entry.initialCondition(),
                    entry.location(),
                    entry.notes(),
                    entry.warrantyStartDate(),
                    entry.warrantyExpiryDate(),
                    entry.processor(),
                    entry.ramSpec(),
                    entry.storageSpec(),
                    entry.operatingSystem(),
                    entry.otherSpecs(),
                    entry.ipAddress(),
                    entry.macAddress(),
                    entry.hostname(),
                    request.hardwareModelId(),
                    entry.locationId());
            created.add(register(single, actorSubjectId));
        }
        return created;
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
        return search(assetTag, name, categoryId, null, status, condition,
                departmentId, custodianSubjectId, location, acquiredFrom, acquiredTo,
                pageable, authentication);
    }

    @Transactional(readOnly = true)
    public PageResponse<AssetResponse> search(
            String assetTag,
            String name,
            Long categoryId,
            Long hardwareModelId,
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
                assetTag, name, categoryId, hardwareModelId, status, condition,
                departmentId, effectiveCustodian, location, acquiredFrom, acquiredTo);

        Page<Asset> page = assetRepository.findAll(spec, validated);
        List<Long> assetIds = page.getContent().stream().map(Asset::getId).toList();
        java.util.Map<Long, AssetAssignment> currentByAssetId = new java.util.HashMap<>();
        if (!assetIds.isEmpty()) {
            for (AssetAssignment aa : assignmentRepository.findByAssetIdInAndStatusIn(
                    assetIds, CURRENT_ASSIGNMENT_STATUSES)) {
                currentByAssetId.putIfAbsent(aa.getAsset().getId(), aa);
            }
        }
        Page<AssetResponse> mapped = page.map(asset ->
                AssetResponse.from(asset, currentByAssetId.get(asset.getId())));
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
        return updateMetadata(id, request, "system");
    }

    @Transactional
    public AssetResponse updateMetadata(Long id, UpdateAssetMetadataRequest request, String actorSubjectId) {
        Asset asset = requireAssetWithDetails(id);
        if (asset.getStatus() == AssetStatus.DISPOSED) {
            throw new ResourceConflictException(
                    "ASSET_DISPOSED",
                    "Disposed assets cannot be modified.");
        }
        String actor = actorSubjectId != null && !actorSubjectId.isBlank() ? actorSubjectId : "system";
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
        if (request.hardwareModelId() != null && hardwareModelRepository != null) {
            HardwareModel linked = hardwareModelRepository.findWithCategoryById(request.hardwareModelId())
                    .orElseThrow(() -> new ResourceNotFoundException("Hardware model not found: " + request.hardwareModelId()));
            if (!linked.isActive()) {
                throw new BusinessRuleException("HARDWARE_MODEL_INACTIVE", HttpStatus.CONFLICT,
                        "Cannot link an asset to an inactive hardware model.");
            }
            if (!linked.getCategory().getId().equals(asset.getCategory().getId())) {
                throw new BusinessRuleException("HARDWARE_MODEL_CATEGORY_MISMATCH", HttpStatus.UNPROCESSABLE_ENTITY,
                        "Hardware model '" + linked.getModelCode() + "' belongs to category '"
                                + linked.getCategory().getCode() + "', which does not match asset category '"
                                + asset.getCategory().getCode() + "'.");
            }
            Long previousModelId = asset.getHardwareModel() != null ? asset.getHardwareModel().getId() : null;
            asset.setHardwareModel(linked);
            if (activityService != null && !linked.getId().equals(previousModelId)) {
                activityService.record("LINK_HARDWARE_MODEL", ActivityScope.ASSET, "ASSET",
                        asset.getId(), asset.getAssetTag(), null,
                        "Linked asset " + asset.getAssetTag() + " to hardware model "
                                + linked.getManufacturer() + " " + linked.getModelName()
                                + " (" + linked.getModelCode() + ")");
            }
        }
        if (request.locationId() != null && locationRepository != null) {
            Location nextLoc = locationRepository.findWithParentById(request.locationId())
                    .orElseThrow(() -> new ResourceNotFoundException("Location not found: " + request.locationId()));
            if (!nextLoc.isActive()) {
                throw new BusinessRuleException("LOCATION_INACTIVE", HttpStatus.CONFLICT,
                        "Assets cannot be assigned to an inactive location.");
            }
            Location prevLoc = asset.getLocationEntity();
            String prevName = prevLoc != null ? prevLoc.getName() : asset.getLocation();
            asset.applyStructuredLocation(nextLoc);
            if (locationHistoryRepository != null) {
                locationHistoryRepository.save(AssetLocationHistory.create(
                        asset, prevLoc, prevName, nextLoc, nextLoc.getName(),
                        "Updated via asset metadata", actor, null));
            }
        }
        if (request.warrantyStartDate() != null || request.otherSpecs() != null) {
            asset.setDeviceExtendedSpecs(
                    request.warrantyStartDate() != null ? request.warrantyStartDate() : asset.getWarrantyStartDate(),
                    request.otherSpecs() != null ? request.otherSpecs() : asset.getOtherSpecs());
        }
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

