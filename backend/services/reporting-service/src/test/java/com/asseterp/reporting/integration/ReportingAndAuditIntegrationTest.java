package com.asseterp.reporting.integration;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.security.KeycloakRealmRoleConverter;
import com.asseterp.reporting.integration.ReportingIntegrationClient;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

@SpringBootTest(properties = {
        "eureka.client.enabled=false",
        "spring.cloud.discovery.enabled=false",
        "asseterp.security.rbac.allow-default-fallback=true"
})
@AutoConfigureMockMvc
@Testcontainers
class ReportingAndAuditIntegrationTest {

    private static final KeycloakRealmRoleConverter ROLE_CONVERTER = new KeycloakRealmRoleConverter();

    @Container
    @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:16-alpine");

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private JwtDecoder jwtDecoder;

    @MockitoBean
    private ReportingIntegrationClient integrationClient;

    private static RequestPostProcessor jwtFor(String subject, String... roles) {
        Jwt jwt = Jwt.withTokenValue("test-token")
                .header("alg", "RS256")
                .subject(subject)
                .issuedAt(Instant.now())
                .expiresAt(Instant.now().plusSeconds(300))
                .claim("realm_access", Map.of("roles", List.of(roles)))
                .build();
        return authentication(ROLE_CONVERTER.convert(jwt));
    }

    @Test
    void auditLogsAreIngestedQueryableReadOnlyAndReportsRecordHistory() throws Exception {
        // 1. Internal service ingests audit event with sensitive key
        mockMvc.perform(post("/internal/v1/audit/events")
                        .with(jwtFor("svc-asset", "INTERNAL_SERVICE"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "eventId":"evt-rpt-100",
                                  "serviceName":"asset-service",
                                  "entityType":"ASSET",
                                  "entityId":"42",
                                  "action":"REGISTER_ASSET",
                                  "performedBySubjectId":"officer-1",
                                  "correlationId":"corr-100",
                                  "details":{"assetTag":"AST-42","token":"should-be-redacted"}
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.details.token").value("[REDACTED]"));

        // 2. Auditor retrieves audit logs; Technician is forbidden; PUT is method not allowed
        mockMvc.perform(get("/api/v1/audit/logs?entityType=ASSET&entityId=42")
                        .with(jwtFor("auditor-1", "AUDITOR")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[0].action").value("REGISTER_ASSET"));

        mockMvc.perform(get("/api/v1/audit/logs")
                        .with(jwtFor("tech-1", "WORKSHOP_TECHNICIAN")))
                .andExpect(status().isForbidden());

        mockMvc.perform(put("/api/v1/audit/logs/1")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN")))
                .andExpect(status().isMethodNotAllowed());

        // 3. Report generation uses REST client and persists report_records metadata
        when(integrationClient.fetchAssets(any(), any(), any(), any(), any(), any(), any()))
                .thenReturn(new PageResponse<>(
                        List.of(Map.of("id", 42, "assetTag", "AST-42", "status", "AVAILABLE")),
                        0, 20, 1L, 1, true, true));

        mockMvc.perform(get("/api/v1/reports/assets/inventory?status=AVAILABLE")
                        .with(jwtFor("auditor-1", "AUDITOR")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[0].assetTag").value("AST-42"));

        mockMvc.perform(get("/api/v1/reports/history")
                        .with(jwtFor("auditor-1", "AUDITOR")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[0].reportType").value("ASSET_INVENTORY"));
    }
}

