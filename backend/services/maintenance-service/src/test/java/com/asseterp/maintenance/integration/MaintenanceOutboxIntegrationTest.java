package com.asseterp.maintenance.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.asseterp.common.audit.AuditOutboxStatus;
import com.asseterp.common.security.KeycloakRealmRoleConverter;
import com.asseterp.maintenance.audit.AuditOutboxEvent;
import com.asseterp.maintenance.audit.AuditOutboxEventRepository;
import com.asseterp.maintenance.audit.AuditOutboxRelay;
import com.asseterp.maintenance.audit.AuditPublisher;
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
        "asseterp.audit.internal-token=mnt-outbox-test-token",
        "asseterp.security.rbac.allow-default-fallback=true",
        "asseterp.integration.asset-service-url=http://127.0.0.1:19999",
        "asseterp.integration.reporting-service-url=http://127.0.0.1:19998"
})
@AutoConfigureMockMvc
@Testcontainers
class MaintenanceOutboxIntegrationTest {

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

    @Test
    void rollbackSkipLockedClaimOutageRetryAndReconciliationWorkAgainstPostgres() throws Exception {
        TransactionTemplate tx = new TransactionTemplate(transactionManager);
        long before = outboxRepository.count();

        // Rollback removes both business failure and outbox event
        assertThatThrownBy(() -> tx.executeWithoutResult(s -> {
            auditPublisher.publishDomainEvent(
                    "asset-service", "MAINTENANCE_REQUEST", 99L, "MNT-RB", "MAINTENANCE_ASSET_STATUS_SYNC",
                    Map.of("assetId", 99L));
            throw new IllegalStateException("rollback check");
        })).isInstanceOf(IllegalStateException.class);
        assertThat(outboxRepository.count()).isEqualTo(before);

        // Seed 6 domain events -> 2 concurrent workers claim strictly disjoint rows
        Set<String> seededIds = new HashSet<>();
        tx.executeWithoutResult(s -> {
            for (int i = 0; i < 6; i++) {
                seededIds.add(auditPublisher.publishDomainEvent(
                        "asset-service", "MAINTENANCE_REQUEST", 10L + i, "MNT-CLM-" + i,
                        "MAINTENANCE_ASSET_STATUS_SYNC",
                        Map.of("assetId", 10L + i, "targetStatus", "ASSIGNED", "ref", UUID.randomUUID().toString())));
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

        // Delivery against unavailable destination preserves row as PENDING with attempt_count=1 and last_error
        AuditOutboxEvent first = outboxRepository.findByEventId(seededIds.iterator().next()).orElseThrow();
        Instant now = Instant.now();
        assertThat(outboxRelay.deliverSingle(first, now)).isFalse();
        assertThat(first.getStatus()).isEqualTo(AuditOutboxStatus.PENDING);
        assertThat(first.getAttemptCount()).isEqualTo(1);
        assertThat(first.getLastError()).isNotBlank();
        assertThat(first.getNextAttemptAt()).isAfter(now);
        outboxRepository.saveAndFlush(first);

        // Reconciliation endpoint reports pending domain events cleanly
        mockMvc.perform(get("/api/v1/maintenance/audit-outbox/reconciliation")
                        .with(jwtFor("mnt-admin", "SYSTEM_ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.serviceName").value("maintenance-service"))
                .andExpect(jsonPath("$.data.pendingDomainEvents").isNumber());
    }
}

