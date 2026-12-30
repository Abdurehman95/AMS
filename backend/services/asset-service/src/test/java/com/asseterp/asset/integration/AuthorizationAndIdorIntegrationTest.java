package com.asseterp.asset.integration;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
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
        "asseterp.documents.storage-root=./target/test-documents"
})
@AutoConfigureMockMvc
@Testcontainers
class AuthorizationAndIdorIntegrationTest {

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
                .expiresAt(Instant.now().plusSeconds(3600))
                .claim("realm_access", Map.of("roles", List.of(roles)))
                .claim("preferred_username", subject)
                .build();
        return authentication(ROLE_CONVERTER.convert(jwt));
    }

    @Test
    void enforcesUnauthenticatedZeroRoleSevenRoleMatrixRecordIdorAndPrivilegeGuards() throws Exception {
        // 1. Unauthenticated requests rejected with 401
        mockMvc.perform(get("/api/v1/assets")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/roles")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/receiving-records")).andExpect(status().isUnauthorized());

        // 2. Zero-role JWT must NOT inherit DB-assigned SYSTEM_ADMIN role
        mockMvc.perform(put("/api/v1/role-assignments/users/zero-role-user")
                        .with(jwtFor("admin-authz", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"zero-role-user","roleNames":["SYSTEM_ADMIN"]}
                                """))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/roles").with(jwtFor("zero-role-user")))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/v1/departments")
                        .with(jwtFor("zero-role-user"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"code":"ESC-NO","name":"Blocked"}
                                """))
                .andExpect(status().isForbidden());

        // 3. Reserved INTERNAL_SERVICE role name cannot be created via role API
        mockMvc.perform(post("/api/v1/roles")
                        .with(jwtFor("admin-authz", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"INTERNAL_SERVICE","actorCategory":"SYSTEM_ADMIN","permissionCodes":["ASSET_READ"]}
                                """))
                .andExpect(status().isBadRequest());

        // 4. Seven-role RBAC matrix on receiving & master-data mutations
        for (String role : List.of("SYSTEM_ADMIN", "ASSET_OFFICER", "DEPARTMENT_CUSTODIAN",
                "WORKSHOP_TECHNICIAN", "AUTHORIZED_MANAGER", "AUDITOR")) {
            mockMvc.perform(post("/api/v1/receiving-records")
                            .with(jwtFor("actor-" + role, role))
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {
                                      "receivingReference":"REC-DENY-%s",
                                      "receivingType":"PURCHASE",
                                      "receivedDate":"2026-12-01",
                                      "items":[{"itemName":"Blocked","quantity":1}]
                                    }
                                    """.formatted(role)))
                    .andExpect(status().isForbidden());
        }

        // STORE_OFFICER cannot register or assign assets, or approve transfers
        mockMvc.perform(post("/api/v1/assets")
                        .with(jwtFor("store-z", "STORE_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"receivedItemId":1,"name":"No","categoryId":1,"acquisitionDate":"2026-12-01","initialCondition":"NEW"}
                                """))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/v1/assignments")
                        .with(jwtFor("store-z", "STORE_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"assetId":1,"departmentId":1,"custodianSubjectId":"cust-a"}
                                """))
                .andExpect(status().isForbidden());

        // Non-SYSTEM_ADMIN cannot retry audit outbox events
        for (String role : List.of("STORE_OFFICER", "ASSET_OFFICER", "DEPARTMENT_CUSTODIAN",
                "WORKSHOP_TECHNICIAN", "AUTHORIZED_MANAGER", "AUDITOR")) {
            mockMvc.perform(post("/api/v1/audit-outbox/events/1/retry")
                            .with(jwtFor("actor-r-" + role, role)))
                    .andExpect(status().isForbidden());
        }

        // 5. Setup two departments, two custodians (cust-a in D1, cust-b in D2), asset, assignment, software product & request
        MvcResult deptRes = mockMvc.perform(post("/api/v1/departments")
                        .with(jwtFor("admin-authz", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"code":"AUTHZ-D1","name":"Security Test Dept 1"}
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        long deptId = ((Number) JsonPath.read(deptRes.getResponse().getContentAsString(), "$.data.id")).longValue();

        MvcResult dept2Res = mockMvc.perform(post("/api/v1/departments")
                        .with(jwtFor("admin-authz", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"code":"AUTHZ-D2","name":"Security Test Dept 2"}
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        long dept2Id = ((Number) JsonPath.read(dept2Res.getResponse().getContentAsString(), "$.data.id")).longValue();

        for (String u : List.of("cust-a", "cust-b")) {
            long targetDept = "cust-a".equals(u) ? deptId : dept2Id;
            mockMvc.perform(put("/api/v1/role-assignments/users/" + u)
                            .with(jwtFor("admin-authz", "SYSTEM_ADMIN"))
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {"username":"%s","roleNames":["DEPARTMENT_CUSTODIAN"]}
                                    """.formatted(u)))
                    .andExpect(status().isOk());
            mockMvc.perform(put("/api/v1/custodians/" + u + "/department")
                            .with(jwtFor("admin-authz", "SYSTEM_ADMIN"))
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {"departmentId":%d,"employeeCode":"EMP-%s","fullName":"User %s"}
                                    """.formatted(targetDept, u.toUpperCase(), u)))
                    .andExpect(status().isOk());
        }

        MvcResult catRes = mockMvc.perform(post("/api/v1/asset-categories")
                        .with(jwtFor("admin-authz", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"code":"AUTHZ-CAT","name":"Monitors"}
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        long catId = ((Number) JsonPath.read(catRes.getResponse().getContentAsString(), "$.data.id")).longValue();

        MvcResult recRes = mockMvc.perform(post("/api/v1/receiving-records")
                        .with(jwtFor("store-authz", "STORE_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "receivingReference":"REC-AUTHZ-1",
                                  "receivingType":"PURCHASE",
                                  "receivedDate":"2026-12-01",
                                  "items":[{"itemName":"Dell 27 Monitor","quantity":1}]
                                }
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        long itemId = ((Number) JsonPath.read(recRes.getResponse().getContentAsString(), "$.data.items[0].id")).longValue();

        mockMvc.perform(post("/api/v1/received-items/" + itemId + "/verification")
                        .with(jwtFor("store-authz", "STORE_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"outcome":"VERIFIED","notes":"OK"}
                                """))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/received-items/" + itemId + "/qualification")
                        .with(jwtFor("officer-authz", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"outcome":"FIXED_ASSET","notes":"OK"}
                                """))
                .andExpect(status().isOk());

        MvcResult assetRes = mockMvc.perform(post("/api/v1/assets")
                        .with(jwtFor("officer-authz", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "receivedItemId":%d,
                                  "name":"Dell U2723QE",
                                  "categoryId":%d,
                                  "serialNumber":"SN-AUTHZ-1",
                                  "acquisitionDate":"2026-12-01",
                                  "initialCondition":"NEW"
                                }
                                """.formatted(itemId, catId)))
                .andExpect(status().isCreated())
                .andReturn();
        long assetId = ((Number) JsonPath.read(assetRes.getResponse().getContentAsString(), "$.data.id")).longValue();

        MvcResult assignRes = mockMvc.perform(post("/api/v1/assignments")
                        .with(jwtFor("officer-authz", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"assetId":%d,"departmentId":%d,"custodianSubjectId":"cust-a"}
                                """.formatted(assetId, deptId)))
                .andExpect(status().isCreated())
                .andReturn();
        long assignmentId = ((Number) JsonPath.read(assignRes.getResponse().getContentAsString(), "$.data.id")).longValue();

        // 6. Record-level IDOR checks: Custodian B cannot touch Custodian A's records
        mockMvc.perform(post("/api/v1/assignments/" + assignmentId + "/confirmation")
                        .with(jwtFor("cust-b", "DEPARTMENT_CUSTODIAN")))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/assets/" + assetId)
                        .with(jwtFor("cust-b", "DEPARTMENT_CUSTODIAN")))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/assets/" + assetId + "/condition-history")
                        .with(jwtFor("cust-b", "DEPARTMENT_CUSTODIAN")))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/assets/" + assetId + "/documents")
                        .with(jwtFor("cust-b", "DEPARTMENT_CUSTODIAN")))
                .andExpect(status().isForbidden());

        // Custodian A confirms receipt -> ACTIVE
        mockMvc.perform(post("/api/v1/assignments/" + assignmentId + "/confirmation")
                        .with(jwtFor("cust-a", "DEPARTMENT_CUSTODIAN")))
                .andExpect(status().isOk());

        // Custodian A can read own asset; Custodian B still denied
        mockMvc.perform(get("/api/v1/assets/" + assetId)
                        .with(jwtFor("cust-a", "DEPARTMENT_CUSTODIAN")))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/asset-returns")
                        .with(jwtFor("cust-b", "DEPARTMENT_CUSTODIAN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"assignmentId":%d,"returnReason":"Attempting IDOR return"}
                                """.formatted(assignmentId)))
                .andExpect(status().isForbidden());

        // 7. Software request IDOR fix: Custodian B CANNOT cancel Custodian A's software request
        MvcResult prodRes = mockMvc.perform(post("/api/v1/software-products")
                        .with(jwtFor("officer-authz", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"productCode":"SW-IDOR-1","name":"Test Tool","publisher":"Vendor","licenseRequired":false}
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        long prodId = ((Number) JsonPath.read(prodRes.getResponse().getContentAsString(), "$.data.id")).longValue();

        MvcResult swrRes = mockMvc.perform(post("/api/v1/software-requests")
                        .with(jwtFor("cust-a", "DEPARTMENT_CUSTODIAN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"softwareProductId":%d,"assetId":%d,"justification":"Need for daily tasks"}
                                """.formatted(prodId, assetId)))
                .andExpect(status().isCreated())
                .andReturn();
        long swrId = ((Number) JsonPath.read(swrRes.getResponse().getContentAsString(), "$.data.id")).longValue();

        // Custodian B cannot view or cancel Custodian A's software request
        mockMvc.perform(get("/api/v1/software-requests/" + swrId)
                        .with(jwtFor("cust-b", "DEPARTMENT_CUSTODIAN")))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/v1/software-requests/" + swrId + "/cancel")
                        .with(jwtFor("cust-b", "DEPARTMENT_CUSTODIAN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"reason":"IDOR cancel attempt"}
                                """))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("ACCESS_DENIED"));

        // Custodian A CAN cancel their own request
        mockMvc.perform(post("/api/v1/software-requests/" + swrId + "/cancel")
                        .with(jwtFor("cust-a", "DEPARTMENT_CUSTODIAN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"reason":"No longer needed"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("CANCELLED"));

        // Same-department transfer is rejected with 422 TRANSFER_SAME_DEPARTMENT
        mockMvc.perform(post("/api/v1/transfers")
                        .with(jwtFor("officer-authz", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"assetId":%d,"toDepartmentId":%d,"toCustodianSubjectId":"cust-a","reason":"Invalid same dept"}
                                """.formatted(assetId, deptId)))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errorCode").value("TRANSFER_SAME_DEPARTMENT"));

        // 8. Transfer approval & self-approval guards (cross-department D1 -> D2)
        MvcResult trRes = mockMvc.perform(post("/api/v1/transfers")
                        .with(jwtFor("officer-authz", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"assetId":%d,"toDepartmentId":%d,"toCustodianSubjectId":"cust-b","reason":"Move"}
                                """.formatted(assetId, dept2Id)))
                .andExpect(status().isCreated())
                .andReturn();
        long trId = ((Number) JsonPath.read(trRes.getResponse().getContentAsString(), "$.data.id")).longValue();

        // Random Custodian C cannot view transfer between A and B
        mockMvc.perform(get("/api/v1/transfers/" + trId)
                        .with(jwtFor("cust-c", "DEPARTMENT_CUSTODIAN")))
                .andExpect(status().isForbidden());

        // ASSET_OFFICER cannot approve transfers
        mockMvc.perform(post("/api/v1/transfers/" + trId + "/approval")
                        .with(jwtFor("officer-authz", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"approved":true,"remarks":"Self approve"}
                                """))
                .andExpect(status().isForbidden());

        // Dual-role officer+manager still blocked from self-approving own transfer request
        mockMvc.perform(post("/api/v1/transfers/" + trId + "/approval")
                        .with(jwtFor("officer-authz", "ASSET_OFFICER", "AUTHORIZED_MANAGER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"approved":true,"remarks":"Dual role self approve"}
                                """))
                .andExpect(status().isForbidden());

        // AUDITOR cannot mutate transfers or assets
        mockMvc.perform(post("/api/v1/transfers/" + trId + "/approval")
                        .with(jwtFor("auditor-z", "AUDITOR"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"approved":true,"remarks":"Auditor cannot mutate"}
                                """))
                .andExpect(status().isForbidden());
        mockMvc.perform(patch("/api/v1/assets/" + assetId)
                        .with(jwtFor("auditor-z", "AUDITOR"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Tampered"}
                                """))
                .andExpect(status().isForbidden());

        // 9. Offboarding IDOR check: Custodian B cannot view Custodian A's checklist
        MvcResult offRes = mockMvc.perform(post("/api/v1/offboarding-checklists")
                        .with(jwtFor("officer-authz", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"employeeSubjectId":"cust-a","notes":"Leaving"}
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        long offId = ((Number) JsonPath.read(offRes.getResponse().getContentAsString(), "$.data.id")).longValue();

        mockMvc.perform(get("/api/v1/offboarding-checklists/" + offId)
                        .with(jwtFor("cust-b", "DEPARTMENT_CUSTODIAN")))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/offboarding-checklists/" + offId)
                        .with(jwtFor("cust-a", "DEPARTMENT_CUSTODIAN")))
                .andExpect(status().isOk());
    }
}

