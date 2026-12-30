package com.asseterp.asset.audit;

import com.asseterp.common.audit.AuditOutboxBackoff;
import com.asseterp.common.audit.AuditOutboxStatus;
import com.asseterp.common.audit.InternalAuditAuth;
import com.asseterp.common.audit.OutboxEventCategory;
import com.asseterp.common.logging.CorrelationIdHolder;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import java.time.Instant;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.client.RestClient;

/**
 * Multi-instance safe transactional outbox publisher using PostgreSQL FOR UPDATE SKIP LOCKED
 * with visibility leases, exponential backoff (2s, 4s, 8s, 16s...), optional jitter, and
 * routing for both AUDIT (reporting-service) and DOMAIN (asset-service inbox) events.
 */
@Component
public class AuditOutboxRelay {

    private static final Logger log = LoggerFactory.getLogger(AuditOutboxRelay.class);
    private static final String CLAIM_SQL = """
            WITH claimed AS (
                SELECT id
                FROM audit_outbox_events
                WHERE status = 'PENDING'
                  AND next_attempt_at <= :now
                ORDER BY next_attempt_at ASC, id ASC
                LIMIT :batchSize
                FOR UPDATE SKIP LOCKED
            )
            UPDATE audit_outbox_events o
            SET next_attempt_at = :leaseUntil,
                last_attempt_at = :now,
                updated_at = :now
            FROM claimed
            WHERE o.id = claimed.id
            RETURNING o.*
            """;

    private final AuditOutboxEventRepository outboxRepository;
    private final RestClient restClient;
    private final String reportingServiceUrl;
    private final String internalAuditToken;
    private final int maxAttempts;

    @PersistenceContext
    private EntityManager entityManager;

    private TransactionTemplate txTemplate;
    private DomainEventInboxService domainEventInboxService;
    private int batchSize = 50;
    private long leaseSeconds = 60L;
    private long baseDelaySeconds = AuditOutboxBackoff.DEFAULT_BASE_SECONDS;
    private long maxDelaySeconds = AuditOutboxBackoff.DEFAULT_MAX_SECONDS;
    private boolean jitterEnabled = true;

    public AuditOutboxRelay(
            AuditOutboxEventRepository outboxRepository,
            RestClient.Builder restClientBuilder,
            @Value("${asseterp.integration.reporting-service-url:http://localhost:8083}") String reportingServiceUrl,
            @Value("${asseterp.audit.internal-token:}") String internalAuditToken,
            @Value("${asseterp.audit.outbox.max-attempts:10}") int maxAttempts) {
        this.outboxRepository = outboxRepository;
        this.restClient = restClientBuilder.build();
        this.reportingServiceUrl = reportingServiceUrl;
        this.internalAuditToken = internalAuditToken;
        this.maxAttempts = maxAttempts;
    }

    @Autowired(required = false)
    public void setTransactionManager(PlatformTransactionManager transactionManager) {
        if (transactionManager != null) {
            this.txTemplate = new TransactionTemplate(transactionManager);
        }
    }

    @Autowired(required = false)
    public void setDomainEventInboxService(DomainEventInboxService domainEventInboxService) {
        this.domainEventInboxService = domainEventInboxService;
    }

    @Autowired(required = false)
    public void configureRetry(
            @Value("${asseterp.audit.outbox.batch-size:50}") int batchSize,
            @Value("${asseterp.audit.outbox.lease-seconds:60}") long leaseSeconds,
            @Value("${asseterp.audit.outbox.base-delay-seconds:2}") long baseDelaySeconds,
            @Value("${asseterp.audit.outbox.max-delay-seconds:1800}") long maxDelaySeconds,
            @Value("${asseterp.audit.outbox.jitter-enabled:true}") boolean jitterEnabled) {
        this.batchSize = Math.max(1, batchSize);
        this.leaseSeconds = Math.max(5L, leaseSeconds);
        this.baseDelaySeconds = Math.max(1L, baseDelaySeconds);
        this.maxDelaySeconds = Math.max(this.baseDelaySeconds, maxDelaySeconds);
        this.jitterEnabled = jitterEnabled;
    }

