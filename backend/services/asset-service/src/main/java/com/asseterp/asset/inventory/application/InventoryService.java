package com.asseterp.asset.inventory.application;

import com.asseterp.asset.activity.application.OperationalActivityService;
import com.asseterp.asset.activity.domain.ActivityScope;
import com.asseterp.asset.audit.AuditPublisher;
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
import com.asseterp.common.audit.AuditResult;
import com.asseterp.common.error.BusinessRuleException;
import com.asseterp.common.error.ResourceConflictException;
import com.asseterp.common.error.ResourceNotFoundException;
import com.asseterp.common.identifier.BusinessIdentifierGenerator;
import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.pagination.PageableValidator;
import com.asseterp.common.security.SecuritySubjectUtils;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.criteria.Predicate;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

@Service
public class InventoryService {

    private static final int MAX_IDEMPOTENCY_KEY_LENGTH = 120;
    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of("id", "sku", "name", "availableQuantity", "minimumQuantity", "createdAt");
    private static final Sort DEFAULT_SORT = Sort.by(Sort.Direction.ASC, "name");

    private final InventoryItemRepository itemRepository;
    private final InventoryTransactionRepository txRepository;
    private final InventoryAlertRepository alertRepository;
    private final AssetCategoryRepository categoryRepository;
    private final LocationRepository locationRepository;
    private final OperationalActivityService activityService;
    private final BusinessIdentifierGenerator identifierGenerator;

    @PersistenceContext
    private EntityManager entityManager;

    private AuditPublisher auditPublisher;
    private TransactionTemplate transactionTemplate;
    private TransactionTemplate readOnlyTemplate;

    @Autowired(required = false)
    public void setAuditPublisher(AuditPublisher auditPublisher) {
        this.auditPublisher = auditPublisher;
    }

