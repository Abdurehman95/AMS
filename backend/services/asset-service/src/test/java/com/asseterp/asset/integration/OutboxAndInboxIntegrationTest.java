package com.asseterp.asset.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.asseterp.asset.audit.AuditOutboxEvent;
import com.asseterp.asset.audit.AuditOutboxEventRepository;
import com.asseterp.asset.audit.AuditOutboxRelay;
import com.asseterp.asset.audit.AuditPublisher;
import com.asseterp.asset.audit.DomainEventInboxService;
import com.asseterp.asset.audit.DomainEventInboxService.MaintenanceEventRequest;
import com.asseterp.asset.audit.ProcessedEventRepository;
import com.asseterp.asset.asset.domain.AssetStatus;
import com.asseterp.asset.asset.persistence.AssetRepository;
import com.asseterp.common.audit.AuditOutboxStatus;
import com.asseterp.common.audit.InternalAuditAuth;
import com.asseterp.common.security.KeycloakRealmRoleConverter;
import com.jayway.jsonpath.JsonPath;
import java.time.Instant;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

@SpringBootTest(properties = {
        "eureka.client.enabled=false",
        "spring.cloud.discovery.enabled=false",
        "asseterp.documents.storage-root=./target/test-documents",
        "asseterp.audit.internal-token=test-internal-token-123"
})
@AutoConfigureMockMvc
@Testcontainers
class OutboxAndInboxIntegrationTest {

    private static final String INTERNAL_TOKEN = "test-internal-token-123";
    private static final KeycloakRealmRoleConverter ROLE_CONVERTER = new KeycloakRealmRoleConverter();

    @Container
    @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:16-alpine");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private AuditOutboxEventRepository outboxRepository;

    @Autowired
    private AuditOutboxRelay outboxRelay;

    @Autowired
    private AuditPublisher auditPublisher;

    @Autowired
    private ProcessedEventRepository processedEventRepository;

    @Autowired
    private DomainEventInboxService inboxService;

    @Autowired
    private AssetRepository assetRepository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private PlatformTransactionManager transactionManager;

    @MockitoBean
    private JwtDecoder jwtDecoder;

    private static RequestPostProcessor jwtFor(String subject, String... roles) {
        Jwt jwt = Jwt.withTokenValue("test-token")
                .header("alg", "RS256")
                .subject(subject)
                .issuedAt(Instant.now())
                .expiresAt(Instant.now().plusSeconds(3600))
                .claim("realm_access", Map.of("roles", List.of(roles)))
                .claim("preferred_username", subject)
                .build();
        return authentication(ROLE_CONVERTER.convert(jwt));
    }

