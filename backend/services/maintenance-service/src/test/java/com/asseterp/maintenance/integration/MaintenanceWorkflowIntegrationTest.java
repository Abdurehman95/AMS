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
        "spring.cloud.discovery.enabled=false",
        "asseterp.security.rbac.allow-default-fallback=true"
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
        when(assetServiceClient.listTechnicians(true))
                .thenReturn(List.of(
                        new AssetServiceClient.TechnicianAccountResponse(
                                "tech-1", "tech1", "Tech One", "tech1@itam.local", "ACTIVE", 1L, "IT", "IT"),
                        new AssetServiceClient.TechnicianAccountResponse(
                                "tech-2", "tech2", "Tech Two", "tech2@itam.local", "ACTIVE", 1L, "IT", "IT")));
        when(assetServiceClient.listTechnicians(false))
                .thenReturn(List.of(
                        new AssetServiceClient.TechnicianAccountResponse(
                                "tech-1", "tech1", "Tech One", "tech1@itam.local", "ACTIVE", 1L, "IT", "IT"),
                        new AssetServiceClient.TechnicianAccountResponse(
                                "tech-inactive", "techold", "Inactive Tech", "old@itam.local", "INACTIVE", 1L, "IT", "IT")));
        when(assetServiceClient.listLocations(true))
                .thenReturn(List.of(
                        new AssetServiceClient.LocationSummaryResponse(
                                2L, "LOC01", "IT Support Desk", "Floor 3", true)));

        // 1. Custodian creates maintenance request
        MvcResult reqRes = mockMvc.perform(post("/api/v1/maintenance/requests")
                        .with(jwtFor("cust-1", "DEPARTMENT_CUSTODIAN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"assetId":50,"problemDescription":"Power supply sparking","priority":"HIGH","majorMaintenance":false}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status").value("REQUESTED"))
                .andExpect(jsonPath("$.data.departmentCode").value("IT"))
                .andExpect(jsonPath("$.data.custodianSubjectId").value("cust-1"))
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

        // 1c. Other custodian cannot submit request for cust-1's asset
        when(assetServiceClient.checkMaintenanceEligibility(51L))
                .thenReturn(new AssetServiceClient.AssetEligibilityResponse(
                        51L, "AST-MNT-51", "Laptop 51", "ASSIGNED", "GOOD",
                        true, "Eligible", 1L, "IT", "cust-1"));
        mockMvc.perform(post("/api/v1/maintenance/requests")
                        .with(jwtFor("cust-other", "DEPARTMENT_CUSTODIAN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"assetId":51,"problemDescription":"Not my asset","priority":"LOW","majorMaintenance":false}
                                """))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("ASSET_NOT_ASSIGNED_TO_CUSTODIAN"));

        // Cannot submit unassigned REQUESTED maintenance for approval
        mockMvc.perform(post("/api/v1/maintenance/requests/" + reqId + "/submit-approval")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"remarks":"Premature"}
                                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("TECHNICIAN_NOT_ASSIGNED"));

        // 2. ASSET_OFFICER can no longer assign technicians (SYSTEM_ADMIN only)
        mockMvc.perform(patch("/api/v1/maintenance/requests/" + reqId + "/assign")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"technicianSubjectId":"tech-1"}
                                """))
                .andExpect(status().isForbidden());

        // SYSTEM_ADMIN views technician availability and cannot assign inactive user
        mockMvc.perform(get("/api/v1/maintenance/technicians")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].keycloakUserId").value("tech-1"));

        mockMvc.perform(patch("/api/v1/maintenance/requests/" + reqId + "/assign")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"technicianSubjectId":"tech-inactive"}
                                """))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errorCode").value("TECHNICIAN_INACTIVE_OR_INVALID"));

        // SYSTEM_ADMIN assigns tech-2 then reassigns to tech-1 with reason
        mockMvc.perform(patch("/api/v1/maintenance/requests/" + reqId + "/assign")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"technicianSubjectId":"tech-2"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("ASSIGNED"));

        verify(assetServiceClient).transitionAssetStatus(
                eq(50L), eq("UNDER_MAINTENANCE"), eq(null), any(), any());

        mockMvc.perform(patch("/api/v1/maintenance/requests/" + reqId + "/assign")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"technicianSubjectId":"tech-1"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("REASSIGNMENT_REASON_REQUIRED"));

        mockMvc.perform(patch("/api/v1/maintenance/requests/" + reqId + "/assign")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"technicianSubjectId":"tech-1","reason":"Load balancing"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.assignedTechnicianSubjectId").value("tech-1"));

        mockMvc.perform(get("/api/v1/maintenance/requests/" + reqId + "/assignment-history")
                        .with(jwtFor("auditor-1", "AUDITOR")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(2));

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

        // 4. Diagnosis with majorRepairRequired=true automatically moved request to PENDING_APPROVAL
        //    and created an enriched pending approval visible to AUTHORIZED_MANAGER.
        mockMvc.perform(get("/api/v1/maintenance/requests/" + reqId)
                        .with(jwtFor("tech-1", "WORKSHOP_TECHNICIAN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("PENDING_APPROVAL"));

        // Major repair blocked prior to manager approval
        mockMvc.perform(post("/api/v1/maintenance/requests/" + reqId + "/work-records")
                        .with(jwtFor("tech-1", "WORKSHOP_TECHNICIAN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"workDescription":"Attempted premature repair"}
                                """))
                .andExpect(status().isConflict());

        // 5. Duplicate manual submission blocked; Manager sees enriched pending approval immediately
        mockMvc.perform(post("/api/v1/maintenance/requests/" + reqId + "/submit-approval")
                        .with(jwtFor("tech-1", "WORKSHOP_TECHNICIAN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"remarks":"Duplicate submit"}
                                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("APPROVAL_SUBMISSION_INVALID_STATUS"));

        MvcResult pendingRes = mockMvc.perform(get("/api/v1/maintenance/approvals/pending")
                        .with(jwtFor("manager-1", "AUTHORIZED_MANAGER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[0].assetTagSnapshot").value("AST-MNT-50"))
                .andExpect(jsonPath("$.data.content[0].problemDescription").value("Power supply sparking"))
                .andExpect(jsonPath("$.data.content[0].faultDescription").value("Transformer short"))
                .andExpect(jsonPath("$.data.content[0].recommendedAction").value("Major replacement"))
                .andExpect(jsonPath("$.data.content[0].latestInspectionFindings").value("Main power transformer burned"))
                .andReturn();
        Number approvalId = JsonPath.read(pendingRes.getResponse().getContentAsString(), "$.data.content[0].id");

        // Rejection requires remarks
        mockMvc.perform(patch("/api/v1/maintenance/approvals/" + approvalId + "/reject")
                        .with(jwtFor("manager-1", "AUTHORIZED_MANAGER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"remarks":"   "}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("REJECTION_REMARKS_REQUIRED"));

        // Unauthorized user cannot approve
        mockMvc.perform(patch("/api/v1/maintenance/approvals/" + approvalId + "/approve")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"remarks":"Admin attempt"}
                                """))
                .andExpect(status().isForbidden());

        mockMvc.perform(patch("/api/v1/maintenance/approvals/" + approvalId + "/approve")
                        .with(jwtFor("manager-1", "AUTHORIZED_MANAGER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"remarks":"Approved"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.approvalStatus").value("APPROVED"));

        // 6. Register spare part, consume material, record repair work, complete -> READY_FOR_COLLECTION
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

        mockMvc.perform(post("/api/v1/maintenance/requests/" + reqId + "/complete")
                        .with(jwtFor("tech-other", "WORKSHOP_TECHNICIAN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"completionNotes":"Attempt hijack","resultingAssetCondition":"GOOD"}
                                """))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("WORK_ORDER_NOT_ASSIGNED_TO_TECHNICIAN"));

        // Completing without collectionLocationId must fail with 400
        mockMvc.perform(post("/api/v1/maintenance/requests/" + reqId + "/complete")
                        .with(jwtFor("tech-1", "WORKSHOP_TECHNICIAN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"repairSummary":"Replaced 500W power unit","completionNotes":"Restored to service","resultingAssetCondition":"GOOD"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("COLLECTION_LOCATION_REQUIRED"));

        // Completing with inactive/unknown collectionLocationId must fail with 422
        mockMvc.perform(post("/api/v1/maintenance/requests/" + reqId + "/complete")
                        .with(jwtFor("tech-1", "WORKSHOP_TECHNICIAN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"repairSummary":"Replaced 500W power unit","completionNotes":"Restored to service","resultingAssetCondition":"GOOD","collectionLocationId":999}
                                """))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errorCode").value("COLLECTION_LOCATION_INVALID"));

        mockMvc.perform(post("/api/v1/maintenance/requests/" + reqId + "/complete")
                        .with(jwtFor("tech-1", "WORKSHOP_TECHNICIAN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"repairSummary":"Replaced 500W power unit","completionNotes":"Restored to service","resultingAssetCondition":"GOOD","collectionLocationId":2}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("READY_FOR_COLLECTION"))
                .andExpect(jsonPath("$.data.repairSummary").value("Replaced 500W power unit"))
                .andExpect(jsonPath("$.data.collectionLocationId").value(2))
                .andExpect(jsonPath("$.data.collectionLocationCode").value("LOC01"))
                .andExpect(jsonPath("$.data.collectionLocationName").value("IT Support Desk"))
                .andExpect(jsonPath("$.data.totalMaterialCost").value(240.00));

        // 7. Technician and other custodians CANNOT confirm receipt
        mockMvc.perform(post("/api/v1/maintenance/requests/" + reqId + "/confirm-receipt")
                        .with(jwtFor("tech-1", "WORKSHOP_TECHNICIAN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/maintenance/requests/" + reqId + "/confirm-receipt")
                        .with(jwtFor("cust-other", "DEPARTMENT_CUSTODIAN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isForbidden());

        // 8. Original custodian confirms receipt -> CLOSED (idempotent on repeat) & restores asset status
        mockMvc.perform(post("/api/v1/maintenance/requests/" + reqId + "/confirm-receipt")
                        .with(jwtFor("cust-1", "DEPARTMENT_CUSTODIAN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"remarks":"Collected and verified power on"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("CLOSED"))
                .andExpect(jsonPath("$.data.receiptConfirmedBySubjectId").value("cust-1"));

        mockMvc.perform(post("/api/v1/maintenance/requests/" + reqId + "/confirm-receipt")
                        .with(jwtFor("cust-1", "DEPARTMENT_CUSTODIAN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("CLOSED"));

        // Confirm receipt enqueues a durable domain outbox event (MAINTENANCE_ASSET_STATUS_SYNC)
        // instead of making a fragile synchronous call to asset-service inside the transaction.
        mockMvc.perform(get("/api/v1/maintenance/audit-outbox/events?eventCategory=DOMAIN&destinationService=asset-service")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[0].action").value("MAINTENANCE_ASSET_STATUS_SYNC"))
                .andExpect(jsonPath("$.data.content[0].destinationService").value("asset-service"))
                .andExpect(jsonPath("$.data.content[0].status").value("PENDING"));

        // 9. Reopening creates a linked follow-up request while preserving CLOSED record
        mockMvc.perform(post("/api/v1/maintenance/requests/" + reqId + "/reopen")
                        .with(jwtFor("cust-1", "DEPARTMENT_CUSTODIAN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"reason":"Unit rebooted unexpectedly after collection","priority":"HIGH","majorMaintenance":false}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status").value("REQUESTED"))
                .andExpect(jsonPath("$.data.reopenedFromRequestId").value(reqId.longValue()));

        // Verify spare part stock deducted from 4.000 -> 2.000 and maintenance history retained
        mockMvc.perform(get("/api/v1/maintenance/spare-parts/" + partId)
                        .with(jwtFor("auditor-1", "AUDITOR")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.availableQuantity").value(2.0));

        mockMvc.perform(get("/api/v1/maintenance/assets/50/history")
                        .with(jwtFor("auditor-1", "AUDITOR")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(2));
    }
}