    @Scheduled(
            fixedDelayString = "${asseterp.audit.outbox.poll-ms:5000}",
            initialDelayString = "${asseterp.audit.outbox.initial-delay-ms:5000}")
    public int dispatchPendingBatch() {
        List<AuditOutboxEvent> batch = claimPendingBatch(Instant.now());
        int delivered = 0;
        for (AuditOutboxEvent event : batch) {
            if (deliverAndPersist(event, Instant.now())) {
                delivered++;
            }
        }
        return delivered;
    }

    @SuppressWarnings("unchecked")
    public List<AuditOutboxEvent> claimPendingBatch(Instant now) {
        if (txTemplate == null || entityManager == null) {
            return outboxRepository
                    .findTop50ByStatusAndNextAttemptAtLessThanEqualOrderByNextAttemptAtAscIdAsc(
                            AuditOutboxStatus.PENDING, now);
        }
        Instant leaseUntil = now.plusSeconds(leaseSeconds);
        List<AuditOutboxEvent> claimed = txTemplate.execute(status -> entityManager
                .createNativeQuery(CLAIM_SQL, AuditOutboxEvent.class)
                .setParameter("now", now)
                .setParameter("leaseUntil", leaseUntil)
                .setParameter("batchSize", batchSize)
                .getResultList());
        return claimed != null ? claimed : List.of();
    }

    private boolean deliverAndPersist(AuditOutboxEvent event, Instant now) {
        boolean isAudit = event.getEventCategory() == null || event.getEventCategory() == OutboxEventCategory.AUDIT;
        if (isAudit && (internalAuditToken == null || internalAuditToken.isBlank())) {
            // Release lease immediately so audit events remain ready when token is configured
            if (txTemplate != null) {
                txTemplate.executeWithoutResult(s -> {
                    event.scheduleImmediateRetry(now);
                    outboxRepository.save(event);
                });
            }
            log.debug("Audit outbox relay paused for eventId={} (INTERNAL_AUDIT_TOKEN not configured)", event.getEventId());
            return false;
        }
        boolean success = deliverSingle(event, now);
        if (txTemplate != null) {
            txTemplate.executeWithoutResult(s -> outboxRepository.save(event));
        }
        return success;
    }

    public boolean deliverSingle(AuditOutboxEvent event, Instant now) {
        try {
            if (event.getEventCategory() == OutboxEventCategory.DOMAIN
                    && "asset-service".equals(event.getDestinationService())) {
                if (domainEventInboxService == null) {
                    throw new IllegalStateException("DomainEventInboxService not configured");
                }
                if ("ASSET_TRANSFER_COMPLIANCE_SYNC".equals(event.getAction())) {
                    domainEventInboxService.processTransferComplianceSync(event.getEventId(), event.getPayload());
                } else {
                    throw new IllegalArgumentException("Unsupported local domain event action: " + event.getAction());
                }
            } else {
                restClient.post()
                        .uri(reportingServiceUrl + "/internal/v1/audit/events")
                        .header(InternalAuditAuth.HEADER_NAME, internalAuditToken)
                        .header(CorrelationIdHolder.HEADER_NAME,
                                event.getCorrelationId() != null ? event.getCorrelationId() : event.getEventId())
                        .contentType(MediaType.APPLICATION_JSON)
                        .body(event.getPayload())
                        .retrieve()
                        .toBodilessEntity();
            }
            event.markDelivered(Instant.now());
            if (txTemplate == null) {
                outboxRepository.save(event);
            }
            return true;
        } catch (Exception ex) {
            int nextCount = event.getAttemptCount() + 1;
            Instant nextAt = AuditOutboxBackoff.nextAttemptAt(
                    now, nextCount, baseDelaySeconds, maxDelaySeconds, jitterEnabled);
            event.recordFailure(now, nextAt, AuditOutboxBackoff.truncateError(ex), maxAttempts);
            if (txTemplate == null) {
                outboxRepository.save(event);
            }
            if (event.getStatus() == AuditOutboxStatus.FAILED) {
                log.error("Outbox event marked FAILED after {} attempts eventId={} category={} dest={} action={} error={}",
                        event.getAttemptCount(), event.getEventId(), event.getEventCategory(),
                        event.getDestinationService(), event.getAction(), event.getLastError());
            } else {
                log.warn("Outbox delivery deferred eventId={} dest={} attempt={}/{} nextAttemptAt={} error={}",
                        event.getEventId(), event.getDestinationService(), event.getAttemptCount(),
                        maxAttempts, nextAt, event.getLastError());
            }
            return false;
        }
    }
}