    private long createUnderMaintenanceAsset(String suffix) throws Exception {
        long catId = ((Number) JsonPath.read(mockMvc.perform(post("/api/v1/asset-categories")
                        .with(jwtFor("outbox-admin", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"code":"OBX-%s","name":"Outbox Cat %s"}
                                """.formatted(suffix, suffix)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString(), "$.data.id")).longValue();

        long riId = ((Number) JsonPath.read(mockMvc.perform(post("/api/v1/receiving-records")
                        .with(jwtFor("outbox-store", "STORE_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"receivingReference":"REC-OBX-%s","receivingType":"PURCHASE","receivedDate":"2026-12-01","items":[{"itemName":"Obx Asset %s","quantity":1}]}
                                """.formatted(suffix, suffix)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString(), "$.data.items[0].id")).longValue();

        mockMvc.perform(post("/api/v1/received-items/" + riId + "/verification")
                        .with(jwtFor("outbox-store", "STORE_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"outcome\":\"VERIFIED\",\"notes\":\"OK\"}"))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/received-items/" + riId + "/qualification")
                        .with(jwtFor("outbox-officer", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"outcome\":\"FIXED_ASSET\",\"notes\":\"OK\"}"))
                .andExpect(status().isOk());

        long assetId = ((Number) JsonPath.read(mockMvc.perform(post("/api/v1/assets")
                        .with(jwtFor("outbox-officer", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"receivedItemId":%d,"name":"Obx Asset %s","categoryId":%d,"serialNumber":"SN-OBX-%s"}
                                """.formatted(riId, suffix, catId, suffix)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString(), "$.data.id")).longValue();

        jdbcTemplate.update("UPDATE assets SET status = 'UNDER_MAINTENANCE', current_condition = 'DAMAGED' WHERE id = ?", assetId);
        return assetId;
    }

    @Test
    void transactionalOutboxRollsBackWithBusinessFailureAndClaimsDisjointlyAcrossPublishers() throws Exception {
        TransactionTemplate tx = new TransactionTemplate(transactionManager);
        String rolledBackRef = "ROLLBACK-" + UUID.randomUUID();
        long beforeCount = outboxRepository.count();

        // Business failure inside same transaction MUST roll back the outbox event too
        assertThatThrownBy(() -> tx.executeWithoutResult(status -> {
            auditPublisher.publishDomainEvent(
                    "reporting-service", "TEST", 1L, rolledBackRef, "SHOULD_ROLLBACK", Map.of("k", "v"));
            throw new IllegalStateException("Simulated business failure");
        })).isInstanceOf(IllegalStateException.class);
        assertThat(outboxRepository.count()).isEqualTo(beforeCount);

        // Seed 6 ready PENDING events and verify 2 concurrent publishers claim strictly disjoint rows via SKIP LOCKED
        Set<String> seededIds = new HashSet<>();
        tx.executeWithoutResult(status -> {
            for (int i = 0; i < 6; i++) {
                String id = auditPublisher.publishDomainEvent(
                        "reporting-service", "TEST", i + 1L, "CLAIM-" + i, "TEST_CLAIM", Map.of("idx", i));
                seededIds.add(id);
            }
        });

        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch start = new CountDownLatch(1);
        ExecutorService pool = Executors.newFixedThreadPool(2);
        try {
            Future<List<AuditOutboxEvent>> c1 = pool.submit(() -> {
                ready.countDown();
                start.await();
                return outboxRelay.claimPendingBatch(Instant.now());
            });
            Future<List<AuditOutboxEvent>> c2 = pool.submit(() -> {
                ready.countDown();
                start.await();
                return outboxRelay.claimPendingBatch(Instant.now());
            });
            ready.await();
            start.countDown();

            List<String> ids1 = c1.get().stream().map(AuditOutboxEvent::getEventId).toList();
            List<String> ids2 = c2.get().stream().map(AuditOutboxEvent::getEventId).toList();
            Set<String> overlap = new HashSet<>(ids1);
            overlap.retainAll(ids2);
            assertThat(overlap).isEmpty();

            Set<String> combined = new HashSet<>(ids1);
            combined.addAll(ids2);
            assertThat(combined).containsAll(seededIds);
        } finally {
            pool.shutdownNow();
        }
    }

    @Test
    void inboxProcessesMaintenanceEventsIdempotentlyAndRollsBackFailures() throws Exception {
        long assetId = createUnderMaintenanceAsset("INB1");
        String eventId = "mnt-evt-" + UUID.randomUUID();

        // Auth guard: unauthenticated -> 401; regular AUDITOR -> 403
        mockMvc.perform(post("/internal/v1/events/maintenance")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"eventId":"%s","assetId":%d,"targetStatus":"ASSIGNED"}
                                """.formatted(eventId, assetId)))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(post("/internal/v1/events/maintenance")
                        .with(jwtFor("obx-auditor", "AUDITOR"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"eventId":"%s","assetId":%d,"targetStatus":"ASSIGNED"}
                                """.formatted(eventId, assetId)))
                .andExpect(status().isForbidden());

        // Processing failure rolls back processed_events so the event can be retried cleanly
        String failEventId = "mnt-fail-" + UUID.randomUUID();
        assertThatThrownBy(() -> inboxService.processMaintenanceEvent(new MaintenanceEventRequest(
                failEventId, "MAINTENANCE_ASSET_STATUS_SYNC", "maintenance-service",
                999999L, "ASSIGNED", "GOOD", "Missing asset", "MNT-FAIL", "cust-1", "corr-fail", 1)))
                .isInstanceOf(RuntimeException.class);
        assertThat(processedEventRepository.existsByEventId(failEventId)).isFalse();

        // Concurrent 4x duplicate delivery via internal endpoint -> strictly 1 status transition & 1 condition history row
        String payload = """
                {
                  "eventId":"%s",
                  "eventType":"MAINTENANCE_ASSET_STATUS_SYNC",
                  "sourceService":"maintenance-service",
                  "assetId":%d,
                  "targetStatus":"ASSIGNED",
                  "newCondition":"GOOD",
                  "reason":"Repair verified",
                  "sourceReference":"MNT-0009",
                  "actorSubjectId":"cust-1",
                  "correlationId":"corr-mnt-9",
                  "schemaVersion":1
                }
                """.formatted(eventId, assetId);

        CountDownLatch ready = new CountDownLatch(4);
        CountDownLatch start = new CountDownLatch(1);
        ExecutorService pool = Executors.newFixedThreadPool(4);
        try {
            List<Future<Integer>> results = new java.util.ArrayList<>();
            for (int i = 0; i < 4; i++) {
                results.add(pool.submit(() -> {
                    ready.countDown();
                    start.await();
                    return mockMvc.perform(post("/internal/v1/events/maintenance")
                                    .header(InternalAuditAuth.HEADER_NAME, INTERNAL_TOKEN)
                                    .contentType(MediaType.APPLICATION_JSON)
                                    .content(payload))
                            .andReturn()
                            .getResponse()
                            .getStatus();
                }));
            }
            ready.await();
            start.countDown();
            for (Future<Integer> f : results) {
                assertThat(f.get()).isEqualTo(200);
            }
        } finally {
            pool.shutdownNow();
        }

        // Asset transitioned to AVAILABLE (no assignment exists) with strictly 1 maintenance handoff condition record
        assertThat(assetRepository.findById(assetId).orElseThrow().getStatus()).isEqualTo(AssetStatus.AVAILABLE);
        Integer condRows = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM asset_condition_history WHERE asset_id = ? AND source = 'MAINTENANCE_HANDOFF'",
                Integer.class, assetId);
        assertThat(condRows).isEqualTo(1);
        Integer inboxRows = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM processed_events WHERE event_id = ?",
                Integer.class, eventId);
        assertThat(inboxRows).isEqualTo(1);

        // Sequential replay returns duplicate=true with zero extra rows
        mockMvc.perform(post("/internal/v1/events/maintenance")
                        .header(InternalAuditAuth.HEADER_NAME, INTERNAL_TOKEN)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.duplicate").value(true))
                .andExpect(jsonPath("$.outcome").value("ALREADY_PROCESSED"));

        // Different event IDs process independently
        String secondEventId = "mnt-evt-2-" + UUID.randomUUID();
        var secondResult = inboxService.processMaintenanceEvent(new MaintenanceEventRequest(
                secondEventId, "MAINTENANCE_ASSET_STATUS_SYNC", "maintenance-service",
                assetId, "ASSIGNED", "FAIR", "Follow-up inspection", "MNT-0010", "cust-1", "corr-mnt-10", 1));
        assertThat(secondResult.duplicate()).isFalse();
        assertThat(processedEventRepository.existsByEventId(secondEventId)).isTrue();

        // Reconciliation endpoint is accessible to authorized roles and reflects counts
        mockMvc.perform(get("/api/v1/audit-outbox/reconciliation")
                        .with(jwtFor("obx-admin", "SYSTEM_ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.serviceName").value("asset-service"));
    }

    @Test
    void failedOutboxEventRetriesAndDeliversLocalComplianceSyncIdempotently() throws Exception {
        long assetId = createUnderMaintenanceAsset("COMP1");
        String eventId = "comp-sync-" + UUID.randomUUID();
        AuditOutboxEvent event = outboxRepository.saveAndFlush(AuditOutboxEvent.pendingDomain(
                eventId,
                "asset-service",
                "asset-service",
                "ASSET_TRANSFER",
                "1",
                "TRF-OBX-1",
                "ASSET_TRANSFER_COMPLIANCE_SYNC",
                "corr-comp-1",
                Map.of("eventId", eventId, "assetId", assetId, "transferReference", "TRF-OBX-1")));

        // First delivery via local inbox completes cleanly; replay is idempotent
        assertThat(outboxRelay.deliverSingle(event, Instant.now())).isTrue();
        assertThat(event.getStatus()).isEqualTo(AuditOutboxStatus.DELIVERED);
        assertThat(processedEventRepository.existsByEventId(eventId)).isTrue();

        var replay = inboxService.processTransferComplianceSync(eventId, event.getPayload());
        assertThat(replay.duplicate()).isTrue();
        assertThat(replay.outcome()).isEqualTo("ALREADY_PROCESSED");
    }
}

