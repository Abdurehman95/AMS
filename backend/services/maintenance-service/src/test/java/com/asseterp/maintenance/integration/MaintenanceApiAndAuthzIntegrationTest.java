package com.asseterp.maintenance.integration;

import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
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
        "spring.cloud.discovery.enabled=false",
        "asseterp.security.rbac.allow-default-fallback=true"
})
@AutoConfigureMockMvc
@Testcontainers
class MaintenanceApiAndAuthzIntegrationTest {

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
                .expiresAt(Instant.now().plusSeconds(3600))
                .claim("realm_access", Map.of("roles", List.of(roles)))
                .claim("preferred_username", subject)
                .build();
        return authentication(ROLE_CONVERTER.convert(jwt));
    }

    @Test
    void validatesRequestsEnforcesRoleMatrixIdorAndRejectSelfApproval() throws Exception {
        // 1. Unauthenticated -> 401
        mockMvc.perform(get("/api/v1/maintenance/requests")).andExpect(status().isUnauthorized());

        // 2. Request validation -> 400, malformed JSON -> 400, unsupported media -> 415, not found -> 404, bad method -> 405
        mockMvc.perform(post("/api/v1/maintenance/requests")
                        .with(jwtFor("cust-m1", "DEPARTMENT_CUSTODIAN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("VALIDATION_ERROR"));

        mockMvc.perform(post("/api/v1/maintenance/requests")
                        .with(jwtFor("cust-m1", "DEPARTMENT_CUSTODIAN"))
                        .contentType(MediaType.TEXT_PLAIN)
                        .content("bad"))
                .andExpect(status().isUnsupportedMediaType())
                .andExpect(jsonPath("$.errorCode").value("UNSUPPORTED_MEDIA_TYPE"));

        mockMvc.perform(get("/api/v1/maintenance/requests/999999")
                        .with(jwtFor("admin-m", "SYSTEM_ADMIN")))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.errorCode").value("RESOURCE_NOT_FOUND"));

        mockMvc.perform(delete("/api/v1/maintenance/requests/1")
                        .with(jwtFor("admin-m", "SYSTEM_ADMIN")))
                .andExpect(status().isMethodNotAllowed())
                .andExpect(jsonPath("$.errorCode").value("METHOD_NOT_ALLOWED"));

        // 3. Setup eligible asset owned by dual-role requester (cust-mgr) + active technicians
        when(assetServiceClient.checkMaintenanceEligibility(701L))
                .thenReturn(new AssetServiceClient.AssetEligibilityResponse(
                        701L, "AST-M-701", "Workstation 701", "ASSIGNED", "GOOD",
                        true, "Eligible", 1L, "ENG", "cust-mgr"));
        when(assetServiceClient.listTechnicians(true))
                .thenReturn(List.of(
                        new AssetServiceClient.TechnicianAccountResponse(
                                "tech-m1", "techm1", "Tech M1", "tm1@itam.local", "ACTIVE", 1L, "ENG", "ENG")));

        // STORE_OFFICER and AUDITOR cannot create maintenance requests
        for (String role : List.of("STORE_OFFICER", "AUDITOR", "WORKSHOP_TECHNICIAN")) {
            mockMvc.perform(post("/api/v1/maintenance/requests")
                            .with(jwtFor("denied-" + role, role))
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {"assetId":701,"problemDescription":"Denied test","priority":"LOW","majorMaintenance":false}
                                    """))
                    .andExpect(status().isForbidden());
        }

        // Custodian creates request
        MvcResult createRes = mockMvc.perform(post("/api/v1/maintenance/requests")
                        .with(jwtFor("cust-mgr", "DEPARTMENT_CUSTODIAN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"assetId":701,"problemDescription":"Motherboard fault","priority":"HIGH","majorMaintenance":true}
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        long reqId = ((Number) JsonPath.read(createRes.getResponse().getContentAsString(), "$.data.id")).longValue();

        // Record-level IDOR: Custodian B cannot view Custodian A's request
        mockMvc.perform(get("/api/v1/maintenance/requests/" + reqId)
                        .with(jwtFor("cust-other", "DEPARTMENT_CUSTODIAN")))
                .andExpect(status().isForbidden());

        // Non-SYSTEM_ADMIN cannot assign technician or retry maintenance audit outbox
        for (String role : List.of("STORE_OFFICER", "ASSET_OFFICER", "DEPARTMENT_CUSTODIAN",
                "WORKSHOP_TECHNICIAN", "AUTHORIZED_MANAGER", "AUDITOR")) {
            mockMvc.perform(patch("/api/v1/maintenance/requests/" + reqId + "/assign")
                            .with(jwtFor("noassign-" + role, role))
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {"technicianSubjectId":"tech-m1"}
                                    """))
                    .andExpect(status().isForbidden());
            mockMvc.perform(post("/api/v1/maintenance/audit-outbox/events/1/retry")
                            .with(jwtFor("noretry-" + role, role)))
                    .andExpect(status().isForbidden());
        }

        // SYSTEM_ADMIN assigns tech-m1
        mockMvc.perform(patch("/api/v1/maintenance/requests/" + reqId + "/assign")
                        .with(jwtFor("admin-m", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"technicianSubjectId":"tech-m1"}
                                """))
                .andExpect(status().isOk());

        // Unassigned technician cannot inspect or diagnose
        mockMvc.perform(post("/api/v1/maintenance/requests/" + reqId + "/inspections")
                        .with(jwtFor("tech-other", "WORKSHOP_TECHNICIAN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"findings":"Unauthorized","conditionAssessment":"DAMAGED","recommendation":"None"}
                                """))
                .andExpect(status().isForbidden());

        // Assigned tech submits major diagnosis -> auto PENDING_APPROVAL
        mockMvc.perform(post("/api/v1/maintenance/requests/" + reqId + "/diagnoses")
                        .with(jwtFor("tech-m1", "WORKSHOP_TECHNICIAN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"faultDescription":"Dead board","rootCause":"Power surge","recommendedAction":"Replace motherboard","majorRepairRequired":true}
                                """))
                .andExpect(status().isCreated());

        MvcResult pendingRes = mockMvc.perform(get("/api/v1/maintenance/approvals/pending")
                        .with(jwtFor("mgr-clean", "AUTHORIZED_MANAGER")))
                .andExpect(status().isOk())
                .andReturn();
        long approvalId = ((Number) JsonPath.read(pendingRes.getResponse().getContentAsString(), "$.data.content[0].id")).longValue();

        // ASSET_OFFICER cannot approve or reject major repair
        mockMvc.perform(patch("/api/v1/maintenance/approvals/" + approvalId + "/approve")
                        .with(jwtFor("officer-m", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"remarks":"Unauthorized approve"}
                                """))
                .andExpect(status().isForbidden());

        // SoD fix verification: original requester (dual-role cust-mgr) CANNOT reject their own request's approval
        mockMvc.perform(patch("/api/v1/maintenance/approvals/" + approvalId + "/reject")
                        .with(jwtFor("cust-mgr", "DEPARTMENT_CUSTODIAN", "AUTHORIZED_MANAGER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"remarks":"Self reject attempt"}
                                """))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("SELF_APPROVAL_FORBIDDEN"));

        // Independent AUTHORIZED_MANAGER can reject with remarks
        mockMvc.perform(patch("/api/v1/maintenance/approvals/" + approvalId + "/reject")
                        .with(jwtFor("mgr-clean", "AUTHORIZED_MANAGER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"remarks":"Replacement exceeds depreciated value"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.approvalStatus").value("REJECTED"));
    }
}

