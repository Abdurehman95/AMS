package com.asseterp.maintenance.integration;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.asseterp.common.security.KeycloakRealmRoleConverter;
import com.jayway.jsonpath.JsonPath;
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
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

@SpringBootTest(properties = {
        "eureka.client.enabled=false",
        "spring.cloud.discovery.enabled=false"
})
@AutoConfigureMockMvc
@Testcontainers
class MaintenanceWorkflowIntegrationTest {

    private static final KeycloakRealmRoleConverter ROLE_CONVERTER = new KeycloakRealmRoleConverter();

    @Container
    @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:16-alpine");

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private JwtDecoder jwtDecoder;

    @MockitoBean
    private AssetServiceClient assetServiceClient;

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
    void executesInternalWorkshopMaintenanceApprovalMaterialUsageAndCompletion() throws Exception {
        when(assetServiceClient.checkMaintenanceEligibility(50L))
                .thenReturn(new AssetServiceClient.AssetEligibilityResponse(
                        50L, "AST-MNT-50", "Server Rack", "ASSIGNED", "GOOD",
                        true, "Eligible", 1L, "IT", "cust-1"));

        // 1. Custodian creates maintenance request
        MvcResult reqRes = mockMvc.perform(post("/api/v1/maintenance/requests")
                        .with(jwtFor("cust-1", "DEPARTMENT_CUSTODIAN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"assetId":50,"problemDescription":"Power supply sparking","priority":"HIGH","majorMaintenance":false}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status").value("REQUESTED"))
                .andReturn();
        Number reqId = JsonPath.read(reqRes.getResponse().getContentAsString(), "$.data.id");

        // 1b. Duplicate open maintenance request on same asset must be blocked
        mockMvc.perform(post("/api/v1/maintenance/requests")
                        .with(jwtFor("cust-1", "DEPARTMENT_CUSTODIAN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"assetId":50,"problemDescription":"Duplicate report","priority":"MEDIUM","majorMaintenance":false}
                                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("OPEN_MAINTENANCE_EXISTS"));

        // Cannot submit unassigned REQUESTED maintenance for approval
        mockMvc.perform(post("/api/v1/maintenance/requests/" + reqId + "/submit-approval")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"remarks":"Premature"}
                                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("TECHNICIAN_NOT_ASSIGNED"));

        // 2. Asset Officer assigns Workshop Technician
        mockMvc.perform(patch("/api/v1/maintenance/requests/" + reqId + "/assign")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"technicianSubjectId":"tech-1"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("ASSIGNED"));

        verify(assetServiceClient).transitionAssetStatus(
                eq(50L), eq("UNDER_MAINTENANCE"), eq(null), any(), any());

        // 3. Other technicians cannot inspect/execute orders assigned to tech-1
        mockMvc.perform(post("/api/v1/maintenance/requests/" + reqId + "/inspections")
                        .with(jwtFor("tech-other", "WORKSHOP_TECHNICIAN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"findings":"Unauthorized inspection","conditionAssessment":"GOOD","recommendation":"None"}
                                """))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("WORK_ORDER_NOT_ASSIGNED_TO_TECHNICIAN"));

        // Technician records inspection and major diagnosis
        mockMvc.perform(post("/api/v1/maintenance/requests/" + reqId + "/inspections")
                        .with(jwtFor("tech-1", "WORKSHOP_TECHNICIAN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"findings":"Main power transformer burned","conditionAssessment":"DAMAGED","recommendation":"Replace transformer"}
                                """))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/v1/maintenance/requests/" + reqId + "/diagnoses")
                        .with(jwtFor("tech-1", "WORKSHOP_TECHNICIAN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"faultDescription":"Transformer short","rootCause":"Surge","recommendedAction":"Major replacement","majorRepairRequired":true}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.majorRepairRequired").value(true));

        // 4. Major repair blocked prior to manager approval
        mockMvc.perform(post("/api/v1/maintenance/requests/" + reqId + "/work-records")
                        .with(jwtFor("tech-1", "WORKSHOP_TECHNICIAN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"workDescription":"Attempted premature repair"}
                                """))
                .andExpect(status().isConflict());

        // 5. Submit for approval & Manager approves
        MvcResult appRes = mockMvc.perform(post("/api/v1/maintenance/requests/" + reqId + "/submit-approval")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"remarks":"Requires transformer replacement"}
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        Number approvalId = JsonPath.read(appRes.getResponse().getContentAsString(), "$.data.id");

        mockMvc.perform(patch("/api/v1/maintenance/approvals/" + approvalId + "/approve")
                        .with(jwtFor("manager-1", "AUTHORIZED_MANAGER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"remarks":"Approved"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.approvalStatus").value("APPROVED"));

        // 6. Register spare part, consume material, record repair work, complete
        MvcResult partRes = mockMvc.perform(post("/api/v1/maintenance/spare-parts")
                        .with(jwtFor("store-1", "STORE_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"partCode":"TR-500","partName":"500W Transformer","unitOfMeasure":"UNIT","availableQuantity":4.000,"unitCost":120.00}
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        Number partId = JsonPath.read(partRes.getResponse().getContentAsString(), "$.data.id");

        mockMvc.perform(post("/api/v1/maintenance/requests/" + reqId + "/materials")
                        .with(jwtFor("tech-1", "WORKSHOP_TECHNICIAN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"sparePartId":%d,"quantityUsed":2.000}
                                """.formatted(partId.longValue())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.partCode").value("TR-500"));

        mockMvc.perform(post("/api/v1/maintenance/requests/" + reqId + "/work-records")
                        .with(jwtFor("tech-1", "WORKSHOP_TECHNICIAN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"workDescription":"Replaced transformer and tested","workResult":"Passed","laborCost":50.00}
                                """))
                .andExpect(status().isCreated());

        // Other technician cannot consume parts or complete work order
        mockMvc.perform(post("/api/v1/maintenance/requests/" + reqId + "/complete")
                        .with(jwtFor("tech-other", "WORKSHOP_TECHNICIAN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"completionNotes":"Attempt hijack","resultingAssetCondition":"GOOD"}
                                """))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("WORK_ORDER_NOT_ASSIGNED_TO_TECHNICIAN"));

        mockMvc.perform(post("/api/v1/maintenance/requests/" + reqId + "/complete")
                        .with(jwtFor("tech-1", "WORKSHOP_TECHNICIAN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"completionNotes":"Restored to service","resultingAssetCondition":"GOOD"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("COMPLETED"))
                .andExpect(jsonPath("$.data.totalMaterialCost").value(240.00));

        // Verify spare part stock deducted from 4.000 -> 2.000 and maintenance history retained
        mockMvc.perform(get("/api/v1/maintenance/spare-parts/" + partId)
                        .with(jwtFor("auditor-1", "AUDITOR")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.availableQuantity").value(2.0));

        mockMvc.perform(get("/api/v1/maintenance/assets/50/history")
                        .with(jwtFor("auditor-1", "AUDITOR")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].status").value("COMPLETED"));
    }
}

