package com.asseterp.asset.integration;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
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
class RbacAndAuthorizationIntegrationTest {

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
                .build();
        return authentication(ROLE_CONVERTER.convert(jwt));
    }

    @Test
    void enforcesRolePermissionCrudDynamicBackendAuthorizationAndSecurityGuardrails() throws Exception {
        // 1. Seeded catalog exposes permissions and all seven protected actor roles
        mockMvc.perform(get("/api/v1/permissions").with(jwtFor("admin-1", "SYSTEM_ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(66));

        MvcResult listRolesRes = mockMvc.perform(get("/api/v1/roles")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .param("size", "20"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(7))
                .andReturn();

        Long systemAdminRoleId = JsonPath.read(
                listRolesRes.getResponse().getContentAsString(),
                "$.data.content[?(@.name=='SYSTEM_ADMIN')].id"
        ).toString().replaceAll("[\\[\\]]", "").trim().transform(Long::valueOf);

        // 2. Unauthorized actors cannot manage roles or permissions
        mockMvc.perform(post("/api/v1/roles")
                        .with(jwtFor("asset-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name":"ILLEGAL_ROLE",
                                  "actorCategory":"ASSET_OFFICER",
                                  "permissionCodes":["ASSET_READ"]
                                }
                                """))
                .andExpect(status().isForbidden());

        mockMvc.perform(delete("/api/v1/roles/" + systemAdminRoleId)
                        .with(jwtFor("auditor-1", "AUDITOR")))
                .andExpect(status().isForbidden());

        // 3. Enforce AUDITOR read-only restriction and non-admin privilege escalation prevention
        mockMvc.perform(post("/api/v1/roles")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name":"AUDITOR_WRITER",
                                  "actorCategory":"AUDITOR",
                                  "permissionCodes":["ASSET_READ","ASSET_REGISTER_UPDATE"]
                                }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("AUDITOR_READ_ONLY_VIOLATION"));

        mockMvc.perform(post("/api/v1/roles")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name":"ESCALATED_STORE",
                                  "actorCategory":"STORE_OFFICER",
                                  "permissionCodes":["ASSET_READ","ROLE_CREATE"]
                                }
                                """))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("PRIVILEGE_ESCALATION_BLOCKED"));

        // 4. Protected system role cannot be deleted or stripped of critical admin governance permissions
        mockMvc.perform(delete("/api/v1/roles/" + systemAdminRoleId)
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN")))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("SYSTEM_ROLE_PROTECTED"));

        mockMvc.perform(put("/api/v1/roles/" + systemAdminRoleId)
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "description":"Attempt strip",
                                  "active":true,
                                  "permissionCodes":["ASSET_READ"]
                                }
                                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("CRITICAL_ADMIN_PERMISSION_REQUIRED"));

        // 5. Create custom role JUNIOR_STORE_CLERK without RECEIVING_VERIFY and test dynamic backend authorization
        MvcResult createCustomRes = mockMvc.perform(post("/api/v1/roles")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name":"JUNIOR_STORE_CLERK",
                                  "displayName":"Junior Store Clerk",
                                  "actorCategory":"STORE_OFFICER",
                                  "description":"Can log incoming receipts without final verification",
                                  "active":true,
                                  "permissionCodes":["ASSET_READ","RECEIVING_READ","RECEIVING_CREATE"]
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.name").value("JUNIOR_STORE_CLERK"))
                .andExpect(jsonPath("$.data.actorCategory").value("STORE_OFFICER"))
                .andReturn();

        Long customRoleId = ((Number) JsonPath.read(
                createCustomRes.getResponse().getContentAsString(), "$.data.id")).longValue();

        // Duplicate role name is rejected
        mockMvc.perform(post("/api/v1/roles")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name":"junior_store_clerk",
                                  "actorCategory":"STORE_OFFICER",
                                  "permissionCodes":["ASSET_READ"]
                                }
                                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("ROLE_NAME_EXISTS"));

        // Custom role holder resolves exact actorCategory & permissions via /my-access
        mockMvc.perform(get("/api/v1/roles/my-access")
                        .with(jwtFor("clerk-1", "JUNIOR_STORE_CLERK")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.actorCategories[0]").value("STORE_OFFICER"))
                .andExpect(jsonPath("$.data.permissions.length()").value(3));

        // Holder CAN create receiving records (RECEIVING_CREATE granted)
        MvcResult recRes = mockMvc.perform(post("/api/v1/receiving-records")
                        .with(jwtFor("clerk-1", "JUNIOR_STORE_CLERK"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "receivingReference":"REC-RBAC-001",
                                  "receivingType":"PURCHASE",
                                  "sourceReference":"PO-RBAC-001",
                                  "sourceName":"Acme Hardware",
                                  "receivedDate":"2026-12-16"
                                }
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        Long recId = ((Number) JsonPath.read(recRes.getResponse().getContentAsString(), "$.data.id")).longValue();

        MvcResult itemRes = mockMvc.perform(post("/api/v1/received-items")
                        .with(jwtFor("clerk-1", "JUNIOR_STORE_CLERK"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "receivingRecordId":%d,
                                  "itemName":"Barcode Scanner",
                                  "quantity":2,
                                  "unitCost":120.00
                                }
                                """.formatted(recId)))
                .andExpect(status().isCreated())
                .andReturn();
        Long itemId = ((Number) JsonPath.read(itemRes.getResponse().getContentAsString(), "$.data.id")).longValue();

        // Holder CANNOT verify received item yet (RECEIVING_VERIFY not granted)
        mockMvc.perform(post("/api/v1/received-items/" + itemId + "/verification")
                        .with(jwtFor("clerk-1", "JUNIOR_STORE_CLERK"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"outcome":"VERIFIED","notes":"Attempting premature verify"}
                                """))
                .andExpect(status().isForbidden());

        // Edit custom role to grant RECEIVING_VERIFY -> immediately succeeds on next call
        mockMvc.perform(put("/api/v1/roles/" + customRoleId)
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "displayName":"Junior Store Clerk",
                                  "description":"Updated with verify",
                                  "active":true,
                                  "permissionCodes":["ASSET_READ","RECEIVING_READ","RECEIVING_CREATE","RECEIVING_VERIFY"]
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.permissions.length()").value(4));

        mockMvc.perform(post("/api/v1/received-items/" + itemId + "/verification")
                        .with(jwtFor("clerk-1", "JUNIOR_STORE_CLERK"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"outcome":"VERIFIED","notes":"Verified after permission grant"}
                                """))
                .andExpect(status().isOk());

        // Remove RECEIVING_CREATE -> next create attempt is rejected with 403 Forbidden
        mockMvc.perform(put("/api/v1/roles/" + customRoleId)
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "displayName":"Junior Store Clerk",
                                  "description":"Read & verify only",
                                  "active":true,
                                  "permissionCodes":["ASSET_READ","RECEIVING_READ","RECEIVING_VERIFY"]
                                }
                                """))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/receiving-records")
                        .with(jwtFor("clerk-1", "JUNIOR_STORE_CLERK"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "receivingReference":"REC-RBAC-002",
                                  "receivingType":"PURCHASE",
                                  "sourceReference":"PO-RBAC-002",
                                  "sourceName":"Acme Hardware",
                                  "receivedDate":"2026-12-16"
                                }
                                """))
                .andExpect(status().isForbidden());

        // 6. User role assignment tracking + deletion protection + last-admin safeguard
        mockMvc.perform(put("/api/v1/role-assignments/users/clerk-1")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"clerk1","roleIds":[%d]}
                                """.formatted(customRoleId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.assignments.length()").value(1));

        // Cannot delete role currently assigned to clerk-1
        mockMvc.perform(delete("/api/v1/roles/" + customRoleId)
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN")))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("ROLE_IN_USE"));

        // Unassign user -> delete succeeds cleanly
        mockMvc.perform(put("/api/v1/role-assignments/users/clerk-1")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"clerk1","roleIds":[]}
                                """))
                .andExpect(status().isOk());

        mockMvc.perform(delete("/api/v1/roles/" + customRoleId)
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN")))
                .andExpect(status().isNoContent());

        // Last active SYSTEM_ADMIN safeguard
        mockMvc.perform(put("/api/v1/role-assignments/users/only-admin")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"onlyadmin","roleIds":[%d]}
                                """.formatted(systemAdminRoleId)))
                .andExpect(status().isOk());

        mockMvc.perform(put("/api/v1/role-assignments/users/only-admin")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"onlyadmin","roleIds":[]}
                                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("LAST_SYSTEM_ADMIN"));
    }
}
