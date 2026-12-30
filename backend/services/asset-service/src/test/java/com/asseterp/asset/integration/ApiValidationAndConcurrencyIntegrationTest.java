package com.asseterp.asset.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.asseterp.asset.asset.persistence.AssetRepository;
import com.asseterp.asset.department.persistence.DepartmentRepository;
import com.asseterp.common.security.KeycloakRealmRoleConverter;
import com.jayway.jsonpath.JsonPath;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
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
class ApiValidationAndConcurrencyIntegrationTest {

    private static final KeycloakRealmRoleConverter ROLE_CONVERTER = new KeycloakRealmRoleConverter();

    @Container
    @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:16-alpine");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private DepartmentRepository departmentRepository;

    @Autowired
    private AssetRepository assetRepository;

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
    void validatesMissingFieldsBadJsonMediaTypeUnknownRoutesAndNotFound() throws Exception {
        // Missing required fields -> 400 VALIDATION_ERROR with fieldErrors
        mockMvc.perform(post("/api/v1/departments")
                        .with(jwtFor("admin-val", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.fieldErrors").exists());

        // Malformed JSON -> 400 VALIDATION_ERROR
        mockMvc.perform(post("/api/v1/departments")
                        .with(jwtFor("admin-val", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{invalid-json"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("VALIDATION_ERROR"));

        // Invalid enum value -> 400 VALIDATION_ERROR
        mockMvc.perform(post("/api/v1/receiving-records")
                        .with(jwtFor("store-val", "STORE_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"receivingReference":"REC-BAD-ENUM","receivingType":"BOGUS","receivedDate":"2026-12-01"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("VALIDATION_ERROR"));

        // Unsupported Content-Type -> 415 UNSUPPORTED_MEDIA_TYPE (no longer 500)
        mockMvc.perform(post("/api/v1/departments")
                        .with(jwtFor("admin-val", "SYSTEM_ADMIN"))
                        .contentType(MediaType.TEXT_PLAIN)
                        .content("code=FIN"))
                .andExpect(status().isUnsupportedMediaType())
                .andExpect(jsonPath("$.errorCode").value("UNSUPPORTED_MEDIA_TYPE"));

        // Invalid query parameter type/enum -> 400 VALIDATION_ERROR
        mockMvc.perform(get("/api/v1/audit-outbox/events")
                        .param("status", "INVALID_STATUS")
                        .with(jwtFor("admin-val", "SYSTEM_ADMIN")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("VALIDATION_ERROR"));

        // Nonexistent resources -> 404 RESOURCE_NOT_FOUND
        mockMvc.perform(get("/api/v1/assets/999999")
                        .with(jwtFor("admin-val", "SYSTEM_ADMIN")))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.errorCode").value("RESOURCE_NOT_FOUND"));
        mockMvc.perform(get("/api/v1/departments/999999")
                        .with(jwtFor("admin-val", "SYSTEM_ADMIN")))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.errorCode").value("RESOURCE_NOT_FOUND"));
        mockMvc.perform(get("/api/v1/transfers/999999")
                        .with(jwtFor("admin-val", "SYSTEM_ADMIN")))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.errorCode").value("RESOURCE_NOT_FOUND"));

        // Unsupported HTTP method -> 405 METHOD_NOT_ALLOWED
        mockMvc.perform(delete("/api/v1/assets/1")
                        .with(jwtFor("admin-val", "SYSTEM_ADMIN")))
                .andExpect(status().isMethodNotAllowed())
                .andExpect(jsonPath("$.errorCode").value("METHOD_NOT_ALLOWED"));

        // Overlong department code -> 400
        String tooLong = "X".repeat(200);
        mockMvc.perform(post("/api/v1/departments")
                        .with(jwtFor("admin-val", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"code":"%s","name":"Too Long"}
                                """.formatted(tooLong)))
                .andExpect(status().isBadRequest());
    }

    @Test
    void enforcesDuplicateConstraintsAndRollsBackFailedRequestsCleanly() throws Exception {
        long deptCountBefore = departmentRepository.count();

        mockMvc.perform(post("/api/v1/departments")
                        .with(jwtFor("admin-dup", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"code":"DUP-DEPT","name":"Original Dept"}
                                """))
                .andExpect(status().isCreated());

        // Duplicate department code -> 409 Conflict, count only increased by 1
        mockMvc.perform(post("/api/v1/departments")
                        .with(jwtFor("admin-dup", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"code":"DUP-DEPT","name":"Duplicate Dept"}
                                """))
                .andExpect(status().isConflict());
        assertThat(departmentRepository.count()).isEqualTo(deptCountBefore + 1);

        // Duplicate receiving reference -> 409 Conflict
        mockMvc.perform(post("/api/v1/receiving-records")
                        .with(jwtFor("store-dup", "STORE_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "receivingReference":"REC-DUP-1",
                                  "receivingType":"PURCHASE",
                                  "receivedDate":"2026-12-01",
                                  "items":[{"itemName":"Monitor","quantity":1}]
                                }
                                """))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/v1/receiving-records")
                        .with(jwtFor("store-dup", "STORE_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "receivingReference":"REC-DUP-1",
                                  "receivingType":"PURCHASE",
                                  "receivedDate":"2026-12-01",
                                  "items":[{"itemName":"Monitor","quantity":1}]
                                }
                                """))
                .andExpect(status().isConflict());

        // Invalid registration referencing nonexistent receivedItemId leaves zero orphan assets
        long assetsBefore = assetRepository.count();
        mockMvc.perform(post("/api/v1/assets")
                        .with(jwtFor("officer-dup", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "receivedItemId":999999,
                                  "name":"Ghost Asset",
                                  "categoryId":999999,
                                  "acquisitionDate":"2026-12-01",
                                  "initialCondition":"NEW"
                                }
                                """))
                .andExpect(status().isNotFound());
        assertThat(assetRepository.count()).isEqualTo(assetsBefore);
    }

    @Test
    void concurrentLaptopAssignmentsRespectRealPostgresAdvisoryLockAndAllowExactlyOne() throws Exception {
        // Setup department, custodian, and LAPTOP category with max 1 active per employee
        MvcResult deptRes = mockMvc.perform(post("/api/v1/departments")
                        .with(jwtFor("admin-cc", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"code":"CC-DEPT","name":"Concurrency Dept"}
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        long deptId = ((Number) JsonPath.read(deptRes.getResponse().getContentAsString(), "$.data.id")).longValue();

        mockMvc.perform(put("/api/v1/role-assignments/users/cust-cc-1")
                        .with(jwtFor("admin-cc", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"cust-cc-1","roleNames":["DEPARTMENT_CUSTODIAN"]}
                                """))
                .andExpect(status().isOk());

        mockMvc.perform(put("/api/v1/custodians/cust-cc-1/department")
                        .with(jwtFor("admin-cc", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"departmentId":%d,"employeeCode":"EMP-CC-1","fullName":"Race Tester"}
                                """.formatted(deptId)))
                .andExpect(status().isOk());

        MvcResult catRes = mockMvc.perform(post("/api/v1/asset-categories")
                        .with(jwtFor("admin-cc", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"code":"CC-LAPTOP","name":"Laptop","maxActivePerEmployee":1}
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        long catId = ((Number) JsonPath.read(catRes.getResponse().getContentAsString(), "$.data.id")).longValue();

        long assetA = createQualifiedRegisteredAsset("REC-CC-A", "Laptop A", "SN-CC-A", catId);
        long assetB = createQualifiedRegisteredAsset("REC-CC-B", "Laptop B", "SN-CC-B", catId);

        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch start = new CountDownLatch(1);
        ExecutorService pool = Executors.newFixedThreadPool(2);
        try {
            Future<Integer> f1 = pool.submit(() -> attemptAssign(assetA, deptId, "cust-cc-1", ready, start));
            Future<Integer> f2 = pool.submit(() -> attemptAssign(assetB, deptId, "cust-cc-1", ready, start));
            ready.await();
            start.countDown();

            List<Integer> statuses = new ArrayList<>(List.of(f1.get(), f2.get()));
            long createdCount = statuses.stream().filter(s -> s == 201).count();
            long rejectedCount = statuses.stream().filter(s -> s == 409 || s == 422).count();
            assertThat(createdCount).as("Exactly one concurrent laptop assignment should succeed: " + statuses).isEqualTo(1);
            assertThat(rejectedCount).as("Second concurrent laptop assignment must be rejected: " + statuses).isEqualTo(1);
        } finally {
            pool.shutdownNow();
        }
    }

    private long createQualifiedRegisteredAsset(String ref, String name, String serial, long catId) throws Exception {
        MvcResult recRes = mockMvc.perform(post("/api/v1/receiving-records")
                        .with(jwtFor("store-cc", "STORE_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "receivingReference":"%s",
                                  "receivingType":"PURCHASE",
                                  "receivedDate":"2026-12-01",
                                  "items":[{"itemName":"%s","quantity":1}]
                                }
                                """.formatted(ref, name)))
                .andExpect(status().isCreated())
                .andReturn();
        long itemId = ((Number) JsonPath.read(recRes.getResponse().getContentAsString(), "$.data.items[0].id")).longValue();

        mockMvc.perform(post("/api/v1/received-items/" + itemId + "/verification")
                        .with(jwtFor("store-cc", "STORE_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"outcome":"VERIFIED","notes":"Checked"}
                                """))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/received-items/" + itemId + "/qualification")
                        .with(jwtFor("officer-cc", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"outcome":"FIXED_ASSET","notes":"Qualified"}
                                """))
                .andExpect(status().isOk());

        MvcResult assetRes = mockMvc.perform(post("/api/v1/assets")
                        .with(jwtFor("officer-cc", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "receivedItemId":%d,
                                  "name":"%s",
                                  "categoryId":%d,
                                  "serialNumber":"%s",
                                  "acquisitionDate":"2026-12-01",
                                  "initialCondition":"NEW"
                                }
                                """.formatted(itemId, name, catId, serial)))
                .andExpect(status().isCreated())
                .andReturn();
        return ((Number) JsonPath.read(assetRes.getResponse().getContentAsString(), "$.data.id")).longValue();
    }

    private int attemptAssign(long assetId, long deptId, String custodian, CountDownLatch ready, CountDownLatch start)
            throws Exception {
        ready.countDown();
        start.await();
        return mockMvc.perform(post("/api/v1/assignments")
                        .with(jwtFor("officer-cc", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"assetId":%d,"departmentId":%d,"custodianSubjectId":"%s"}
                                """.formatted(assetId, deptId, custodian)))
                .andReturn()
                .getResponse()
                .getStatus();
    }
}