    @Autowired(required = false)
    public void setTransactionManager(PlatformTransactionManager transactionManager) {
        if (transactionManager != null) {
            this.transactionTemplate = new TransactionTemplate(transactionManager);
            TransactionTemplate ro = new TransactionTemplate(transactionManager);
            ro.setReadOnly(true);
            this.readOnlyTemplate = ro;
        }
    }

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
                    0, saved.getAvailableQuantity(), null, "INITIAL_STOCK", String.valueOf(saved.getId()),
                    null, "Initial stock quantity", actor));
        }
        reconcileAlert(saved, actor);
        activityService.record("CREATE_INVENTORY_ITEM", ActivityScope.RECEIVING, "INVENTORY_ITEM",
                saved.getId(), saved.getSku(), null,
                "Created " + saved.getItemType() + " item " + saved.getName() + " (qty: " + saved.getAvailableQuantity() + ")");
        if (auditPublisher != null) {
            auditPublisher.publishChange("INVENTORY_ITEM", saved.getId(), saved.getSku(),
                    "INVENTORY_ITEM_CREATED", null, AuditResult.SUCCESS, null,
                    Map.of(),
                    Map.of("sku", saved.getSku(), "availableQuantity", saved.getAvailableQuantity(), "minimumQuantity", saved.getMinimumQuantity()),
                    Map.of("itemType", saved.getItemType().name()));
        }
        return toResponse(saved);
    }

    @Transactional
    public InventoryItemResponse update(Long id, UpdateInventoryItemRequest request, Authentication auth) {
        InventoryItem item = itemRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new ResourceNotFoundException("Inventory item not found: " + id));
        int prevMin = item.getMinimumQuantity();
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
        if (auditPublisher != null) {
            auditPublisher.publishChange("INVENTORY_ITEM", item.getId(), item.getSku(),
                    "INVENTORY_ITEM_UPDATED", null, AuditResult.SUCCESS, null,
                    Map.of("minimumQuantity", prevMin),
                    Map.of("minimumQuantity", item.getMinimumQuantity(), "active", item.isActive()),
                    Map.of("sku", item.getSku()));
        }
        return toResponse(item);
    }

    public InventoryTransactionResponse recordTransaction(
            Long itemId, InventoryTransactionRequest request, Authentication auth) {
        return recordTransaction(itemId, request, null, auth);
    }

    public InventoryTransactionResponse recordTransaction(
            Long itemId,
            InventoryTransactionRequest request,
            String idempotencyKeyHeader,
            Authentication auth) {
        String actor = SecuritySubjectUtils.requireSubject(auth);
        String idempotencyKey = resolveIdempotencyKey(request.idempotencyKey(), idempotencyKeyHeader);
        if (request.quantity() <= 0) {
            throw new BusinessRuleException("INVALID_QUANTITY", HttpStatus.BAD_REQUEST,
                    "Transaction quantity must be positive.");
        }
        if (transactionTemplate == null) {
            return applyAtomicTransaction(itemId, request.transactionType(), request.quantity(),
                    idempotencyKey, request.referenceType(), request.referenceId(),
                    request.custodianSubjectId(), request.notes(), actor);
        }
        try {
            return transactionTemplate.execute(status ->
                    applyAtomicTransaction(itemId, request.transactionType(), request.quantity(),
                            idempotencyKey, request.referenceType(), request.referenceId(),
                            request.custodianSubjectId(), request.notes(), actor));
        } catch (DataIntegrityViolationException ex) {
            if (idempotencyKey != null) {
                InventoryTransactionResponse replayed = findIdempotentReplay(
                        idempotencyKey, itemId, request.transactionType(), request.quantity());
                if (replayed != null) {
                    return replayed;
                }
            }
            throw ex;
        } catch (ResourceConflictException ex) {
            // If a concurrent identical retry lost the row lock after the winner committed, replay instead of failing.
            if (idempotencyKey != null && "INSUFFICIENT_STOCK".equals(ex.getErrorCode())) {
                InventoryTransactionResponse replayed = findIdempotentReplay(
                        idempotencyKey, itemId, request.transactionType(), request.quantity());
                if (replayed != null) {
                    return replayed;
                }
            }
            throw ex;
        }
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
        return applyAtomicTransaction(itemId, type, quantity, null,
                referenceType, referenceId, custodianSubjectId, notes, actor);
    }

    @Transactional
    public InventoryTransactionResponse applyAtomicTransaction(
            Long itemId,
            InventoryTransactionType type,
            int quantity,
            String idempotencyKey,
            String referenceType,
            String referenceId,
            String custodianSubjectId,
            String notes,
            String actor) {
        if (quantity <= 0) {
            throw new BusinessRuleException("INVALID_QUANTITY", HttpStatus.BAD_REQUEST,
                    "Transaction quantity must be positive.");
        }
        String normalizedKey = resolveIdempotencyKey(idempotencyKey, null);
        if (normalizedKey != null) {
            Optional<InventoryTransaction> existing = txRepository.findByIdempotencyKey(normalizedKey);
            if (existing.isPresent()) {
                return validateAndMapIdempotentMatch(existing.get(), itemId, type, quantity);
            }
        }

        Instant now = Instant.now();
        int updated;
        int delta;
        Integer previousAvailable = null;

        switch (type) {
            case RECEIVE, RETURN -> {
                updated = itemRepository.addAvailableAtomic(itemId, quantity, now);
                if (updated == 0) {
                    throw new ResourceNotFoundException("Inventory item not found: " + itemId);
                }
                delta = quantity;
            }
            case ISSUE -> {
                updated = itemRepository.deductAvailableAtomic(itemId, quantity, now);
                if (updated == 0) {
                    throwStockConflictOrNotFound(itemId, quantity,
                            "INSUFFICIENT_STOCK",
                            "Insufficient available stock. The requested quantity cannot be issued.");
                }
                delta = -quantity;
            }
            case DAMAGED -> {
                updated = itemRepository.markDamagedAtomic(itemId, quantity, now);
                if (updated == 0) {
                    throwStockConflictOrNotFound(itemId, quantity,
                            "INSUFFICIENT_STOCK",
                            "Cannot mark more damaged units than currently available.");
                }
                delta = -quantity;
            }
            case RESERVE -> {
                updated = itemRepository.reserveAtomic(itemId, quantity, now);
                if (updated == 0) {
                    throwStockConflictOrNotFound(itemId, quantity,
                            "INSUFFICIENT_STOCK",
                            "Insufficient available stock to reserve the requested quantity.");
                }
                delta = -quantity;
            }
            case RELEASE -> {
                updated = itemRepository.releaseAtomic(itemId, quantity, now);
                if (updated == 0) {
                    throwReleaseConflictOrNotFound(itemId, quantity);
                }
                delta = quantity;
            }
            case ADJUST -> {
                InventoryItem locked = itemRepository.findByIdForUpdate(itemId)
                        .orElseThrow(() -> new ResourceNotFoundException("Inventory item not found: " + itemId));
                previousAvailable = locked.getAvailableQuantity();
                updated = itemRepository.adjustAvailableAtomic(itemId, quantity, now);
                if (updated == 0) {
                    throw new ResourceNotFoundException("Inventory item not found: " + itemId);
                }
                delta = quantity;
            }
            default -> throw new IllegalArgumentException("Unsupported transaction type: " + type);
        }

        // Reload fresh post-UPDATE database state while PostgreSQL holds the row lock for this transaction.
        InventoryItem item = itemRepository.findWithDetailsById(itemId)
                .orElseThrow(() -> new ResourceNotFoundException("Inventory item not found: " + itemId));
        if (entityManager != null) {
            entityManager.refresh(item);
        }
        int resultingAvailable = item.getAvailableQuantity();
        if (previousAvailable == null) {
            previousAvailable = switch (type) {
                case ISSUE, DAMAGED, RESERVE -> resultingAvailable + quantity;
                case RECEIVE, RETURN, RELEASE -> resultingAvailable - quantity;
                default -> resultingAvailable;
            };
        }

        InventoryTransaction tx = txRepository.saveAndFlush(InventoryTransaction.create(
                item, type, delta, previousAvailable, resultingAvailable, normalizedKey,
                referenceType, referenceId, custodianSubjectId, notes, actor));
        reconcileAlert(item, actor);
        activityService.record("INVENTORY_" + type.name(), ActivityScope.ASSET, "INVENTORY_ITEM",
                item.getId(), item.getSku(), custodianSubjectId,
                type.name() + " " + quantity + " " + item.getUnitOfMeasure() + " of " + item.getName()
                        + " (available: " + resultingAvailable + ")");
        if (auditPublisher != null) {
            Map<String, Object> metadata = new LinkedHashMap<>();
            metadata.put("sku", item.getSku());
            metadata.put("unitOfMeasure", item.getUnitOfMeasure());
            metadata.put("quantity", quantity);
            if (referenceType != null) metadata.put("referenceType", referenceType);
            if (referenceId != null) metadata.put("referenceId", referenceId);
            if (custodianSubjectId != null) metadata.put("custodianSubjectId", custodianSubjectId);
            if (normalizedKey != null) metadata.put("idempotencyKey", normalizedKey);
            auditPublisher.publishChange("INVENTORY_ITEM", item.getId(), item.getSku(),
                    "INVENTORY_STOCK_" + type.name(), null, AuditResult.SUCCESS, notes,
                    Map.of("availableQuantity", previousAvailable),
                    Map.of("availableQuantity", resultingAvailable),
                    metadata);
        }
        return toTxResponse(tx);
    }

    private void throwStockConflictOrNotFound(Long itemId, int requestedQty, String errorCode, String message) {
        InventoryItem current = itemRepository.findById(itemId)
                .orElseThrow(() -> new ResourceNotFoundException("Inventory item not found: " + itemId));
        Map<String, Object> props = new LinkedHashMap<>();
        props.put("sku", current.getSku());
        props.put("availableQuantity", current.getAvailableQuantity());
        props.put("requestedQuantity", requestedQty);
        throw new ResourceConflictException(errorCode, message, props);
    }

    private void throwReleaseConflictOrNotFound(Long itemId, int requestedQty) {
        InventoryItem current = itemRepository.findById(itemId)
                .orElseThrow(() -> new ResourceNotFoundException("Inventory item not found: " + itemId));
        Map<String, Object> props = new LinkedHashMap<>();
        props.put("sku", current.getSku());
        props.put("reservedQuantity", current.getReservedQuantity());
        props.put("availableQuantity", current.getAvailableQuantity());
        props.put("requestedQuantity", requestedQty);
        throw new ResourceConflictException(
                "INVALID_RELEASE_QUANTITY",
                "Cannot release more reserved units than currently reserved (" + current.getReservedQuantity() + ").",
                props);
    }

    private String resolveIdempotencyKey(String bodyKey, String headerKey) {
        String candidate = (bodyKey != null && !bodyKey.isBlank()) ? bodyKey.trim()
                : (headerKey != null && !headerKey.isBlank()) ? headerKey.trim() : null;
        if (candidate != null && candidate.length() > MAX_IDEMPOTENCY_KEY_LENGTH) {
            throw new BusinessRuleException("INVALID_IDEMPOTENCY_KEY", HttpStatus.BAD_REQUEST,
                    "Idempotency key must not exceed " + MAX_IDEMPOTENCY_KEY_LENGTH + " characters.");
        }
        return candidate;
    }

    private InventoryTransactionResponse findIdempotentReplay(
            String idempotencyKey, Long itemId, InventoryTransactionType type, int quantity) {
        if (readOnlyTemplate != null) {
            return readOnlyTemplate.execute(status -> txRepository.findByIdempotencyKey(idempotencyKey)
                    .map(tx -> validateAndMapIdempotentMatch(tx, itemId, type, quantity))
                    .orElse(null));
        }
        return txRepository.findByIdempotencyKey(idempotencyKey)
                .map(tx -> validateAndMapIdempotentMatch(tx, itemId, type, quantity))
                .orElse(null);
    }

    private InventoryTransactionResponse validateAndMapIdempotentMatch(
            InventoryTransaction existing, Long itemId, InventoryTransactionType type, int quantity) {
        boolean sameItem = existing.getInventoryItem().getId().equals(itemId);
        boolean sameType = existing.getTransactionType() == type;
        boolean sameQty = type == InventoryTransactionType.ADJUST
                ? existing.getResultingAvailable() == quantity
                : Math.abs(existing.getQuantityDelta()) == quantity;
        if (!sameItem || !sameType || !sameQty) {
            throw new ResourceConflictException(
                    "IDEMPOTENCY_KEY_CONFLICT",
                    "Idempotency key was already used for a different inventory transaction.");
        }
        return toTxResponse(existing);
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
                tx.getPreviousAvailable(),
                tx.getResultingAvailable(),
                tx.getIdempotencyKey(),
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

