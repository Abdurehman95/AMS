package com.asseterp.asset.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.asseterp.common.security.KeycloakRealmRoleConverter;
import com.jayway.jsonpath.JsonPath;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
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
        "asseterp.documents.storage-root=./target/test-documents"
})
@AutoConfigureMockMvc
@Testcontainers
class CoreAssetWorkflowIntegrationTest {

    private static final KeycloakRealmRoleConverter ROLE_CONVERTER = new KeycloakRealmRoleConverter();

    @Container
    @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:16-alpine");

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private JwtDecoder jwtDecoder;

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
    void executesReceivingQualificationRegistrationAssignmentTransferConditionAndDocumentsEndToEnd()
            throws Exception {
        // 1. Create Departments & Asset Category
        MvcResult deptFinRes = mockMvc.perform(post("/api/v1/departments")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"code":"FIN-E2E","name":"Finance","description":"Finance Department"}
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        Number deptFinId = JsonPath.read(deptFinRes.getResponse().getContentAsString(), "$.data.id");

        MvcResult deptOpsRes = mockMvc.perform(post("/api/v1/departments")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"code":"OPS-E2E","name":"Operations","description":"Operations Department"}
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        Number deptOpsId = JsonPath.read(deptOpsRes.getResponse().getContentAsString(), "$.data.id");

        // Register custodians with DEPARTMENT_CUSTODIAN role and associate with their respective departments
        mockMvc.perform(put("/api/v1/role-assignments/users/cust-fin-1")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"cust-fin-1","roleNames":["DEPARTMENT_CUSTODIAN"]}
                                """))
                .andExpect(status().isOk());
        mockMvc.perform(put("/api/v1/custodians/cust-fin-1/department")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"departmentId":%d,"employeeCode":"EMP-FIN-1","fullName":"Finance Custodian"}
                                """.formatted(deptFinId.longValue())))
                .andExpect(status().isOk());

        mockMvc.perform(put("/api/v1/role-assignments/users/cust-ops-1")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"cust-ops-1","roleNames":["DEPARTMENT_CUSTODIAN"]}
                                """))
                .andExpect(status().isOk());
        mockMvc.perform(put("/api/v1/custodians/cust-ops-1/department")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"departmentId":%d,"employeeCode":"EMP-OPS-1","fullName":"Ops Custodian"}
                                """.formatted(deptOpsId.longValue())))
                .andExpect(status().isOk());

        MvcResult catRes = mockMvc.perform(post("/api/v1/asset-categories")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"code":"IT-LAPTOP","name":"Laptops","description":"Portable computers"}
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        Number categoryId = JsonPath.read(catRes.getResponse().getContentAsString(), "$.data.id");

        // 2. Store Officer creates receiving record with item (Asset Officer forbidden here)
        mockMvc.perform(post("/api/v1/receiving-records")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"receivingReference":"REC-E2E-1","receivingType":"PURCHASE","receivedDate":"2026-12-01"}
                                """))
                .andExpect(status().isForbidden());

        MvcResult recRes = mockMvc.perform(post("/api/v1/receiving-records")
                        .with(jwtFor("store-1", "STORE_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "receivingReference": "REC-E2E-1",
                                  "receivingType": "PURCHASE",
                                  "sourceReference": "PO-2026-99",
                                  "receivedDate": "2026-12-01",
                                  "sourceName": "Trusted Supplier",
                                  "items": [
                                    {
                                      "itemName": "ThinkPad X1",
                                      "description": "14 inch laptop",
                                      "quantity": 1,
                                      "unitCost": 1800.00
                                    }
                                  ]
                                }
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        Number itemId = JsonPath.read(recRes.getResponse().getContentAsString(), "$.data.items[0].id");

        // 3. Verify & Qualify
        mockMvc.perform(post("/api/v1/received-items/" + itemId + "/verification")
                        .with(jwtFor("store-1", "STORE_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"outcome":"VERIFIED","notes":"Serial and packaging checked"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.verificationStatus").value("VERIFIED"));

        mockMvc.perform(post("/api/v1/received-items/" + itemId + "/qualification")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"outcome":"FIXED_ASSET","notes":"Exceeds capitalization threshold"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.qualificationStatus").value("FIXED_ASSET"));

        // 4. Register Asset & verify duplicate tag prevention
        MvcResult assetRes = mockMvc.perform(post("/api/v1/assets")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "receivedItemId": %d,
                                  "assetTag": "AST-E2E-001",
                                  "name": "ThinkPad X1 Carbon",
                                  "categoryId": %d,
                                  "serialNumber": "SN-X1-900",
                                  "acquisitionDate": "2026-12-01",
                                  "acquisitionCost": 1800.00,
                                  "currencyCode": "USD",
                                  "initialCondition": "NEW",
                                  "location": "HQ Room 301"
                                }
                                """.formatted(itemId.longValue(), categoryId.longValue())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.assetTag").value("AST-E2E-001"))
                .andReturn();
        Number assetId = JsonPath.read(assetRes.getResponse().getContentAsString(), "$.data.id");

        // Hard delete is not allowed
        mockMvc.perform(delete("/api/v1/assets/" + assetId)
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN")))
                .andExpect(status().isMethodNotAllowed());

        // 5. Upload and download supporting document
        MockMultipartFile pdf = new MockMultipartFile(
                "file", "invoice.pdf", "application/pdf", "%PDF-1.4 sample".getBytes(StandardCharsets.UTF_8));
        MvcResult docRes = mockMvc.perform(multipart("/api/v1/assets/" + assetId + "/documents")
                        .file(pdf)
                        .param("documentType", "INVOICE")
                        .with(jwtFor("officer-1", "ASSET_OFFICER")))
                .andExpect(status().isCreated())
                .andReturn();
        Number docId = JsonPath.read(docRes.getResponse().getContentAsString(), "$.data.id");

        mockMvc.perform(get("/api/v1/assets/" + assetId + "/documents/" + docId)
                        .with(jwtFor("auditor-1", "AUDITOR")))
                .andExpect(status().isOk());

        // 6. Assign asset & custodian confirmation
        MvcResult assignRes = mockMvc.perform(post("/api/v1/assignments")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"assetId":%d,"departmentId":%d,"custodianSubjectId":"cust-fin-1"}
                                """.formatted(assetId.longValue(), deptFinId.longValue())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status").value("PENDING_CONFIRMATION"))
                .andReturn();
        Number assignmentId = JsonPath.read(assignRes.getResponse().getContentAsString(), "$.data.id");

        // Wrong custodian cannot confirm
        mockMvc.perform(post("/api/v1/assignments/" + assignmentId + "/confirmation")
                        .with(jwtFor("cust-other", "DEPARTMENT_CUSTODIAN")))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/assignments/" + assignmentId + "/confirmation")
                        .with(jwtFor("cust-fin-1", "DEPARTMENT_CUSTODIAN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("ACTIVE"));

        // 7. Transfer request -> Manager approve -> Officer process -> New custodian confirm
        MvcResult trRes = mockMvc.perform(post("/api/v1/transfers")
                        .with(jwtFor("cust-fin-1", "DEPARTMENT_CUSTODIAN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"assetId":%d,"toDepartmentId":%d,"toCustodianSubjectId":"cust-ops-1","reason":"Department relocation"}
                                """.formatted(assetId.longValue(), deptOpsId.longValue())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status").value("PENDING_APPROVAL"))
                .andReturn();
        Number transferId = JsonPath.read(trRes.getResponse().getContentAsString(), "$.data.id");

        mockMvc.perform(post("/api/v1/transfers/" + transferId + "/approval")
                        .with(jwtFor("manager-1", "AUTHORIZED_MANAGER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"approved":true,"notes":"Approved for Ops"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("APPROVED"));

        mockMvc.perform(post("/api/v1/transfers/" + transferId + "/processing")
                        .with(jwtFor("officer-1", "ASSET_OFFICER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("PROCESSED"));

        // Receiving custodian MUST see the incoming PROCESSED transfer in /api/v1/transfers
        mockMvc.perform(get("/api/v1/transfers")
                        .with(jwtFor("cust-ops-1", "DEPARTMENT_CUSTODIAN"))
                        .param("status", "PROCESSED"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(1))
                .andExpect(jsonPath("$.data.content[0].id").value(transferId.longValue()));

        // Zero-role JWT must be rejected on asset read endpoints (no isCustodianOnly bypass)
        mockMvc.perform(get("/api/v1/assets")
                        .with(jwtFor("no-role-user")))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/transfers/" + transferId + "/receipt-confirmation")
                        .with(jwtFor("cust-ops-1", "DEPARTMENT_CUSTODIAN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("RECEIVED"));

        // Duplicate assignment confirmation must be rejected
        mockMvc.perform(post("/api/v1/assignments/" + assignmentId + "/confirmation")
                        .with(jwtFor("cust-fin-1", "DEPARTMENT_CUSTODIAN")))
                .andExpect(status().isConflict());

        // 8. Condition history & Lifecycle timeline
        mockMvc.perform(post("/api/v1/assets/" + assetId + "/condition-history")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"newCondition":"GOOD","remarks":"Minor wear after relocation"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.newCondition").value("GOOD"));

        MvcResult timeline = mockMvc.perform(get("/api/v1/assets/" + assetId + "/lifecycle-history")
                        .with(jwtFor("auditor-1", "AUDITOR")))
                .andExpect(status().isOk())
                .andReturn();
        List<?> events = JsonPath.read(timeline.getResponse().getContentAsString(), "$.data");
        assertThat(events.size()).isGreaterThanOrEqualTo(5);
    }

    @Test
    void registersMultipleIndividualAssetsUpToVerifiedBatchQuantity() throws Exception {
        // Create hardware category (SYSTEM_ADMIN only)
        mockMvc.perform(post("/api/v1/asset-categories")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"code":"FORBIDDEN-CAT","name":"Forbidden Category"}
                                """))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/departments")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"code":"FORBIDDEN-DEPT","name":"Forbidden Department"}
                                """))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/employees")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"employeeCode":"EMP-FORB","fullName":"Forbidden Employee"}
                                """))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/departments")
                        .with(jwtFor("officer-1", "ASSET_OFFICER")))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/asset-categories")
                        .with(jwtFor("officer-1", "ASSET_OFFICER")))
                .andExpect(status().isOk());

        MvcResult catRes = mockMvc.perform(post("/api/v1/asset-categories")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"code":"LAPTOP-BATCH","name":"Laptops Batch Test","description":"Batch test"}
                                """))
                .andExpect(status().isCreated())
                .andReturn();

        Number batchCatId = JsonPath.read(catRes.getResponse().getContentAsString(), "$.data.id");
        mockMvc.perform(patch("/api/v1/asset-categories/" + batchCatId)
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Attempted Override"}
                                """))
                .andExpect(status().isForbidden());

        mockMvc.perform(patch("/api/v1/asset-categories/" + batchCatId + "/deactivation")
                        .with(jwtFor("officer-1", "ASSET_OFFICER")))
                .andExpect(status().isForbidden());
        Number categoryId = JsonPath.read(catRes.getResponse().getContentAsString(), "$.data.id");

        // Store receives 3 Dell Latitude 5440 laptops on a single line item
        MvcResult recRes = mockMvc.perform(post("/api/v1/receiving-records")
                        .with(jwtFor("store-1", "STORE_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "receivingReference":"REC-BATCH-2026-01",
                                  "receivingType":"PURCHASE",
                                  "sourceReference":"PO-BATCH-01",
                                  "receivedDate":"2026-12-22",
                                  "sourceName":"Dell Direct",
                                  "items":[{
                                    "itemName":"Dell Latitude 5440",
                                    "quantity":3,
                                    "unitCost":1200.00,
                                    "manufacturer":"Dell",
                                    "model":"Latitude 5440"
                                  }]
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.items[0].registeredAssetCount").value(0))
                .andExpect(jsonPath("$.data.items[0].remainingAssetQuantity").value(3))
                .andReturn();
        Number receivedItemId = JsonPath.read(recRes.getResponse().getContentAsString(), "$.data.items[0].id");

        // Store verifies the line item
        mockMvc.perform(post("/api/v1/received-items/" + receivedItemId + "/verification")
                        .with(jwtFor("store-1", "STORE_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"outcome":"VERIFIED","notes":"All 3 boxes verified"}
                                """))
                .andExpect(status().isOk());

        // Asset Officer qualifies as FIXED_ASSET
        mockMvc.perform(post("/api/v1/received-items/" + receivedItemId + "/qualification")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"outcome":"FIXED_ASSET","notes":"Track individually"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.registeredAssetCount").value(0))
                .andExpect(jsonPath("$.data.remainingAssetQuantity").value(3));

        // Register unit 1 of 3
        mockMvc.perform(post("/api/v1/assets")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "receivedItemId":%d,
                                  "assetTag":"IT-BATCH-001",
                                  "name":"Dell Latitude 5440",
                                  "categoryId":%d,
                                  "serialNumber":"SN-BATCH-001"
                                }
                                """.formatted(receivedItemId.longValue(), categoryId.longValue())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.assetTag").value("IT-BATCH-001"));

        mockMvc.perform(get("/api/v1/received-items/" + receivedItemId)
                        .with(jwtFor("officer-1", "ASSET_OFFICER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.registeredAssetCount").value(1))
                .andExpect(jsonPath("$.data.remainingAssetQuantity").value(2));

        // Register unit 2 of 3
        mockMvc.perform(post("/api/v1/assets")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "receivedItemId":%d,
                                  "assetTag":"IT-BATCH-002",
                                  "name":"Dell Latitude 5440",
                                  "categoryId":%d,
                                  "serialNumber":"SN-BATCH-002"
                                }
                                """.formatted(receivedItemId.longValue(), categoryId.longValue())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.assetTag").value("IT-BATCH-002"));

        // Duplicate serial number across batch must be rejected
        mockMvc.perform(post("/api/v1/assets")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "receivedItemId":%d,
                                  "assetTag":"IT-BATCH-DUP",
                                  "name":"Dell Latitude 5440",
                                  "categoryId":%d,
                                  "serialNumber":"SN-BATCH-002"
                                }
                                """.formatted(receivedItemId.longValue(), categoryId.longValue())))
                .andExpect(status().isConflict());

        // Register unit 3 of 3
        mockMvc.perform(post("/api/v1/assets")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "receivedItemId":%d,
                                  "assetTag":"IT-BATCH-003",
                                  "name":"Dell Latitude 5440",
                                  "categoryId":%d,
                                  "serialNumber":"SN-BATCH-003"
                                }
                                """.formatted(receivedItemId.longValue(), categoryId.longValue())))
                .andExpect(status().isCreated());

        mockMvc.perform(get("/api/v1/received-items/" + receivedItemId)
                        .with(jwtFor("officer-1", "ASSET_OFFICER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.registeredAssetCount").value(3))
                .andExpect(jsonPath("$.data.remainingAssetQuantity").value(0));

        // 4th unit beyond verified quantity must be rejected with 409 Conflict
        mockMvc.perform(post("/api/v1/assets")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "receivedItemId":%d,
                                  "assetTag":"IT-BATCH-004",
                                  "name":"Dell Latitude 5440",
                                  "categoryId":%d,
                                  "serialNumber":"SN-BATCH-004"
                                }
                                """.formatted(receivedItemId.longValue(), categoryId.longValue())))
                .andExpect(status().isConflict());
    }
}

