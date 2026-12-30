package com.asseterp.reporting.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.asseterp.common.audit.InternalAuditAuth;
import com.asseterp.reporting.audit.persistence.ProcessedEventRepository;
import com.jayway.jsonpath.JsonPath;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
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
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

@SpringBootTest(properties = {
        "eureka.client.enabled=false",
        "spring.cloud.discovery.enabled=false",
        "asseterp.audit.internal-token=rep-inbox-token-123"
})
@AutoConfigureMockMvc
@Testcontainers
class ReportingInboxIdempotencyIntegrationTest {

    private static final String TOKEN = "rep-inbox-token-123";

    @Container
    @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:16-alpine");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ProcessedEventRepository processedEventRepository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @MockitoBean
    private JwtDecoder jwtDecoder;

    @Test
    void concurrentDuplicateAuditEventsPersistSingleAuditLogAndInboxRow() throws Exception {
        String eventId = "rep-evt-" + UUID.randomUUID();
        String payload = """
                {
                  "eventId":"%s",
                  "serviceName":"asset-service",
                  "entityType":"ASSET",
                  "entityId":"101",
                  "businessReference":"AST-0101",
                  "action":"ASSET_REGISTERED",
                  "performedBySubjectId":"officer-1",
                  "eventTimestamp":"%s",
                  "correlationId":"corr-rep-1",
                  "result":"SUCCESS",
                  "details":{"assetTag":"AST-0101"}
                }
                """.formatted(eventId, Instant.now().toString());

        CountDownLatch ready = new CountDownLatch(4);
        CountDownLatch start = new CountDownLatch(1);
        ExecutorService pool = Executors.newFixedThreadPool(4);
        try {
            List<Future<MvcResult>> futures = new ArrayList<>();
            for (int i = 0; i < 4; i++) {
                futures.add(pool.submit(() -> {
                    ready.countDown();
                    start.await();
                    return mockMvc.perform(post("/internal/v1/audit/events")
                                    .header(InternalAuditAuth.HEADER_NAME, TOKEN)
                                    .contentType(MediaType.APPLICATION_JSON)
                                    .content(payload))
                            .andExpect(status().isCreated())
                            .andReturn();
                }));
            }
            ready.await();
            start.countDown();

            Set<Long> returnedIds = new HashSet<>();
            for (Future<MvcResult> f : futures) {
                long id = ((Number) JsonPath.read(f.get().getResponse().getContentAsString(), "$.id")).longValue();
                returnedIds.add(id);
            }
            assertThat(returnedIds).hasSize(1);
        } finally {
            pool.shutdownNow();
        }

        assertThat(processedEventRepository.existsByEventId(eventId)).isTrue();
        Integer auditRows = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM audit_logs WHERE event_id = ?", Integer.class, eventId);
        Integer inboxRows = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM processed_events WHERE event_id = ?", Integer.class, eventId);
        assertThat(auditRows).isEqualTo(1);
        assertThat(inboxRows).isEqualTo(1);
    }
}

