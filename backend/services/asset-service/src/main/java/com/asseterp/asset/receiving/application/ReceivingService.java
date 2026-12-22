package com.asseterp.asset.receiving.application;

import com.asseterp.asset.asset.persistence.AssetRepository;
import com.asseterp.asset.audit.AuditPublisher;
import com.asseterp.asset.receiving.api.dto.AddReceivedItemRequest;
import com.asseterp.asset.receiving.api.dto.CreateReceivingRecordRequest;
import com.asseterp.asset.receiving.api.dto.QualifyReceivedItemRequest;
import com.asseterp.asset.receiving.api.dto.ReceivedItemResponse;
import com.asseterp.asset.receiving.api.dto.ReceivingRecordResponse;
import com.asseterp.asset.receiving.api.dto.VerifyReceivedItemRequest;
import com.asseterp.asset.receiving.domain.QualificationStatus;
import com.asseterp.asset.receiving.domain.ReceivedItem;
import com.asseterp.asset.receiving.domain.ReceivedItemType;
import com.asseterp.asset.receiving.domain.ReceivingRecord;
import com.asseterp.asset.receiving.domain.ReceivingType;
import com.asseterp.asset.receiving.domain.VerificationStatus;
import com.asseterp.asset.receiving.persistence.ReceivedItemRepository;
import com.asseterp.asset.receiving.persistence.ReceivingRecordRepository;
import com.asseterp.common.error.BusinessRuleException;
import com.asseterp.common.error.ErrorCode;
import com.asseterp.common.error.ResourceConflictException;
import com.asseterp.common.error.ResourceNotFoundException;
import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.pagination.PageableValidator;
import jakarta.persistence.criteria.Predicate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ReceivingService {

    private static final Set<String> RECORD_SORT_FIELDS = Set.of("id", "receivedDate", "receivingReference", "createdAt");
    private static final Sort RECORD_DEFAULT_SORT = Sort.by(Sort.Direction.DESC, "receivedDate").and(Sort.by(Sort.Direction.DESC, "id"));

    private static final Set<String> ITEM_SORT_FIELDS = Set.of("id", "itemName", "verificationStatus", "qualificationStatus", "createdAt");
    private static final Sort ITEM_DEFAULT_SORT = Sort.by(Sort.Direction.DESC, "createdAt").and(Sort.by(Sort.Direction.DESC, "id"));

    private final ReceivingRecordRepository receivingRecordRepository;
    private final ReceivedItemRepository receivedItemRepository;
    private final AuditPublisher auditPublisher;
    private AssetRepository assetRepository;

    @Autowired(required = false)
    public void setAssetRepository(AssetRepository assetRepository) {
        this.assetRepository = assetRepository;
    }

    public ReceivingService(
            ReceivingRecordRepository receivingRecordRepository,
            ReceivedItemRepository receivedItemRepository,
            AuditPublisher auditPublisher) {
        this.receivingRecordRepository = receivingRecordRepository;
        this.receivedItemRepository = receivedItemRepository;
        this.auditPublisher = auditPublisher;
    }

    @Transactional
    public ReceivingRecordResponse createRecord(CreateReceivingRecordRequest request, String actorSubjectId) {
        String normalizedRef = ReceivingRecord.normalizeReference(request.receivingReference());
        if (receivingRecordRepository.existsByReceivingReferenceIgnoreCase(normalizedRef)) {
            throw new ResourceConflictException(
                    "RECEIPT_REFERENCE_EXISTS",
                    "Receiving reference '" + normalizedRef + "' already exists.");
        }
        try {
            ReceivingRecord savedRecord = receivingRecordRepository.saveAndFlush(ReceivingRecord.create(
                    normalizedRef,
                    request.receivingType(),
                    request.sourceReference(),
                    request.receivedDate(),
                    request.sourceName(),
                    request.description(),
                    actorSubjectId));

            List<ReceivedItemResponse> savedItems = new ArrayList<>();
            if (request.items() != null) {
                for (CreateReceivingRecordRequest.ItemInput itemInput : request.items()) {
                    ReceivedItem savedItem = receivedItemRepository.saveAndFlush(ReceivedItem.create(
                            savedRecord,
                            itemInput.itemName(),
                            itemInput.description(),
                            itemInput.quantity(),
                            itemInput.unitCost(),
                            itemInput.itemType(),
                            itemInput.manufacturer(),
                            itemInput.model(),
                            itemInput.serialNumber(),
                            itemInput.itemCondition(),
                            itemInput.softwarePublisher(),
                            itemInput.licenseType(),
                            itemInput.licensingModel(),
                            itemInput.licenseAgreementRef()));
                    savedItems.add(ReceivedItemResponse.from(savedItem));
                }
            }

            auditPublisher.publish("RECEIVING_RECORD", savedRecord.getId(), "CREATE_RECEIVING_RECORD",
                    Map.of("receivingReference", savedRecord.getReceivingReference(),
                            "receivingType", savedRecord.getReceivingType().name(),
                            "itemCount", savedItems.size()));

            return ReceivingRecordResponse.from(savedRecord, savedItems);
        } catch (DataIntegrityViolationException ex) {
            throw new ResourceConflictException(
                    "RECEIPT_REFERENCE_EXISTS",
                    "Receiving reference '" + normalizedRef + "' already exists.");
        }
    }

    @Transactional
    public ReceivedItemResponse addItem(AddReceivedItemRequest request) {
        ReceivingRecord record = requireReceivingRecord(request.receivingRecordId());
        ReceivedItem saved = receivedItemRepository.saveAndFlush(ReceivedItem.create(
                record,
                request.itemName(),
                request.description(),
                request.quantity(),
                request.unitCost(),
                request.itemType(),
                request.manufacturer(),
                request.model(),
                request.serialNumber(),
                request.itemCondition(),
                request.softwarePublisher(),
                request.licenseType(),
                request.licensingModel(),
                request.licenseAgreementRef()));
        auditPublisher.publish("RECEIVED_ITEM", saved.getId(), "ADD_RECEIVED_ITEM",
                Map.of("receivingRecordId", record.getId(),
                        "itemName", saved.getItemName(),
                        "itemType", saved.getItemType().name(),
                        "quantity", saved.getQuantity()));
        return ReceivedItemResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public PageResponse<ReceivingRecordResponse> searchRecords(ReceivingType receivingType, String query, Pageable pageable) {
        Pageable validated = PageableValidator.validate(pageable, RECORD_SORT_FIELDS, RECORD_DEFAULT_SORT);
        String cleanQuery = query != null && !query.isBlank() ? query.trim().toLowerCase(Locale.ROOT) : null;
        Specification<ReceivingRecord> spec = (root, cq, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (receivingType != null) {
                predicates.add(cb.equal(root.get("receivingType"), receivingType));
            }
            if (cleanQuery != null) {
                String pattern = "%" + cleanQuery + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("receivingReference")), pattern),
                        cb.like(cb.lower(cb.coalesce(root.get("sourceName"), "")), pattern)));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };
        return PageResponse.from(receivingRecordRepository.findAll(spec, validated)
                .map(rec -> ReceivingRecordResponse.from(rec, List.of())));
    }

    @Transactional(readOnly = true)
    public ReceivingRecordResponse getRecord(Long id) {
        ReceivingRecord record = requireReceivingRecord(id);
        List<ReceivedItem> rawItems = receivedItemRepository.findByReceivingRecordIdOrderByIdAsc(id);
        Map<Long, Long> countMap = loadRegisteredAssetCounts(rawItems);
        List<ReceivedItemResponse> items = rawItems.stream()
                .map(item -> ReceivedItemResponse.from(item, resolveRegisteredCount(item, countMap)))
                .toList();
        return ReceivingRecordResponse.from(record, items);
    }

    @Transactional(readOnly = true)
    public PageResponse<ReceivedItemResponse> searchItems(
            Long receivingRecordId,
            VerificationStatus verificationStatus,
            QualificationStatus qualificationStatus,
            String query,
            Pageable pageable) {
        return searchItems(receivingRecordId, null, verificationStatus, qualificationStatus, query, pageable);
    }

    @Transactional(readOnly = true)
    public PageResponse<ReceivedItemResponse> searchItems(
            Long receivingRecordId,
            ReceivedItemType itemType,
            VerificationStatus verificationStatus,
            QualificationStatus qualificationStatus,
            String query,
            Pageable pageable) {
        Pageable validated = PageableValidator.validate(pageable, ITEM_SORT_FIELDS, ITEM_DEFAULT_SORT);
        String cleanQuery = query != null && !query.isBlank() ? query.trim().toLowerCase(Locale.ROOT) : null;
        Specification<ReceivedItem> spec = (root, cq, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (receivingRecordId != null) {
                predicates.add(cb.equal(root.get("receivingRecord").get("id"), receivingRecordId));
            }
            if (itemType != null) {
                predicates.add(cb.equal(root.get("itemType"), itemType));
            }
            if (verificationStatus != null) {
                predicates.add(cb.equal(root.get("verificationStatus"), verificationStatus));
            }
            if (qualificationStatus != null) {
                predicates.add(cb.equal(root.get("qualificationStatus"), qualificationStatus));
            }
            if (cleanQuery != null) {
                predicates.add(cb.like(cb.lower(root.get("itemName")), "%" + cleanQuery + "%"));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };
        var pageResult = receivedItemRepository.findAll(spec, validated);
        Map<Long, Long> countMap = loadRegisteredAssetCounts(pageResult.getContent());
        return PageResponse.from(pageResult
                .map(item -> ReceivedItemResponse.from(item, resolveRegisteredCount(item, countMap))));
    }

    @Transactional(readOnly = true)
    public ReceivedItemResponse getItem(Long id) {
        ReceivedItem item = requireReceivedItem(id);
        long count = assetRepository != null
                ? assetRepository.countByReceivedItemId(item.getId())
                : (item.getQualifiedAssetId() != null ? 1L : 0L);
        return ReceivedItemResponse.from(item, count);
    }

    private Map<Long, Long> loadRegisteredAssetCounts(List<ReceivedItem> items) {
        if (assetRepository == null || items == null || items.isEmpty()) {
            return Map.of();
        }
        List<Long> ids = items.stream()
                .map(ReceivedItem::getId)
                .filter(java.util.Objects::nonNull)
                .toList();
        if (ids.isEmpty()) {
            return Map.of();
        }
        Map<Long, Long> counts = new HashMap<>();
        for (Object[] row : assetRepository.countGroupedByReceivedItemIds(ids)) {
            if (row != null && row.length >= 2 && row[0] instanceof Long id && row[1] instanceof Number cnt) {
                counts.put(id, cnt.longValue());
            }
        }
        return counts;
    }

    private long resolveRegisteredCount(ReceivedItem item, Map<Long, Long> countMap) {
        if (assetRepository == null) {
            return item.getQualifiedAssetId() != null ? 1L : 0L;
        }
        return countMap.getOrDefault(item.getId(), 0L);
    }

    @Transactional
    public ReceivedItemResponse verifyItem(Long itemId, VerifyReceivedItemRequest request, String actorSubjectId) {
        if (request.outcome() == VerificationStatus.PENDING) {
            throw new BusinessRuleException(
                    ErrorCode.VALIDATION_ERROR.name(),
                    HttpStatus.BAD_REQUEST,
                    "Verification outcome must be VERIFIED or REJECTED.");
        }
        if (request.outcome() == VerificationStatus.REJECTED
                && (request.notes() == null || request.notes().isBlank())) {
            throw new BusinessRuleException(
                    "VERIFICATION_NOTES_REQUIRED",
                    HttpStatus.BAD_REQUEST,
                    "Rejection notes are required when rejecting a received item.");
        }

        ReceivedItem item = requireReceivedItem(itemId);
        if (item.getVerificationStatus() != VerificationStatus.PENDING) {
            throw new ResourceConflictException(
                    "ITEM_ALREADY_VERIFIED",
                    "Received item has already been verified or rejected.");
        }

        item.verify(request.outcome(), request.notes(), actorSubjectId);
        if (request.outcome() == VerificationStatus.REJECTED) {
            item.qualify(QualificationStatus.REJECTED, request.notes(), actorSubjectId);
        }
        ReceivedItem saved = receivedItemRepository.saveAndFlush(item);

        auditPublisher.publish("RECEIVED_ITEM", saved.getId(), "VERIFY_RECEIVED_ITEM",
                Map.of("outcome", request.outcome().name()));
        return ReceivedItemResponse.from(saved);
    }

    @Transactional
    public ReceivedItemResponse qualifyItem(Long itemId, QualifyReceivedItemRequest request, String actorSubjectId) {
        if (request.outcome() == QualificationStatus.PENDING) {
            throw new BusinessRuleException(
                    ErrorCode.VALIDATION_ERROR.name(),
                    HttpStatus.BAD_REQUEST,
                    "Qualification outcome must be FIXED_ASSET, INVENTORY_ITEM, SOFTWARE_LICENSE, or REJECTED.");
        }
        if (request.outcome() == QualificationStatus.REJECTED
                && (request.notes() == null || request.notes().isBlank())) {
            throw new BusinessRuleException(
                    "QUALIFICATION_NOTES_REQUIRED",
                    HttpStatus.BAD_REQUEST,
                    "Qualification rejection notes are required.");
        }

        ReceivedItem item = requireReceivedItem(itemId);
        if (item.getVerificationStatus() != VerificationStatus.VERIFIED) {
            throw new ResourceConflictException(
                    "ITEM_NOT_VERIFIED",
                    "Received item must be VERIFIED before qualification.");
        }
        if (item.getQualificationStatus() != QualificationStatus.PENDING) {
            throw new ResourceConflictException(
                    "ITEM_ALREADY_QUALIFIED",
                    "Received item has already been qualified as " + item.getQualificationStatus() + ".");
        }
        if (request.outcome() == QualificationStatus.SOFTWARE_LICENSE
                && item.getItemType() != ReceivedItemType.SOFTWARE) {
            throw new BusinessRuleException(
                    "SOFTWARE_ITEM_TYPE_REQUIRED",
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "Only received items with itemType SOFTWARE can be qualified as SOFTWARE_LICENSE.");
        }
        if (request.outcome() == QualificationStatus.FIXED_ASSET
                && item.getItemType() == ReceivedItemType.SOFTWARE) {
            throw new BusinessRuleException(
                    "HARDWARE_ITEM_TYPE_REQUIRED",
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "Software intake items must be qualified as SOFTWARE_LICENSE or REJECTED, not FIXED_ASSET.");
        }

        item.qualify(request.outcome(), request.notes(), actorSubjectId);
        ReceivedItem saved = receivedItemRepository.saveAndFlush(item);

        auditPublisher.publish("RECEIVED_ITEM", saved.getId(), "QUALIFY_RECEIVED_ITEM",
                Map.of("outcome", request.outcome().name()));
        return ReceivedItemResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public ReceivingRecord requireReceivingRecord(Long id) {
        return receivingRecordRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Receiving record not found: " + id));
    }

    @Transactional(readOnly = true)
    public ReceivedItem requireReceivedItem(Long id) {
        return receivedItemRepository.findWithRecordById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Received item not found: " + id));
    }
}

