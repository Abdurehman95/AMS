package com.asseterp.maintenance.audit;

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
@RequestMapping("/api/v1/maintenance/audit-outbox")
public class AuditOutboxController {

    private final AuditOutboxEventRepository repository;

    public AuditOutboxController(AuditOutboxEventRepository repository) {
        this.repository = repository;
    }

    @GetMapping("/summary")
    @PreAuthorize("@authz.hasPermission(authentication, 'AUDIT_LOGS_VIEW')")
    public ApiResponse<OutboxSummary> summary() {
        return ApiResponse.ok(
                "Maintenance audit outbox summary retrieved",
                new OutboxSummary(
                        "maintenance-service",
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
                "Maintenance audit outbox events retrieved",
                PageResponse.from(page.map(OutboxEventView::from)),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/reconciliation")
    @PreAuthorize("@authz.hasPermission(authentication, 'AUDIT_LOGS_VIEW')")
    @Transactional(readOnly = true)
    public ApiResponse<ReconciliationView> reconciliation() {
        return ApiResponse.ok(
                "Maintenance outbox reconciliation report retrieved",
                new ReconciliationView(
                        "maintenance-service",
                        repository.countByStatus(AuditOutboxStatus.PENDING),
                        repository.countByStatus(AuditOutboxStatus.FAILED),
                        repository.countByStatusAndNextAttemptAtLessThanEqual(AuditOutboxStatus.PENDING, Instant.now()),
                        repository.countByStatusAndEventCategory(AuditOutboxStatus.PENDING, OutboxEventCategory.DOMAIN),
                        repository.countByStatusAndEventCategory(AuditOutboxStatus.FAILED, OutboxEventCategory.DOMAIN)),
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

    public record ReconciliationView(
            String serviceName,
            long pending,
            long failed,
            long overduePending,
            long pendingDomainEvents,
            long failedDomainEvents) {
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

