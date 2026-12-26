package com.asseterp.asset.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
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
class DepartmentCustodianManagementIntegrationTest {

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
                .claim("name", subject)
                .build();
        return authentication(ROLE_CONVERTER.convert(jwt));
    }

    private MvcResult registerQualifiedFixedAsset(String tag, String name, Number categoryId) throws Exception {
        MvcResult recRes = mockMvc.perform(post("/api/v1/receiving-records")
                        .with(jwtFor("store-1", "STORE_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "receivingReference":"REC-%s",
                                  "receivingType":"PURCHASE",
                                  "receivedDate":"2026-12-01",
                                  "items":[{"itemName":"%s","quantity":1,"unitCost":900.00}]
                                }
                                """.formatted(tag, name)))
                .andExpect(status().isCreated())
                .andReturn();
        Number itemId = JsonPath.read(recRes.getResponse().getContentAsString(), "$.data.items[0].id");

        mockMvc.perform(post("/api/v1/received-items/" + itemId + "/verification")
                        .with(jwtFor("store-1", "STORE_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"outcome":"VERIFIED","notes":"Checked"}
                                """))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/received-items/" + itemId + "/qualification")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"outcome":"FIXED_ASSET","notes":"Capitalized"}
                                """))
                .andExpect(status().isOk());

        MvcResult assetRes = mockMvc.perform(post("/api/v1/assets")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "receivedItemId": %d,
                                  "name": "%s",
                                  "categoryId": %d,
                                  "initialCondition": "NEW"
                                }
                                """.formatted(itemId.longValue(), name, categoryId.longValue())))
                .andExpect(status().isCreated())
                .andReturn();
        return assetRes;
    }

    @Test
    void enforcesDepartmentCustodianRelationshipMultiCustodianScopingAndHistory() throws Exception {
        // 1. Create active & inactive departments + unique name/code enforcement
        MvcResult csRes = mockMvc.perform(post("/api/v1/departments")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"code":"CS-DEPT","name":"Computer Science","description":"CS Department"}
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        Long csDeptId = ((Number) JsonPath.read(csRes.getResponse().getContentAsString(), "$.data.id")).longValue();

        // Duplicate name rejected
        mockMvc.perform(post("/api/v1/departments")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"code":"CS-DUP","name":"computer science","description":"Duplicate"}
                                """))
                .andExpect(status().isConflict());

        MvcResult mathRes = mockMvc.perform(post("/api/v1/departments")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"code":"MATH-DEPT","name":"Mathematics","description":"Math Department"}
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        Long mathDeptId = ((Number) JsonPath.read(mathRes.getResponse().getContentAsString(), "$.data.id")).longValue();

        MvcResult inactiveDeptRes = mockMvc.perform(post("/api/v1/departments")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"code":"ARCHIVED","name":"Archived Dept","description":"To deactivate"}
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        Long inactiveDeptId = ((Number) JsonPath.read(inactiveDeptRes.getResponse().getContentAsString(), "$.data.id")).longValue();

        mockMvc.perform(patch("/api/v1/departments/" + inactiveDeptId + "/deactivation")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN")))
                .andExpect(status().isNoContent());

        // Activation & reactivation works
        mockMvc.perform(patch("/api/v1/departments/" + mathDeptId + "/deactivation")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN")))
                .andExpect(status().isNoContent());
        mockMvc.perform(patch("/api/v1/departments/" + mathDeptId + "/activation")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.active").value(true));

        // 2. Role validation: non-custodian user cannot be associated as custodian
        mockMvc.perform(put("/api/v1/role-assignments/users/non-custodian-1")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"storeuser","roleNames":["STORE_OFFICER"]}
                                """))
                .andExpect(status().isOk());

        mockMvc.perform(put("/api/v1/custodians/non-custodian-1/department")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"departmentId":%d,"employeeCode":"EMP-NONCUST","fullName":"Store User"}
                                """.formatted(csDeptId)))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errorCode").value("CUSTODIAN_ROLE_REQUIRED"));

        // 3. Associate 3 custodians (Abebe, Hana, Dawit) with Computer Science & 1 custodian with Math
        for (String[] c : List.of(
                new String[]{"abebe-sub", "EMP-ABE", "Abebe Bekele"},
                new String[]{"hana-sub", "EMP-HANA", "Hana Tadesse"},
                new String[]{"dawit-sub", "EMP-DAWIT", "Dawit Girma"})) {
            mockMvc.perform(put("/api/v1/role-assignments/users/" + c[0])
                            .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {"username":"%s","roleNames":["DEPARTMENT_CUSTODIAN"]}
                                    """.formatted(c[0])))
                    .andExpect(status().isOk());
            mockMvc.perform(put("/api/v1/custodians/" + c[0] + "/department")
                            .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {"departmentId":%d,"employeeCode":"%s","fullName":"%s"}
                                    """.formatted(csDeptId, c[1], c[2])))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.departmentCode").value("CS-DEPT"));
        }

        // Reject associating custodian to inactive department
        mockMvc.perform(put("/api/v1/role-assignments/users/math-cust")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"math-cust","roleNames":["DEPARTMENT_CUSTODIAN"]}
                                """))
                .andExpect(status().isOk());
        mockMvc.perform(put("/api/v1/custodians/math-cust/department")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"departmentId":%d,"employeeCode":"EMP-MATH","fullName":"Math Custodian"}
                                """.formatted(inactiveDeptId)))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errorCode").value("DEPARTMENT_INACTIVE"));

        mockMvc.perform(put("/api/v1/custodians/math-cust/department")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"departmentId":%d,"employeeCode":"EMP-MATH","fullName":"Math Custodian"}
                                """.formatted(mathDeptId)))
                .andExpect(status().isOk());

        // Department custodians & summary reflect 3 custodians under CS
        mockMvc.perform(get("/api/v1/departments/" + csDeptId + "/summary")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.activeCustodianCount").value(3))
                .andExpect(jsonPath("$.data.custodians.length()").value(3));

        // 4. Register category (SYSTEM_ADMIN only) + 3 CS assets
        MvcResult catRes = mockMvc.perform(post("/api/v1/asset-categories")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"code":"IT-COMP","name":"Computing Equipment"}
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        Number catId = JsonPath.read(catRes.getResponse().getContentAsString(), "$.data.id");

        MvcResult abebeAssetRes = registerQualifiedFixedAsset("AST-CS-ABE", "Abebe Desktop", catId);
        Number abebeAssetId = JsonPath.read(abebeAssetRes.getResponse().getContentAsString(), "$.data.id");
        String abebeAssetTag = JsonPath.read(abebeAssetRes.getResponse().getContentAsString(), "$.data.assetTag");
        Number hanaAssetId = JsonPath.read(registerQualifiedFixedAsset("AST-CS-HAN", "Hana Laptop", catId)
                .getResponse().getContentAsString(), "$.data.id");
        Number dawitAssetId = JsonPath.read(registerQualifiedFixedAsset("AST-CS-DAW", "Dawit Projector", catId)
                .getResponse().getContentAsString(), "$.data.id");

        // 5. Backend assignment validations: inactive dept, wrong dept custodian, non-custodian
        mockMvc.perform(post("/api/v1/assignments")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"assetId":%d,"departmentId":%d,"custodianSubjectId":"abebe-sub"}
                                """.formatted(abebeAssetId.longValue(), inactiveDeptId)))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errorCode").value("DEPARTMENT_INACTIVE"));

        mockMvc.perform(post("/api/v1/assignments")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"assetId":%d,"departmentId":%d,"custodianSubjectId":"math-cust"}
                                """.formatted(abebeAssetId.longValue(), csDeptId)))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errorCode").value("CUSTODIAN_DEPARTMENT_MISMATCH"));

        mockMvc.perform(post("/api/v1/assignments")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"assetId":%d,"departmentId":%d,"custodianSubjectId":"non-custodian-1"}
                                """.formatted(abebeAssetId.longValue(), csDeptId)))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errorCode").value("CUSTODIAN_ROLE_REQUIRED"));

        // 6. Valid assignments for Abebe, Hana, Dawit in CS -> confirmation
        Number abebeAsgId = ((Number) JsonPath.read(mockMvc.perform(post("/api/v1/assignments")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"assetId":%d,"departmentId":%d,"custodianSubjectId":"abebe-sub"}
                                """.formatted(abebeAssetId.longValue(), csDeptId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status").value("PENDING_CONFIRMATION"))
                .andReturn().getResponse().getContentAsString(), "$.data.id")).longValue();

        Number hanaAsgId = ((Number) JsonPath.read(mockMvc.perform(post("/api/v1/assignments")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"assetId":%d,"departmentId":%d,"custodianSubjectId":"hana-sub"}
                                """.formatted(hanaAssetId.longValue(), csDeptId)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString(), "$.data.id")).longValue();

        Number dawitAsgId = ((Number) JsonPath.read(mockMvc.perform(post("/api/v1/assignments")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"assetId":%d,"departmentId":%d,"custodianSubjectId":"dawit-sub"}
                                """.formatted(dawitAssetId.longValue(), csDeptId)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString(), "$.data.id")).longValue();

        // Hana cannot confirm Abebe's assignment
        mockMvc.perform(post("/api/v1/assignments/" + abebeAsgId + "/confirmation")
                        .with(jwtFor("hana-sub", "DEPARTMENT_CUSTODIAN")))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/assignments/" + abebeAsgId + "/confirmation")
                        .with(jwtFor("abebe-sub", "DEPARTMENT_CUSTODIAN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("ACTIVE"));
        mockMvc.perform(post("/api/v1/assignments/" + hanaAsgId + "/confirmation")
                        .with(jwtFor("hana-sub", "DEPARTMENT_CUSTODIAN")))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/assignments/" + dawitAsgId + "/confirmation")
                        .with(jwtFor("dawit-sub", "DEPARTMENT_CUSTODIAN")))
                .andExpect(status().isOk());

        // 7. Strict custodian scoping vs department-level view
        mockMvc.perform(get("/api/v1/assets")
                        .with(jwtFor("abebe-sub", "DEPARTMENT_CUSTODIAN"))
                        .param("custodianSubjectId", "hana-sub")
                        .param("departmentId", csDeptId.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(1))
                .andExpect(jsonPath("$.data.content[0].assetTag").value(abebeAssetTag));

        mockMvc.perform(get("/api/v1/assets/" + hanaAssetId.longValue())
                        .with(jwtFor("abebe-sub", "DEPARTMENT_CUSTODIAN")))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/custodians/hana-sub/assets")
                        .with(jwtFor("abebe-sub", "DEPARTMENT_CUSTODIAN")))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/assets")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .param("departmentId", csDeptId.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(3));

        // 8. Reassign Abebe to MATH -> preserves history & existing CS assignment, blocks deletion
        mockMvc.perform(put("/api/v1/custodians/abebe-sub/department")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"departmentId":%d,"reason":"Faculty rotation"}
                                """.formatted(mathDeptId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.departmentCode").value("MATH-DEPT"));

        mockMvc.perform(get("/api/v1/custodians/abebe-sub/department-history")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(2));

        // Existing assignment stays in CS-DEPT!
        MvcResult abebeHistory = mockMvc.perform(get("/api/v1/custodians/abebe-sub/assets")
                        .with(jwtFor("abebe-sub", "DEPARTMENT_CUSTODIAN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[0].departmentCode").value("CS-DEPT"))
                .andReturn();
        assertThat(JsonPath.<String>read(abebeHistory.getResponse().getContentAsString(), "$.data.content[0].status"))
                .isEqualTo("ACTIVE");

        // Physical deletions blocked with 409 Conflict
        mockMvc.perform(delete("/api/v1/departments/" + csDeptId)
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN")))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("DEPARTMENT_IN_USE"));

        mockMvc.perform(delete("/api/v1/custodians/abebe-sub")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN")))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("CUSTODIAN_HAS_HISTORY"));
    }

    @Test
    void associatesCustodianDirectlyViaUserAccountWorkflowAndPreservesHistoryOnRoleOrDeptChange()
            throws Exception {
        MvcResult dept1Res = mockMvc.perform(post("/api/v1/departments")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"code":"UA-CS","name":"UA Computer Science","description":"CS"}
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        Long dept1Id = ((Number) JsonPath.read(dept1Res.getResponse().getContentAsString(), "$.data.id")).longValue();

        MvcResult dept2Res = mockMvc.perform(post("/api/v1/departments")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"code":"UA-PHY","name":"UA Physics","description":"Physics"}
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        Long dept2Id = ((Number) JsonPath.read(dept2Res.getResponse().getContentAsString(), "$.data.id")).longValue();

        MvcResult inactiveRes = mockMvc.perform(post("/api/v1/departments")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"code":"UA-OLD","name":"UA Archived","description":"Old"}
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        Long inactiveId = ((Number) JsonPath.read(inactiveRes.getResponse().getContentAsString(), "$.data.id")).longValue();
        mockMvc.perform(patch("/api/v1/departments/" + inactiveId + "/deactivation")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN")))
                .andExpect(status().isNoContent());

        // 1. DEPARTMENT_CUSTODIAN requires an active department
        mockMvc.perform(put("/api/v1/users/ua-cust-1/association")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"selam","fullName":"Selam Tesfaye","email":"selam@univ.edu","enabled":true,"roleNames":["DEPARTMENT_CUSTODIAN"]}
                                """))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errorCode").value("DEPARTMENT_REQUIRED_FOR_CUSTODIAN"));

        // 2. Inactive department rejected
        mockMvc.perform(put("/api/v1/users/ua-cust-1/association")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"departmentId":%d,"username":"selam","fullName":"Selam Tesfaye","enabled":true,"roleNames":["DEPARTMENT_CUSTODIAN"]}
                                """.formatted(inactiveId)))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errorCode").value("DEPARTMENT_INACTIVE"));

        // 3. Non-custodian role succeeds without department
        mockMvc.perform(put("/api/v1/users/ua-store-1/association")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"bereket","fullName":"Bereket Store","enabled":true,"roleNames":["STORE_OFFICER"]}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.username").value("bereket"))
                .andExpect(jsonPath("$.data.departmentId").doesNotExist());

        // 4. Valid custodian creation via User Accounts association auto-links Employee + Department + Roles
        mockMvc.perform(put("/api/v1/users/ua-cust-1/association")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"departmentId":%d,"username":"selam","fullName":"Selam Tesfaye","email":"selam@univ.edu","enabled":true,"roleNames":["DEPARTMENT_CUSTODIAN"]}
                                """.formatted(dept1Id)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.departmentCode").value("UA-CS"))
                .andExpect(jsonPath("$.data.employeeCode").isNotEmpty());

        // Asset Officer immediately sees Selam in UA-CS custodians
        mockMvc.perform(get("/api/v1/departments/" + dept1Id + "/custodians")
                        .with(jwtFor("officer-1", "ASSET_OFFICER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].keycloakUserId").value("ua-cust-1"));

        // User directory shows department & roles
        mockMvc.perform(get("/api/v1/users/directory")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[?(@.keycloakUserId=='ua-cust-1')].departmentCode").value("UA-CS"));

        // 5. Assign asset to Selam in UA-CS & confirm receipt (category created by SYSTEM_ADMIN)
        MvcResult catRes = mockMvc.perform(post("/api/v1/asset-categories")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"code":"UA-LAB","name":"Lab Gear"}
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        Number catId = JsonPath.read(catRes.getResponse().getContentAsString(), "$.data.id");
        Number assetId = JsonPath.read(registerQualifiedFixedAsset("AST-UA-1", "Oscilloscope", catId)
                .getResponse().getContentAsString(), "$.data.id");

        Number asgId = ((Number) JsonPath.read(mockMvc.perform(post("/api/v1/assignments")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"assetId":%d,"departmentId":%d,"custodianSubjectId":"ua-cust-1"}
                                """.formatted(assetId.longValue(), dept1Id)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString(), "$.data.id")).longValue();

        mockMvc.perform(post("/api/v1/assignments/" + asgId + "/confirmation")
                        .with(jwtFor("ua-cust-1", "DEPARTMENT_CUSTODIAN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("ACTIVE"));

        // 6. Updating Selam's department to UA-PHY preserves historical assignment in UA-CS
        mockMvc.perform(put("/api/v1/users/ua-cust-1/association")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"departmentId":%d,"username":"selam","fullName":"Selam Tesfaye","enabled":true,"roleNames":["DEPARTMENT_CUSTODIAN"],"reason":"Transferred unit"}
                                """.formatted(dept2Id)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.departmentCode").value("UA-PHY"));

        mockMvc.perform(get("/api/v1/custodians/ua-cust-1/assets")
                        .with(jwtFor("ua-cust-1", "DEPARTMENT_CUSTODIAN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[0].departmentCode").value("UA-CS"));

        // 7. Removing DEPARTMENT_CUSTODIAN role revokes custodian eligibility while preserving history
        mockMvc.perform(put("/api/v1/users/ua-cust-1/association")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"departmentId":%d,"username":"selam","fullName":"Selam Tesfaye","enabled":true,"roleNames":["STORE_OFFICER"]}
                                """.formatted(dept2Id)))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/departments/" + dept2Id + "/custodians")
                        .with(jwtFor("officer-1", "ASSET_OFFICER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(0));

        Number asset2Id = JsonPath.read(registerQualifiedFixedAsset("AST-UA-2", "Bench Meter", catId)
                .getResponse().getContentAsString(), "$.data.id");
        mockMvc.perform(post("/api/v1/assignments")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"assetId":%d,"departmentId":%d,"custodianSubjectId":"ua-cust-1"}
                                """.formatted(asset2Id.longValue(), dept2Id)))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errorCode").value("CUSTODIAN_ROLE_REQUIRED"));
    }
}
