package com.asseterp.asset.audit;

import com.asseterp.asset.transfer.domain.AssetTransferRequest;
import com.asseterp.asset.transfer.persistence.AssetTransferRequestRepository;
import com.asseterp.common.api.ApiResponse;
import com.asseterp.common.audit.AuditOutboxStatus;
import com.asseterp.common.audit.OutboxEventCategory;
import com.asseterp.common.error.ResourceNotFoundException;
import com.asseterp.common.logging.CorrelationIdHolder;
import com.asseterp.common.pagination.PageResponse;
import jakarta.persistence.criteria.Predicate;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/audit-outbox")
public class AuditOutboxController {

    private final AuditOutboxEventRepository repository;
    private AssetTransferRequestRepository transferRepository;
    private AuditPublisher auditPublisher;

    @Autowired(required = false)
    public void setReconciliationDependencies(
            AssetTransferRequestRepository transferRepository,
            AuditPublisher auditPublisher) {
        this.transferRepository = transferRepository;
        this.auditPublisher = auditPublisher;
    }

    public AuditOutboxController(AuditOutboxEventRepository repository) {
        this.repository = repository;
    }

    @GetMapping("/summary")
    @PreAuthorize("@authz.hasPermission(authentication, 'AUDIT_LOGS_VIEW')")
    public ApiResponse<OutboxSummary> summary() {
        return ApiResponse.ok(
                "Audit outbox summary retrieved",
                new OutboxSummary(
                        "asset-service",
                        repository.countByStatus(AuditOutboxStatus.PENDING),
                        repository.countByStatus(AuditOutboxStatus.DELIVERED),
                        repository.countByStatus(AuditOutboxStatus.FAILED)),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/events")
    @PreAuthorize("@authz.hasPermission(authentication, 'AUDIT_LOGS_VIEW')")
    public ApiResponse<PageResponse<OutboxEventView>> list(
            @RequestParam(required = false) AuditOutboxStatus status,
            @RequestParam(required = false) OutboxEventCategory eventCategory,
            @RequestParam(required = false) String destinationService,
            Pageable pageable) {
        Pageable sorted = PageRequest.of(
                pageable.getPageNumber(),
                pageable.getPageSize(),
                Sort.by(Sort.Direction.DESC, "createdAt").and(Sort.by(Sort.Direction.DESC, "id")));
        Specification<AuditOutboxEvent> spec = (root, cq, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (status != null) predicates.add(cb.equal(root.get("status"), status));
            if (eventCategory != null) predicates.add(cb.equal(root.get("eventCategory"), eventCategory));
            if (destinationService != null && !destinationService.isBlank()) {
                predicates.add(cb.equal(root.get("destinationService"), destinationService.trim()));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };
        Page<AuditOutboxEvent> page = repository.findAll(spec, sorted);
        return ApiResponse.ok(
                "Audit outbox events retrieved",
                PageResponse.from(page.map(OutboxEventView::from)),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/reconciliation")
    @PreAuthorize("@authz.hasPermission(authentication, 'AUDIT_LOGS_VIEW')")
    @Transactional(readOnly = true)
    public ApiResponse<ReconciliationView> reconciliation() {
        List<FailedTransferSyncView> failedTransfers = transferRepository != null
                ? transferRepository.findByComplianceSyncStatusOrderByIdAsc("FAILED").stream()
                        .map(t -> new FailedTransferSyncView(
                                t.getId(),
                                t.getTransferReference(),
                                t.getAsset().getId(),
                                t.getAsset().getAssetTag(),
                                t.getComplianceSyncStatus(),
                                t.getComplianceSyncError()))
                        .toList()
                : List.of();
        return ApiResponse.ok(
                "Outbox reconciliation report retrieved",
                new ReconciliationView(
                        "asset-service",
                        repository.countByStatus(AuditOutboxStatus.PENDING),
                        repository.countByStatus(AuditOutboxStatus.FAILED),
                        repository.countByStatusAndNextAttemptAtLessThanEqual(AuditOutboxStatus.PENDING, Instant.now()),
                        repository.countByStatusAndEventCategory(AuditOutboxStatus.PENDING, OutboxEventCategory.DOMAIN),
                        repository.countByStatusAndEventCategory(AuditOutboxStatus.FAILED, OutboxEventCategory.DOMAIN),
                        failedTransfers),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/reconciliation/transfers/{transferId}/resync")
    @PreAuthorize("hasRole('SYSTEM_ADMIN')")
    @Transactional
    public ApiResponse<Map<String, Object>> resyncTransferCompliance(@PathVariable Long transferId) {
        if (transferRepository == null || auditPublisher == null) {
            throw new IllegalStateException("Transfer reconciliation dependencies not configured");
        }
        AssetTransferRequest transfer = transferRepository.findWithDetailsById(transferId)
                .orElseThrow(() -> new ResourceNotFoundException("Transfer request not found: " + transferId));
        String eventId = auditPublisher.publishDomainEvent(
                "asset-service",
                "ASSET_TRANSFER",
                transfer.getId(),
                transfer.getTransferReference(),
                "ASSET_TRANSFER_COMPLIANCE_SYNC",
                Map.of(
                        "transferId", transfer.getId(),
                        "transferReference", transfer.getTransferReference(),
                        "assetId", transfer.getAsset().getId(),
                        "assetTag", transfer.getAsset().getAssetTag()));
        return ApiResponse.ok(
                "Transfer compliance synchronization event queued",
                Map.of(
                        "eventId", eventId,
                        "transferId", transfer.getId(),
                        "transferReference", transfer.getTransferReference()),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/events/{id}/retry")
    @PreAuthorize("hasRole('SYSTEM_ADMIN')")
    @Transactional
    public ApiResponse<OutboxEventView> retry(@PathVariable Long id) {
        AuditOutboxEvent event = repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Audit outbox event not found: " + id));
        event.scheduleImmediateRetry(Instant.now());
        return ApiResponse.ok(
                "Audit outbox event scheduled for retry",
                OutboxEventView.from(repository.save(event)),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    public record OutboxSummary(String serviceName, long pending, long delivered, long failed) {
    }

    public record FailedTransferSyncView(
            Long transferId,
            String transferReference,
            Long assetId,
            String assetTag,
            String complianceSyncStatus,
            String complianceSyncError) {
    }

    public record ReconciliationView(
            String serviceName,
            long pending,
            long failed,
            long overduePending,
            long pendingDomainEvents,
            long failedDomainEvents,
            List<FailedTransferSyncView> failedComplianceTransfers) {
    }

    public record OutboxEventView(
            Long id,
            String eventId,
            String serviceName,
            OutboxEventCategory eventCategory,
            String destinationService,
            String entityType,
            String entityId,
            String businessReference,
            String action,
            String correlationId,
            AuditOutboxStatus status,
            int attemptCount,
            Instant nextAttemptAt,
            Instant lastAttemptAt,
            String lastError,
            Instant createdAt,
            Instant deliveredAt) {
        public static OutboxEventView from(AuditOutboxEvent e) {
            return new OutboxEventView(
                    e.getId(), e.getEventId(), e.getServiceName(), e.getEventCategory(),
                    e.getDestinationService(), e.getEntityType(),
                    e.getEntityId(), e.getBusinessReference(), e.getAction(), e.getCorrelationId(),
                    e.getStatus(), e.getAttemptCount(), e.getNextAttemptAt(), e.getLastAttemptAt(),
                    e.getLastError(), e.getCreatedAt(), e.getDeliveredAt());
        }
    }
}

