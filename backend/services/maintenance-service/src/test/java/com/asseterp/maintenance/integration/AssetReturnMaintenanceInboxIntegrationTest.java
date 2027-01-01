package com.asseterp.maintenance.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.asseterp.common.audit.InternalAuditAuth;
import com.asseterp.maintenance.request.persistence.MaintenanceRequestRepository;
import com.jayway.jsonpath.JsonPath;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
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
        "asseterp.audit.internal-token=chk-inbox-token",
        "asseterp.security.rbac.allow-default-fallback=true"
})
@AutoConfigureMockMvc
@Testcontainers
class AssetReturnMaintenanceInboxIntegrationTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:16-alpine");

    @Autowired private MockMvc mockMvc;
    @Autowired private MaintenanceRequestRepository requestRepository;

    @MockitoBean
    private JwtDecoder jwtDecoder;

    @Test
    void rejectsUnauthorizedCallsToAssetReturnInbox() throws Exception {
        mockMvc.perform(post("/internal/v1/events/asset-returns")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/internal/v1/events/asset-returns")
                        .header(InternalAuditAuth.HEADER_NAME, "wrong")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void createsLinkedMaintenanceRequestIdempotentlyForDamagedCheckIn() throws Exception {
        long returnId = 5001L;
        String payload = """
                {
                  "eventId": "CHK-MNT-5001",
                  "assetReturnId": %d,
                  "assetReturnReference": "RET-5001",
                  "assetId": 88,
                  "assetTag": "AST-0088",
                  "assetName": "Latitude 5440",
                  "hardwareModel": "Dell Latitude 5440",
                  "departmentId": 1,
                  "departmentCode": "IT",
                  "custodianSubjectId": "emp-1",
                  "reportedCondition": "FAULTY",
                  "inspectionComments": "No power on boot",
                  "priority": "HIGH",
                  "actorSubjectId": "officer-1"
                }
                """.formatted(returnId);

        MvcResult first = mockMvc.perform(post("/internal/v1/events/asset-returns")
                        .header(InternalAuditAuth.HEADER_NAME, "chk-inbox-token")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.duplicate").value(false))
                .andExpect(jsonPath("$.outcome").value("MAINTENANCE_REQUEST_CREATED"))
                .andExpect(jsonPath("$.maintenanceStatus").value("REQUESTED"))
                .andReturn();
        Number reqId = JsonPath.read(first.getResponse().getContentAsString(), "$.maintenanceRequestId");
        String reqRef = JsonPath.read(first.getResponse().getContentAsString(), "$.maintenanceRequestRef");

        var saved = requestRepository.findById(reqId.longValue()).orElseThrow();
        assertThat(saved.getAssetReturnId()).isEqualTo(returnId);
        assertThat(saved.getAssetReturnReference()).isEqualTo("RET-5001");

        // Retry with same eventId -> suppressed cleanly
        mockMvc.perform(post("/internal/v1/events/asset-returns")
                        .header(InternalAuditAuth.HEADER_NAME, "chk-inbox-token")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.duplicate").value(true))
                .andExpect(jsonPath("$.maintenanceRequestRef").value(reqRef));

        // Different eventId for same returnId -> suppressed via unique index
        mockMvc.perform(post("/internal/v1/events/asset-returns")
                        .header(InternalAuditAuth.HEADER_NAME, "chk-inbox-token")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload.replace("CHK-MNT-5001", UUID.randomUUID().toString())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.duplicate").value(true))
                .andExpect(jsonPath("$.outcome").value("ALREADY_LINKED"))
                .andExpect(jsonPath("$.maintenanceRequestId").value(reqId.longValue()));
    }
}

