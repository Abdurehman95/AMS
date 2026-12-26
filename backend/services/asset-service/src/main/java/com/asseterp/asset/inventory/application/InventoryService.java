package com.asseterp.asset.inventory.application;

import com.asseterp.asset.activity.application.OperationalActivityService;
import com.asseterp.asset.activity.domain.ActivityScope;
import com.asseterp.asset.config.IdentifierConfig;
import com.asseterp.asset.category.domain.AssetCategory;
import com.asseterp.asset.category.persistence.AssetCategoryRepository;
import com.asseterp.asset.inventory.api.dto.InventoryDtos.CreateInventoryItemRequest;
import com.asseterp.asset.inventory.api.dto.InventoryDtos.InventoryAlertResponse;
import com.asseterp.asset.inventory.api.dto.InventoryDtos.InventoryItemResponse;
import com.asseterp.asset.inventory.api.dto.InventoryDtos.InventoryTransactionRequest;
import com.asseterp.asset.inventory.api.dto.InventoryDtos.InventoryTransactionResponse;
import com.asseterp.asset.inventory.api.dto.InventoryDtos.UpdateInventoryItemRequest;
import com.asseterp.asset.inventory.domain.InventoryAlert;
import com.asseterp.asset.inventory.domain.InventoryAlertStatus;
import com.asseterp.asset.inventory.domain.InventoryItem;
import com.asseterp.asset.inventory.domain.InventoryItemType;
import com.asseterp.asset.inventory.domain.InventoryTransaction;
import com.asseterp.asset.inventory.domain.InventoryTransactionType;
import com.asseterp.asset.inventory.persistence.InventoryAlertRepository;
import com.asseterp.asset.inventory.persistence.InventoryItemRepository;
import com.asseterp.asset.inventory.persistence.InventoryTransactionRepository;
import com.asseterp.asset.location.domain.Location;
import com.asseterp.asset.location.persistence.LocationRepository;
import com.asseterp.common.error.ResourceConflictException;
import com.asseterp.common.error.ResourceNotFoundException;
import com.asseterp.common.identifier.BusinessIdentifierGenerator;
import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.pagination.PageableValidator;
import com.asseterp.common.security.SecuritySubjectUtils;
import jakarta.persistence.criteria.Predicate;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class InventoryService {

    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of("id", "sku", "name", "availableQuantity", "minimumQuantity", "createdAt");
    private static final Sort DEFAULT_SORT = Sort.by(Sort.Direction.ASC, "name");

    private final InventoryItemRepository itemRepository;
    private final InventoryTransactionRepository txRepository;
    private final InventoryAlertRepository alertRepository;
    private final AssetCategoryRepository categoryRepository;
    private final LocationRepository locationRepository;
    private final OperationalActivityService activityService;
    private final BusinessIdentifierGenerator identifierGenerator;

    public InventoryService(
            InventoryItemRepository itemRepository,
            InventoryTransactionRepository txRepository,
            InventoryAlertRepository alertRepository,
            AssetCategoryRepository categoryRepository,
            LocationRepository locationRepository,
            OperationalActivityService activityService,
            BusinessIdentifierGenerator identifierGenerator) {
        this.itemRepository = itemRepository;
        this.txRepository = txRepository;
        this.alertRepository = alertRepository;
        this.categoryRepository = categoryRepository;
        this.locationRepository = locationRepository;
        this.activityService = activityService;
        this.identifierGenerator = identifierGenerator;
    }

    @Transactional(readOnly = true)
    public PageResponse<InventoryItemResponse> search(
            String query, InventoryItemType itemType, Boolean lowStockOnly, Boolean active, Pageable pageable) {
        Pageable validated = PageableValidator.validate(pageable, ALLOWED_SORT_FIELDS, DEFAULT_SORT);
        Specification<InventoryItem> spec = (root, cq, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (query != null && !query.isBlank()) {
                String pattern = "%" + query.trim().toLowerCase(Locale.ROOT) + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("sku")), pattern),
                        cb.like(cb.lower(root.get("name")), pattern)));
            }
            if (itemType != null) {
                predicates.add(cb.equal(root.get("itemType"), itemType));
            }
            if (active != null) {
                predicates.add(cb.equal(root.get("active"), active));
            }
            if (Boolean.TRUE.equals(lowStockOnly)) {
                predicates.add(cb.and(
                        cb.greaterThan(root.get("minimumQuantity"), 0),
                        cb.lessThanOrEqualTo(root.get("availableQuantity"), root.get("minimumQuantity"))));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };
        return PageResponse.from(itemRepository.findAll(spec, validated).map(this::toResponse));
    }

    @Transactional(readOnly = true)
    public InventoryItemResponse get(Long id) {
        InventoryItem item = itemRepository.findWithDetailsById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Inventory item not found: " + id));
        return toResponse(item);
    }

    @Transactional
    public InventoryItemResponse create(CreateInventoryItemRequest request, Authentication auth) {
        String sku = identifierGenerator.nextId(
                IdentifierConfig.PREFIX_INVENTORY, IdentifierConfig.SEQ_INVENTORY);
        AssetCategory category = request.categoryId() != null
                ? categoryRepository.findById(request.categoryId())
                        .orElseThrow(() -> new ResourceNotFoundException("Category not found: " + request.categoryId()))
                : null;
        Location location = request.locationId() != null
                ? locationRepository.findWithParentById(request.locationId())
                        .orElseThrow(() -> new ResourceNotFoundException("Location not found: " + request.locationId()))
                : null;
        String actor = SecuritySubjectUtils.requireSubject(auth);
        InventoryItem saved = itemRepository.saveAndFlush(InventoryItem.create(
                sku, request.name(), request.itemType(), category, location,
                request.description(), request.unitOfMeasure(), request.initialQuantity(), request.minimumQuantity()));
        if (request.initialQuantity() > 0) {
            txRepository.save(InventoryTransaction.create(
                    saved, InventoryTransactionType.RECEIVE, request.initialQuantity(),
                    saved.getAvailableQuantity(), "INITIAL_STOCK", String.valueOf(saved.getId()),
                    null, "Initial stock quantity", actor));
        }
        reconcileAlert(saved, actor);
        activityService.record("CREATE_INVENTORY_ITEM", ActivityScope.RECEIVING, "INVENTORY_ITEM",
                saved.getId(), saved.getSku(), null,
                "Created " + saved.getItemType() + " item " + saved.getName() + " (qty: " + saved.getAvailableQuantity() + ")");
        return toResponse(saved);
    }

    @Transactional
    public InventoryItemResponse update(Long id, UpdateInventoryItemRequest request, Authentication auth) {
        InventoryItem item = itemRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new ResourceNotFoundException("Inventory item not found: " + id));
        AssetCategory category = request.categoryId() != null
                ? categoryRepository.findById(request.categoryId())
                        .orElseThrow(() -> new ResourceNotFoundException("Category not found: " + request.categoryId()))
                : null;
        Location location = request.locationId() != null
                ? locationRepository.findWithParentById(request.locationId())
                        .orElseThrow(() -> new ResourceNotFoundException("Location not found: " + request.locationId()))
                : null;
        item.updateDetails(request.name(), category, location, request.description(),
                request.unitOfMeasure(), request.minimumQuantity(), request.active());
        String actor = SecuritySubjectUtils.requireSubject(auth);
        reconcileAlert(item, actor);
        activityService.record("UPDATE_INVENTORY_ITEM", ActivityScope.ASSET, "INVENTORY_ITEM",
                item.getId(), item.getSku(), null,
                "Updated inventory item " + item.getName() + " (threshold: " + item.getMinimumQuantity() + ")");
        return toResponse(item);
    }

    @Transactional
    public InventoryTransactionResponse recordTransaction(
            Long itemId, InventoryTransactionRequest request, Authentication auth) {
        String actor = SecuritySubjectUtils.requireSubject(auth);
        return applyLockedTransaction(itemId, request.transactionType(), request.quantity(),
                request.referenceType(), request.referenceId(), request.custodianSubjectId(),
                request.notes(), actor);
    }

    @Transactional
    public InventoryTransactionResponse applyLockedTransaction(
            Long itemId,
            InventoryTransactionType type,
            int quantity,
            String referenceType,
            String referenceId,
            String custodianSubjectId,
            String notes,
            String actor) {
        InventoryItem item = itemRepository.findByIdForUpdate(itemId)
                .orElseThrow(() -> new ResourceNotFoundException("Inventory item not found: " + itemId));
        int delta = item.applyTransaction(type, quantity);
        InventoryTransaction tx = txRepository.saveAndFlush(InventoryTransaction.create(
                item, type, delta, item.getAvailableQuantity(),
                referenceType, referenceId, custodianSubjectId, notes, actor));
        reconcileAlert(item, actor);
        activityService.record("INVENTORY_" + type.name(), ActivityScope.ASSET, "INVENTORY_ITEM",
                item.getId(), item.getSku(), custodianSubjectId,
                type.name() + " " + quantity + " " + item.getUnitOfMeasure() + " of " + item.getName()
                        + " (available: " + item.getAvailableQuantity() + ")");
        return toTxResponse(tx);
    }

    @Transactional(readOnly = true)
    public PageResponse<InventoryTransactionResponse> listTransactions(Long itemId, Pageable pageable) {
        if (!itemRepository.existsById(itemId)) {
            throw new ResourceNotFoundException("Inventory item not found: " + itemId);
        }
        return PageResponse.from(
                txRepository.findByInventoryItemIdOrderByOccurredAtDescIdDesc(itemId, pageable)
                        .map(this::toTxResponse));
    }

    @Transactional(readOnly = true)
    public PageResponse<InventoryAlertResponse> listAlerts(InventoryAlertStatus status, Pageable pageable) {
        return PageResponse.from((status != null
                ? alertRepository.findByAlertStatusOrderByTriggeredAtDesc(status, pageable)
                : alertRepository.findAllByOrderByTriggeredAtDesc(pageable))
                .map(this::toAlertResponse));
    }

    private void reconcileAlert(InventoryItem item, String actor) {
        Optional<InventoryAlert> existingOpen = alertRepository
                .findByInventoryItemIdAndAlertStatus(item.getId(), InventoryAlertStatus.OPEN);
        if (item.isLowStock()) {
            if (existingOpen.isPresent()) {
                existingOpen.get().refreshSnapshot(item);
            } else {
                InventoryAlert opened = alertRepository.save(InventoryAlert.open(item));
                activityService.record("LOW_STOCK_ALERT", ActivityScope.ASSET, "INVENTORY_ALERT",
                        opened.getId(), item.getSku(), null, opened.getMessage(), "WARNING");
            }
        } else if (existingOpen.isPresent()) {
            existingOpen.get().resolve(actor);
            activityService.record("LOW_STOCK_RESOLVED", ActivityScope.ASSET, "INVENTORY_ALERT",
                    existingOpen.get().getId(), item.getSku(), null,
                    "Low-stock alert resolved for " + item.getName() + " (available: " + item.getAvailableQuantity() + ")");
        }
    }

    private InventoryItemResponse toResponse(InventoryItem i) {
        return new InventoryItemResponse(
                i.getId(),
                i.getSku(),
                i.getName(),
                i.getItemType(),
                i.getCategory() != null ? i.getCategory().getId() : null,
                i.getCategory() != null ? i.getCategory().getName() : null,
                i.getLocation() != null ? i.getLocation().getId() : null,
                i.getLocation() != null ? i.getLocation().getName() : null,
                i.getDescription(),
                i.getUnitOfMeasure(),
                i.getAvailableQuantity(),
                i.getReservedQuantity(),
                i.getDamagedQuantity(),
                i.getMinimumQuantity(),
                i.isLowStock(),
                i.isActive(),
                i.getCreatedAt(),
                i.getUpdatedAt());
    }

    private InventoryTransactionResponse toTxResponse(InventoryTransaction tx) {
        return new InventoryTransactionResponse(
                tx.getId(),
                tx.getInventoryItem().getId(),
                tx.getInventoryItem().getSku(),
                tx.getInventoryItem().getName(),
                tx.getTransactionType(),
                tx.getQuantityDelta(),
                tx.getResultingAvailable(),
                tx.getReferenceType(),
                tx.getReferenceId(),
                tx.getCustodianSubjectId(),
                tx.getNotes(),
                tx.getPerformedBySubjectId(),
                tx.getOccurredAt());
    }

    private InventoryAlertResponse toAlertResponse(InventoryAlert a) {
        return new InventoryAlertResponse(
                a.getId(),
                a.getInventoryItem().getId(),
                a.getInventoryItem().getSku(),
                a.getInventoryItem().getName(),
                a.getInventoryItem().getItemType(),
                a.getAlertStatus(),
                a.getAvailableQuantity(),
                a.getMinimumQuantity(),
                a.getMessage(),
                a.getTriggeredAt(),
                a.getResolvedAt(),
                a.getResolvedBySubjectId());
    }
}

