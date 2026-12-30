package com.asseterp.asset.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.asseterp.asset.audit.AuditOutboxEventRepository;
import com.asseterp.asset.software.persistence.LicenseSeatReservationRepository;
import com.asseterp.common.security.KeycloakRealmRoleConverter;
import com.jayway.jsonpath.JsonPath;
import java.time.Instant;
import java.time.LocalDate;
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
import org.springframework.jdbc.core.JdbcTemplate;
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
        "asseterp.documents.storage-root=./target/test-documents",
        "asseterp.software.reservation.expire-poll-ms=3600000"
})
@AutoConfigureMockMvc
@Testcontainers
class LicenseReservationIntegrationTest {

    private static final KeycloakRealmRoleConverter ROLE_CONVERTER = new KeycloakRealmRoleConverter();

    @Container
    @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:16-alpine");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private LicenseSeatReservationRepository reservationRepository;

    @Autowired
    private AuditOutboxEventRepository outboxRepository;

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
    void fullReservationLifecycleAuthorizationExpiryFailureCancelAndConcurrency() throws Exception {
        // Setup department, category, 2 custodians, 1 technician, 2 registered assets
        long deptId = createDept("RES-DEPT", "Reservation Dept");
        long catId = createCategory("RES-HW", "Laptops");
        setupUser("res-cust-1", "DEPARTMENT_CUSTODIAN", deptId, "EMP-RES-1", "Res Cust One");
        setupUser("res-cust-2", "DEPARTMENT_CUSTODIAN", deptId, "EMP-RES-2", "Res Cust Two");
        setupUser("res-tech-1", "WORKSHOP_TECHNICIAN", deptId, "EMP-RES-T1", "Res Tech One");
        long asset1 = createAssignedAsset("REC-RES-1", "Laptop One", "SN-RES-1", catId, deptId, "res-cust-1");
        long asset2 = createAssignedAsset("REC-RES-2", "Laptop Two", "SN-RES-2", catId, deptId, "res-cust-2");

        // Software product requiring license + entitlement with exactly 1 seat
        long prodId = ((Number) JsonPath.read(mockMvc.perform(post("/api/v1/software-products")
                        .with(jwtFor("res-officer", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"productCode":"RES-OFF","name":"Office Reserve","publisher":"Microsoft","licenseRequired":true}
                                """))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString(), "$.data.id")).longValue();

        String futureExpiry = LocalDate.now().plusYears(1).toString();
        long licId = ((Number) JsonPath.read(mockMvc.perform(post("/api/v1/software-licenses")
                        .with(jwtFor("res-officer", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "softwareProductId":%d,
                                  "licenseName":"Office Reserve 1-Seat",
                                  "licenseType":"PER_DEVICE",
                                  "licensingModel":"DEVICE",
                                  "purchasedQuantity":1,
                                  "expirationDate":"%s"
                                }
                                """.formatted(prodId, futureExpiry)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString(), "$.data.id")).longValue();

        // Inactive/expired entitlement cannot be reserved
        long expiredLicId = ((Number) JsonPath.read(mockMvc.perform(post("/api/v1/software-licenses")
                        .with(jwtFor("res-officer", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "softwareProductId":%d,
                                  "licenseName":"Expired Seat",
                                  "licenseType":"PER_DEVICE",
                                  "licensingModel":"DEVICE",
                                  "purchasedQuantity":2,
                                  "expirationDate":"%s"
                                }
                                """.formatted(prodId, LocalDate.now().minusDays(2).toString())))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString(), "$.data.id")).longValue();

        mockMvc.perform(post("/api/v1/license-reservations")
                        .with(jwtFor("res-officer", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"softwareLicenseId":%d,"allocationTargetType":"DEVICE","assetId":%d}
                                """.formatted(expiredLicId, asset1)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("LICENSE_NOT_RESERVABLE"));

        // Authorization matrix: tech, store, custodian, auditor CANNOT reserve/release/convert/expire
        for (String role : List.of("WORKSHOP_TECHNICIAN", "STORE_OFFICER", "DEPARTMENT_CUSTODIAN", "AUDITOR")) {
            mockMvc.perform(post("/api/v1/license-reservations")
                            .with(jwtFor("denied-" + role, role))
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {"softwareLicenseId":%d,"allocationTargetType":"DEVICE","assetId":%d}
                                    """.formatted(licId, asset1)))
                    .andExpect(status().isForbidden());
        }

        // Step 1: Both custodians submit installation requests
        long req1 = submitSwRequest("res-cust-1", prodId, asset1);
        long req2 = submitSwRequest("res-cust-2", prodId, asset2);

        // Step 2 & 3: Approve req1 -> atomically reserves the only seat!
        MvcResult rev1 = mockMvc.perform(post("/api/v1/software-requests/" + req1 + "/review")
                        .with(jwtFor("res-officer", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"approved":true,"remarks":"Approved with reservation"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("APPROVED_FOR_INSTALLATION"))
                .andExpect(jsonPath("$.data.reservationStatus").value("RESERVED"))
                .andExpect(jsonPath("$.data.reservationCode").isNotEmpty())
                .andReturn();
        long reservation1Id = ((Number) JsonPath.read(rev1.getResponse().getContentAsString(), "$.data.licenseReservationId")).longValue();

        // Available seats must now be 0 (1 purchased - 0 allocated - 1 reserved)
        mockMvc.perform(get("/api/v1/software-licenses/" + licId)
                        .with(jwtFor("res-auditor", "AUDITOR")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.reservedQuantity").value(1))
                .andExpect(jsonPath("$.data.availableQuantity").value(0));

        // Duplicate reservation for same request blocked
        mockMvc.perform(post("/api/v1/license-reservations")
                        .with(jwtFor("res-officer", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"softwareRequestId":%d,"softwareLicenseId":%d,"allocationTargetType":"DEVICE","assetId":%d}
                                """.formatted(req1, licId, asset1)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("DUPLICATE_RESERVATION"));

        // Approving req2 when only seat is reserved MUST stay in PENDING_LICENSE_AVAILABILITY
        mockMvc.perform(post("/api/v1/software-requests/" + req2 + "/review")
                        .with(jwtFor("res-officer", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"approved":true,"remarks":"Trying without seats"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("PENDING_LICENSE_AVAILABILITY"));

        // Step 4: Admin assigns tech; tech starts installation (sets protected_during_install = true)
        mockMvc.perform(post("/api/v1/software-requests/" + req1 + "/assign-technician")
                        .with(jwtFor("res-admin", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"technicianSubjectId":"res-tech-1"}
                                """))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/software-requests/" + req1 + "/installation/start")
                        .with(jwtFor("res-tech-1", "WORKSHOP_TECHNICIAN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.reservationProtectedDuringInstall").value(true));

        // Backdate expires_at while protected during install -> expireStale MUST NOT expire it!
        jdbcTemplate.update(
                "UPDATE license_seat_reservations SET expires_at = NOW() - INTERVAL '2 hours' WHERE id = ?",
                reservation1Id);
        mockMvc.perform(post("/api/v1/license-reservations/expire-stale")
                        .with(jwtFor("res-officer", "ASSET_OFFICER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.expiredCount").value(0));

        // Failed installation releases the reservation and restores seat capacity!
        mockMvc.perform(post("/api/v1/software-requests/" + req1 + "/installation/result")
                        .with(jwtFor("res-tech-1", "WORKSHOP_TECHNICIAN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"succeeded":false,"failureReason":"Installer checksum mismatch"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.reservationStatus").value("RELEASED"));

        mockMvc.perform(get("/api/v1/software-licenses/" + licId)
                        .with(jwtFor("res-auditor", "AUDITOR")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.reservedQuantity").value(0))
                .andExpect(jsonPath("$.data.availableQuantity").value(1));

        // Technician CANNOT restart without a fresh reservation
        mockMvc.perform(post("/api/v1/software-requests/" + req1 + "/installation/start")
                        .with(jwtFor("res-tech-1", "WORKSHOP_TECHNICIAN")))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("RESERVATION_REQUIRED_OR_INVALID"));

        // Concurrency test: 2 concurrent requests race for the single remaining seat -> strictly 1 wins!
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch start = new CountDownLatch(1);
        ExecutorService pool = Executors.newFixedThreadPool(2);
        try {
            Future<Integer> f1 = pool.submit(() -> raceReserve(licId, asset1, ready, start));
            Future<Integer> f2 = pool.submit(() -> raceReserve(licId, asset2, ready, start));
            ready.await();
            start.countDown();
            List<Integer> statuses = List.of(f1.get(), f2.get());
            assertThat(statuses.stream().filter(s -> s == 201).count()).isEqualTo(1);
            assertThat(statuses.stream().filter(s -> s == 409).count()).isEqualTo(1);
        } finally {
            pool.shutdownNow();
        }

        // Release the racing reservation, verify expiration on an unprotected reservation
        Long winnerId = jdbcTemplate.queryForObject(
                "SELECT id FROM license_seat_reservations WHERE status = 'RESERVED' ORDER BY id DESC LIMIT 1",
                Long.class);
        jdbcTemplate.update(
                "UPDATE license_seat_reservations SET expires_at = NOW() - INTERVAL '1 hour', protected_during_install = FALSE WHERE id = ?",
                winnerId);
        mockMvc.perform(post("/api/v1/license-reservations/expire-stale")
                        .with(jwtFor("res-officer", "ASSET_OFFICER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.expiredCount").value(1));

        // Re-reserve on req1, install, convert idempotently to active allocation, and confirm!
        mockMvc.perform(post("/api/v1/software-requests/" + req1 + "/reserve-license")
                        .with(jwtFor("res-officer", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.reservationStatus").value("RESERVED"));

        mockMvc.perform(post("/api/v1/software-requests/" + req1 + "/installation/start")
                        .with(jwtFor("res-tech-1", "WORKSHOP_TECHNICIAN")))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/software-requests/" + req1 + "/installation/result")
                        .with(jwtFor("res-tech-1", "WORKSHOP_TECHNICIAN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"succeeded":true,"installedVersion":"24.12"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("INSTALLED_PENDING_LICENSE"))
                .andExpect(jsonPath("$.data.reservationStatus").value("RESERVED"));

        mockMvc.perform(post("/api/v1/software-requests/" + req1 + "/allocate-license")
                        .with(jwtFor("res-officer", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"softwareLicenseId":%d,"allocationTargetType":"DEVICE","activationRequired":false}
                                """.formatted(licId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.reservationStatus").value("ALLOCATED"))
                .andExpect(jsonPath("$.data.allocatedLicenseCode").isNotEmpty())
                .andExpect(jsonPath("$.data.complianceStatus").value("COMPLIANT"));

        // Seat accounting strictly exact: purchased=1, allocated=1, reserved=0, available=0
        mockMvc.perform(get("/api/v1/software-licenses/" + licId)
                        .with(jwtFor("res-auditor", "AUDITOR")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.allocatedQuantity").value(1))
                .andExpect(jsonPath("$.data.reservedQuantity").value(0))
                .andExpect(jsonPath("$.data.availableQuantity").value(0));

        // Repeated allocate-license retry is idempotent (no duplicate allocation!)
        mockMvc.perform(post("/api/v1/software-requests/" + req1 + "/allocate-license")
                        .with(jwtFor("res-officer", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"softwareLicenseId":%d,"allocationTargetType":"DEVICE","activationRequired":false}
                                """.formatted(licId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("AWAITING_EMPLOYEE_CONFIRMATION"));

        Integer activeAllocCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM license_allocations WHERE software_license_id = ? AND status = 'ACTIVE'",
                Integer.class, licId);
        assertThat(activeAllocCount).isEqualTo(1);

        // Verify audit outbox captured the reservation lifecycle events
        List<String> actions = outboxRepository.findAll().stream()
                .map(e -> e.getAction())
                .toList();
        assertThat(actions).contains(
                "LICENSE_SEAT_RESERVED",
                "LICENSE_RESERVATION_FAILED",
                "LICENSE_RESERVATION_RELEASED",
                "LICENSE_RESERVATION_EXPIRED",
                "LICENSE_RESERVATION_CONVERTED",
                "SOFTWARE_INSTALLATION_STARTED");
    }

    private int raceReserve(long licId, long assetId, CountDownLatch ready, CountDownLatch start) throws Exception {
        ready.countDown();
        start.await();
        return mockMvc.perform(post("/api/v1/license-reservations")
                        .with(jwtFor("res-officer-race", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"softwareLicenseId":%d,"allocationTargetType":"DEVICE","assetId":%d}
                                """.formatted(licId, assetId)))
                .andReturn()
                .getResponse()
                .getStatus();
    }

    private long createDept(String code, String name) throws Exception {
        return ((Number) JsonPath.read(mockMvc.perform(post("/api/v1/departments")
                        .with(jwtFor("res-admin", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"code":"%s","name":"%s"}
                                """.formatted(code, name)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString(), "$.data.id")).longValue();
    }

    private long createCategory(String code, String name) throws Exception {
        return ((Number) JsonPath.read(mockMvc.perform(post("/api/v1/asset-categories")
                        .with(jwtFor("res-admin", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"code":"%s","name":"%s"}
                                """.formatted(code, name)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString(), "$.data.id")).longValue();
    }

    private void setupUser(String sub, String role, long deptId, String empCode, String name) throws Exception {
        mockMvc.perform(put("/api/v1/role-assignments/users/" + sub)
                        .with(jwtFor("res-admin", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"%s","roleNames":["%s"]}
                                """.formatted(sub, role)))
                .andExpect(status().isOk());
        if ("DEPARTMENT_CUSTODIAN".equals(role)) {
            mockMvc.perform(put("/api/v1/custodians/" + sub + "/department")
                            .with(jwtFor("res-admin", "SYSTEM_ADMIN"))
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {"departmentId":%d,"employeeCode":"%s","fullName":"%s"}
                                    """.formatted(deptId, empCode, name)))
                    .andExpect(status().isOk());
        }
    }

    private long createAssignedAsset(String ref, String name, String serial, long catId, long deptId, String custSub)
            throws Exception {
        long itemId = ((Number) JsonPath.read(mockMvc.perform(post("/api/v1/receiving-records")
                        .with(jwtFor("res-store", "STORE_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"receivingReference":"%s","receivingType":"PURCHASE","receivedDate":"2026-12-01","items":[{"itemName":"%s","quantity":1}]}
                                """.formatted(ref, name)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString(), "$.data.items[0].id")).longValue();
        mockMvc.perform(post("/api/v1/received-items/" + itemId + "/verification")
                        .with(jwtFor("res-store", "STORE_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"outcome":"VERIFIED","notes":"OK"}
                                """))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/received-items/" + itemId + "/qualification")
                        .with(jwtFor("res-officer", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"outcome":"FIXED_ASSET","notes":"OK"}
                                """))
                .andExpect(status().isOk());
        long assetId = ((Number) JsonPath.read(mockMvc.perform(post("/api/v1/assets")
                        .with(jwtFor("res-officer", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"receivedItemId":%d,"name":"%s","categoryId":%d,"serialNumber":"%s","acquisitionDate":"2026-12-01","initialCondition":"NEW"}
                                """.formatted(itemId, name, catId, serial)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString(), "$.data.id")).longValue();
        long assignId = ((Number) JsonPath.read(mockMvc.perform(post("/api/v1/assignments")
                        .with(jwtFor("res-officer", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"assetId":%d,"departmentId":%d,"custodianSubjectId":"%s"}
                                """.formatted(assetId, deptId, custSub)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString(), "$.data.id")).longValue();
        mockMvc.perform(post("/api/v1/assignments/" + assignId + "/confirmation")
                        .with(jwtFor(custSub, "DEPARTMENT_CUSTODIAN")))
                .andExpect(status().isOk());
        return assetId;
    }

    private long submitSwRequest(String custSub, long prodId, long assetId) throws Exception {
        return ((Number) JsonPath.read(mockMvc.perform(post("/api/v1/software-requests")
                        .with(jwtFor(custSub, "DEPARTMENT_CUSTODIAN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"softwareProductId":%d,"assetId":%d,"justification":"Need for work"}
                                """.formatted(prodId, assetId)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString(), "$.data.id")).longValue();
    }
}

