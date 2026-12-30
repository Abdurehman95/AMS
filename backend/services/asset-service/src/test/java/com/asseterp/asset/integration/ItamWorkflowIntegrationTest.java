package com.asseterp.asset.integration;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.not;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.asseterp.asset.user.application.UserAccountSyncService;
import com.asseterp.common.security.KeycloakRealmRoleConverter;
import com.jayway.jsonpath.JsonPath;
import java.time.Instant;
import java.time.LocalDate;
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
class ItamWorkflowIntegrationTest {

    private static final KeycloakRealmRoleConverter ROLE_CONVERTER = new KeycloakRealmRoleConverter();

    @Container
    @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:16-alpine");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserAccountSyncService userAccountSyncService;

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

    @Test
    void fullItamHardwareSoftwareReturnAllocationInstallationAndRenewalWorkflows() throws Exception {
        // 1. Admin creates HARDWARE & SOFTWARE categories and an active Department + Custodian + Employee
        MvcResult hwCatRes = mockMvc.perform(post("/api/v1/asset-categories")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "code":"IT-LAPTOP",
                                  "name":"Enterprise Laptops",
                                  "description":"Corporate laptops",
                                  "categoryType":"HARDWARE"
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.categoryType").value("HARDWARE"))
                .andReturn();
        Number hwCategoryId = JsonPath.read(hwCatRes.getResponse().getContentAsString(), "$.data.id");

        MvcResult swCatRes = mockMvc.perform(post("/api/v1/asset-categories")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "code":"SW-PRODUCTIVITY",
                                  "name":"Productivity Suites",
                                  "description":"Office & productivity licensing",
                                  "categoryType":"SOFTWARE"
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.categoryType").value("SOFTWARE"))
                .andReturn();
        Number swCategoryId = JsonPath.read(swCatRes.getResponse().getContentAsString(), "$.data.id");

        MvcResult deptRes = mockMvc.perform(post("/api/v1/departments")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "code":"ENG-IT",
                                  "name":"Engineering & IT",
                                  "description":"Core engineering department"
                                }
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        Number deptId = JsonPath.read(deptRes.getResponse().getContentAsString(), "$.data.id");

        mockMvc.perform(put("/api/v1/role-assignments/users/cust-1")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"custodian1","roleNames":["DEPARTMENT_CUSTODIAN"]}
                                """))
                .andExpect(status().isOk());

        mockMvc.perform(put("/api/v1/custodians/cust-1/department")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"departmentId":%s,"employeeCode":"EMP-IT-01","fullName":"Custodian One","email":"cust1@itam.local","jobTitle":"Lead Engineer"}
                                """.formatted(deptId)))
                .andExpect(status().isOk());

        MvcResult empSearchRes = mockMvc.perform(get("/api/v1/employees")
                        .param("query", "EMP-IT-01")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN")))
                .andExpect(status().isOk())
                .andReturn();
        Number empId = JsonPath.read(empSearchRes.getResponse().getContentAsString(), "$.data.content[0].id");

        // 2. Store Officer records mixed IT Hardware + Software intake, verifies both
        MvcResult recRes = mockMvc.perform(post("/api/v1/receiving-records")
                        .with(jwtFor("store-1", "STORE_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "receivingReference":"ITAM-REC-001",
                                  "receivingType":"PURCHASE",
                                  "sourceReference":"PO-9901",
                                  "receivedDate":"2026-12-01",
                                  "sourceName":"Dell Enterprise Direct",
                                  "items":[
                                    {
                                      "itemName":"Latitude 7450",
                                      "quantity":1,
                                      "unitCost":1650.00,
                                      "itemType":"HARDWARE",
                                      "manufacturer":"Dell",
                                      "model":"Latitude 7450",
                                      "serialNumber":"SN-DELL-7450-A1",
                                      "itemCondition":"NEW"
                                    },
                                    {
                                      "itemName":"Latitude 7450 Backup",
                                      "quantity":1,
                                      "unitCost":1650.00,
                                      "itemType":"HARDWARE",
                                      "manufacturer":"Dell",
                                      "model":"Latitude 7450",
                                      "serialNumber":"SN-DELL-7450-A2",
                                      "itemCondition":"NEW"
                                    },
                                    {
                                      "itemName":"Microsoft 365 E3 Pack",
                                      "quantity":2,
                                      "unitCost":380.00,
                                      "itemType":"SOFTWARE",
                                      "softwarePublisher":"Microsoft",
                                      "licenseType":"SUBSCRIPTION",
                                      "licensingModel":"NAMED_USER",
                                      "licenseAgreementRef":"EA-MS-2026"
                                    }
                                  ]
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.items.length()").value(3))
                .andReturn();

        Number hwItemId1 = JsonPath.read(recRes.getResponse().getContentAsString(), "$.data.items[0].id");
        Number hwItemId2 = JsonPath.read(recRes.getResponse().getContentAsString(), "$.data.items[1].id");
        Number swItemId = JsonPath.read(recRes.getResponse().getContentAsString(), "$.data.items[2].id");

        for (Number itemId : List.of(hwItemId1, hwItemId2, swItemId)) {
            mockMvc.perform(post("/api/v1/received-items/" + itemId + "/verification")
                            .with(jwtFor("store-1", "STORE_OFFICER"))
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {"outcome":"VERIFIED","notes":"Intake verified"}
                                    """))
                    .andExpect(status().isOk());
        }

        // Asset Officer qualifies hardware as FIXED_ASSET and software as SOFTWARE_LICENSE
        mockMvc.perform(post("/api/v1/received-items/" + hwItemId1 + "/qualification")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"outcome":"FIXED_ASSET","notes":"Hardware unit 1"}
                                """))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/received-items/" + hwItemId2 + "/qualification")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"outcome":"FIXED_ASSET","notes":"Hardware unit 2"}
                                """))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/received-items/" + swItemId + "/qualification")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"outcome":"SOFTWARE_LICENSE","notes":"Software entitlement"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.qualificationStatus").value("SOFTWARE_LICENSE"));

        // Hardware registration with IT specs & duplicate serial rejection
        MvcResult asset1Res = mockMvc.perform(post("/api/v1/assets")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "receivedItemId":%s,
                                  "assetTag":"IT-LT-001",
                                  "name":"Engineering Laptop 01",
                                  "categoryId":%s,
                                  "warrantyExpiryDate":"2029-12-01",
                                  "processor":"Intel Core Ultra 7",
                                  "ramSpec":"32GB DDR5",
                                  "storageSpec":"1TB NVMe",
                                  "operatingSystem":"Windows 11 Pro",
                                  "hostname":"eng-lt-01.local",
                                  "ipAddress":"10.20.1.44",
                                  "macAddress":"AA:BB:CC:DD:EE:01"
                                }
                                """.formatted(hwItemId1, hwCategoryId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.serialNumber").value("SN-DELL-7450-A1"))
                .andExpect(jsonPath("$.data.hostname").value("eng-lt-01.local"))
                .andReturn();
        Number asset1Id = JsonPath.read(asset1Res.getResponse().getContentAsString(), "$.data.id");

        // Duplicate serial number must conflict (409)
        mockMvc.perform(post("/api/v1/assets")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "receivedItemId":%s,
                                  "assetTag":"IT-LT-002",
                                  "name":"Engineering Laptop 02",
                                  "categoryId":%s,
                                  "serialNumber":"SN-DELL-7450-A1"
                                }
                                """.formatted(hwItemId2, hwCategoryId)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("SERIAL_NUMBER_EXISTS"));

        // 3. Custody assignment -> Custodian confirm receipt -> Custodian return request -> Asset Officer confirm return
        MvcResult assignRes = mockMvc.perform(post("/api/v1/assignments")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "assetId":%s,
                                  "departmentId":%s,
                                  "custodianSubjectId":"cust-1"
                                }
                                """.formatted(asset1Id, deptId)))
                .andExpect(status().isCreated())
                .andReturn();
        Number assignmentId = JsonPath.read(assignRes.getResponse().getContentAsString(), "$.data.id");

        mockMvc.perform(post("/api/v1/assignments/" + assignmentId + "/confirmation")
                        .with(jwtFor("cust-1", "DEPARTMENT_CUSTODIAN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("ACTIVE"));

        MvcResult returnReqRes = mockMvc.perform(post("/api/v1/asset-returns")
                        .with(jwtFor("cust-1", "DEPARTMENT_CUSTODIAN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "assignmentId":%s,
                                  "returnReason":"Role rotation handover",
                                  "reportedCondition":"GOOD"
                                }
                                """.formatted(assignmentId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status").value("PENDING_CONFIRMATION"))
                .andReturn();
        Number returnId = JsonPath.read(returnReqRes.getResponse().getContentAsString(), "$.data.id");

        mockMvc.perform(post("/api/v1/asset-returns/" + returnId + "/confirm")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"confirmedCondition":"FAIR","confirmationNotes":"Returned cleanly to IT stock"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("CONFIRMED"));

        mockMvc.perform(get("/api/v1/assets/" + asset1Id)
                        .with(jwtFor("officer-1", "ASSET_OFFICER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("AVAILABLE"))
                .andExpect(jsonPath("$.data.currentCondition").value("FAIR"));

        // 4. Software Product & License Registration (with masked key protection & perpetual license)
        MvcResult prodRes = mockMvc.perform(post("/api/v1/software-products")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "productCode":"M365-E3",
                                  "name":"Microsoft 365 E3",
                                  "publisher":"Microsoft",
                                  "versionFamily":"2026 Cloud",
                                  "categoryId":%s,
                                  "licenseRequired":true
                                }
                                """.formatted(swCategoryId)))
                .andExpect(status().isCreated())
                .andReturn();
        Number productId = JsonPath.read(prodRes.getResponse().getContentAsString(), "$.data.id");

        String soonExpiry = LocalDate.now().plusDays(15).toString();
        String pastExpiry = LocalDate.now().minusDays(5).toString();

        MvcResult licRes = mockMvc.perform(post("/api/v1/software-licenses")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "licenseCode":"LIC-M365-01",
                                  "softwareProductId":%s,
                                  "licenseName":"M365 E3 User Subscription",
                                  "vendor":"Microsoft EA",
                                  "licenseType":"PER_USER",
                                  "licensingModel":"NAMED_USER",
                                  "purchasedQuantity":1,
                                  "purchaseDate":"2026-01-01",
                                  "expirationDate":"%s",
                                  "purchaseCost":420.00,
                                  "contractReference":"EA-MS-2026",
                                  "rawLicenseKey":"SECRET-XYZ9-8877-K9Q2",
                                  "receivedItemId":%s
                                }
                                """.formatted(productId, soonExpiry, swItemId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.licenseKeyMasked").value("****-****-K9Q2"))
                .andExpect(jsonPath("$.data.effectiveStatus").value("EXPIRING_SOON"))
                .andExpect(content().string(not(containsString("SECRET-XYZ9"))))
                .andReturn();
        Number licenseId = JsonPath.read(licRes.getResponse().getContentAsString(), "$.data.id");

        // Perpetual & Expired license checks
        mockMvc.perform(post("/api/v1/software-licenses")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "licenseCode":"LIC-PERP-01",
                                  "softwareProductId":%s,
                                  "licenseName":"Perpetual Offline Seat",
                                  "licenseType":"PERPETUAL",
                                  "licensingModel":"DEVICE",
                                  "purchasedQuantity":5
                                }
                                """.formatted(productId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.effectiveStatus").value("ACTIVE"));

        MvcResult expLicRes = mockMvc.perform(post("/api/v1/software-licenses")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "licenseCode":"LIC-EXP-01",
                                  "softwareProductId":%s,
                                  "licenseName":"Expired Trial Pack",
                                  "licenseType":"PER_USER",
                                  "licensingModel":"NAMED_USER",
                                  "purchasedQuantity":5,
                                  "expirationDate":"%s"
                                }
                                """.formatted(productId, pastExpiry)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.effectiveStatus").value("EXPIRED"))
                .andReturn();
        Number expiredLicId = JsonPath.read(expLicRes.getResponse().getContentAsString(), "$.data.id");

        // Reject allocating EXPIRED license
        mockMvc.perform(post("/api/v1/license-allocations")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "softwareLicenseId":%s,
                                  "allocationTargetType":"EMPLOYEE",
                                  "employeeId":%s
                                }
                                """.formatted(expiredLicId, empId)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("LICENSE_NOT_ALLOCATABLE"));

        // Reject PER_USER license allocated to DEVICE
        mockMvc.perform(post("/api/v1/license-allocations")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "softwareLicenseId":%s,
                                  "allocationTargetType":"DEVICE",
                                  "assetId":%s
                                }
                                """.formatted(licenseId, asset1Id)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("TARGET_TYPE_MISMATCH"));

        // Allocate seat to employee -> available becomes 0
        MvcResult allocRes = mockMvc.perform(post("/api/v1/license-allocations")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "softwareLicenseId":%s,
                                  "allocationTargetType":"EMPLOYEE",
                                  "employeeId":%s,
                                  "notes":"Primary office seat"
                                }
                                """.formatted(licenseId, empId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status").value("ACTIVE"))
                .andReturn();
        Number allocationId = JsonPath.read(allocRes.getResponse().getContentAsString(), "$.data.id");

        // 5. Workshop Technician can record installation (linked & unlinked REVIEW_REQUIRED), cannot create license (403)
        mockMvc.perform(post("/api/v1/software-licenses")
                        .with(jwtFor("tech-1", "WORKSHOP_TECHNICIAN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "licenseCode":"FORBIDDEN-LIC",
                                  "softwareProductId":%s,
                                  "licenseName":"Forbidden",
                                  "licenseType":"PERPETUAL",
                                  "licensingModel":"DEVICE",
                                  "purchasedQuantity":1
                                }
                                """.formatted(productId)))
                .andExpect(status().isForbidden());

        MvcResult installRes = mockMvc.perform(post("/api/v1/software-installations")
                        .with(jwtFor("tech-1", "WORKSHOP_TECHNICIAN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "assetId":%s,
                                  "softwareProductId":%s,
                                  "installedVersion":"26.01",
                                  "notes":"Fresh OS image installation pending seat link"
                                }
                                """.formatted(asset1Id, productId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.complianceStatus").value("REVIEW_REQUIRED"))
                .andReturn();
        Number installationId = JsonPath.read(installRes.getResponse().getContentAsString(), "$.data.id");

        // Deallocate seat -> history preserved, seat returns to pool
        mockMvc.perform(post("/api/v1/license-allocations/" + allocationId + "/deallocate")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"reason":"Reassigning license after employee role transition"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("DEALLOCATED"));

        mockMvc.perform(post("/api/v1/software-installations/" + installationId + "/remove")
                        .with(jwtFor("tech-1", "WORKSHOP_TECHNICIAN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"notes":"Uninstalled prior to restock"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("REMOVED"));

        // 6. Software License Renewal: Officer submit -> Self-approve forbidden (403) -> Manager approve -> Officer complete
        String nextYearExpiry = LocalDate.now().plusYears(1).toString();
        MvcResult renRes = mockMvc.perform(post("/api/v1/license-renewals")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "renewalCode":"REN-M365-2027",
                                  "softwareLicenseId":%s,
                                  "requestedQuantity":10,
                                  "proposedExpirationDate":"%s",
                                  "estimatedCost":3800.00,
                                  "justification":"Annual expansion for Engineering"
                                }
                                """.formatted(licenseId, nextYearExpiry)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status").value("PENDING_APPROVAL"))
                .andExpect(jsonPath("$.data.previousQuantity").value(1))
                .andReturn();
        Number renewalId = JsonPath.read(renRes.getResponse().getContentAsString(), "$.data.id");

        // Self-approval attempt rejected
        mockMvc.perform(post("/api/v1/license-renewals/" + renewalId + "/approve")
                        .with(jwtFor("officer-1", "ASSET_OFFICER", "AUTHORIZED_MANAGER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"decisionNotes":"Self approval attempt"}
                                """))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("SELF_APPROVAL_FORBIDDEN"));

        mockMvc.perform(post("/api/v1/license-renewals/" + renewalId + "/approve")
                        .with(jwtFor("mgr-1", "AUTHORIZED_MANAGER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"decisionNotes":"Approved for FY2027"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("APPROVED"));

        mockMvc.perform(post("/api/v1/license-renewals/" + renewalId + "/complete")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"finalizedQuantity":10,"renewalContractReference":"EA-MS-2027-R1"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("COMPLETED"))
                .andExpect(jsonPath("$.data.previousQuantity").value(1));

        mockMvc.perform(get("/api/v1/software-licenses/" + licenseId)
                        .with(jwtFor("auditor-1", "AUDITOR")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.purchasedQuantity").value(10))
                .andExpect(jsonPath("$.data.expirationDate").value(nextYearExpiry))
                .andExpect(jsonPath("$.data.effectiveStatus").value("ACTIVE"));

        // 7. Auditor read-only verification & summary endpoints
        mockMvc.perform(get("/api/v1/software-licenses/summary")
                        .with(jwtFor("auditor-1", "AUDITOR")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalProducts", greaterThanOrEqualTo(1)))
                .andExpect(jsonPath("$.data.totalLicenses", greaterThanOrEqualTo(3)));

        mockMvc.perform(post("/api/v1/software-products")
                        .with(jwtFor("auditor-1", "AUDITOR"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"productCode":"AUD-TEST","name":"Blocked","publisher":"None"}
                                """))
                .andExpect(status().isForbidden());
    }

    @Test
    void enforcesSoftwareInstallationResponsibilityAndAutoEvaluatesComplianceLifecycle() throws Exception {
        // Setup category, department, custodian employee, and hardware assets
        Number hwCatId = JsonPath.read(mockMvc.perform(post("/api/v1/asset-categories")
                        .with(jwtFor("admin-c", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"code":"COMP-HW","name":"Compliance Laptops","categoryType":"HARDWARE"}
                                """))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString(), "$.data.id");

        Number deptId = JsonPath.read(mockMvc.perform(post("/api/v1/departments")
                        .with(jwtFor("admin-c", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"code":"COMP-DEPT","name":"Compliance Dept"}
                                """))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString(), "$.data.id");

        mockMvc.perform(put("/api/v1/role-assignments/users/cust-comp-1")
                        .with(jwtFor("admin-c", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"cust.comp","roleNames":["DEPARTMENT_CUSTODIAN"]}
                                """))
                .andExpect(status().isOk());

        Number empId = JsonPath.read(mockMvc.perform(put("/api/v1/custodians/cust-comp-1/department")
                        .with(jwtFor("admin-c", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"departmentId":%d,"employeeCode":"EMP-COMP-1","fullName":"Compliance User"}
                                """.formatted(deptId.longValue())))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString(), "$.data.employeeId");

        // Receive, verify, qualify, and register two hardware assets
        MvcResult recRes = mockMvc.perform(post("/api/v1/receiving-records")
                        .with(jwtFor("store-c", "STORE_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "receivingReference":"REC-COMP-01",
                                  "receivingType":"PURCHASE",
                                  "receivedDate":"2026-12-22",
                                  "sourceName":"Dell",
                                  "items":[
                                    {"itemName":"Laptop A","itemType":"HARDWARE","quantity":1},
                                    {"itemName":"Laptop B","itemType":"HARDWARE","quantity":1}
                                  ]
                                }
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        Number itemA = JsonPath.read(recRes.getResponse().getContentAsString(), "$.data.items[0].id");
        Number itemB = JsonPath.read(recRes.getResponse().getContentAsString(), "$.data.items[1].id");

        for (Number id : new Number[]{itemA, itemB}) {
            mockMvc.perform(post("/api/v1/received-items/" + id + "/verification")
                            .with(jwtFor("store-c", "STORE_OFFICER"))
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {"outcome":"VERIFIED","notes":"ok"}
                                    """))
                    .andExpect(status().isOk());
            mockMvc.perform(post("/api/v1/received-items/" + id + "/qualification")
                            .with(jwtFor("officer-c", "ASSET_OFFICER"))
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {"outcome":"FIXED_ASSET","notes":"ok"}
                                    """))
                    .andExpect(status().isOk());
        }

        Number assetA = JsonPath.read(mockMvc.perform(post("/api/v1/assets")
                        .with(jwtFor("officer-c", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"receivedItemId":%d,"assetTag":"COMP-A","name":"Laptop A","categoryId":%d,"serialNumber":"SN-COMP-A"}
                                """.formatted(itemA.longValue(), hwCatId.longValue())))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString(), "$.data.id");

        Number assetB = JsonPath.read(mockMvc.perform(post("/api/v1/assets")
                        .with(jwtFor("officer-c", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"receivedItemId":%d,"assetTag":"COMP-B","name":"Laptop B","categoryId":%d,"serialNumber":"SN-COMP-B"}
                                """.formatted(itemB.longValue(), hwCatId.longValue())))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString(), "$.data.id");

        // Assign Laptop A to custodian Compliance User and confirm receipt
        Number assignId = JsonPath.read(mockMvc.perform(post("/api/v1/assignments")
                        .with(jwtFor("officer-c", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"assetId":%d,"departmentId":%d,"custodianSubjectId":"cust-comp-1"}
                                """.formatted(assetA.longValue(), deptId.longValue())))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString(), "$.data.id");
        mockMvc.perform(post("/api/v1/assignments/" + assignId + "/confirmation")
                        .with(jwtFor("cust-comp-1", "DEPARTMENT_CUSTODIAN")))
                .andExpect(status().isOk());

        // ASSET_OFFICER creates software product, active license, and allocates seat to Compliance User
        Number prodId = JsonPath.read(mockMvc.perform(post("/api/v1/software-products")
                        .with(jwtFor("officer-c", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"productCode":"MS-OFF-COMP","name":"Microsoft Office","publisher":"Microsoft","licenseRequired":true}
                                """))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString(), "$.data.id");

        String expiry = LocalDate.now().plusDays(180).toString();
        MvcResult licRes = mockMvc.perform(post("/api/v1/software-licenses")
                        .with(jwtFor("officer-c", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "softwareProductId":%d,
                                  "licenseName":"Office E3",
                                  "licenseType":"PER_USER",
                                  "licensingModel":"NAMED_USER",
                                  "purchasedQuantity":2,
                                  "expirationDate":"%s"
                                }
                                """.formatted(prodId.longValue(), expiry)))
                .andExpect(status().isCreated())
                .andReturn();
        String licContent = licRes.getResponse().getContentAsString();
        Number licId = JsonPath.read(licContent, "$.data.id");
        String licCode = JsonPath.read(licContent, "$.data.licenseCode");

        Number allocId = JsonPath.read(mockMvc.perform(post("/api/v1/license-allocations")
                        .with(jwtFor("officer-c", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"softwareLicenseId":%d,"allocationTargetType":"EMPLOYEE","employeeId":%d}
                                """.formatted(licId.longValue(), empId.longValue())))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString(), "$.data.id");

        // 1. ASSET_OFFICER cannot perform routine software installations (403)
        mockMvc.perform(post("/api/v1/software-installations")
                        .with(jwtFor("officer-c", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"assetId":%d,"softwareProductId":%d,"installedVersion":"365"}
                                """.formatted(assetA.longValue(), prodId.longValue())))
                .andExpect(status().isForbidden());

        // 2. WORKSHOP_TECHNICIAN records Office on Laptop A WITHOUT specifying allocationId -> auto-matches -> COMPLIANT!
        Number instAId = JsonPath.read(mockMvc.perform(post("/api/v1/software-installations")
                        .with(jwtFor("tech-c", "WORKSHOP_TECHNICIAN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"assetId":%d,"softwareProductId":%d,"installedVersion":"365"}
                                """.formatted(assetA.longValue(), prodId.longValue())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.complianceStatus").value("COMPLIANT"))
                .andExpect(jsonPath("$.data.licenseCode").value(licCode))
                .andReturn().getResponse().getContentAsString(), "$.data.id");

        // 3. Wrong allocation (empId's seat linked to unassigned Laptop B) -> REVIEW_REQUIRED (never falsely COMPLIANT)
        mockMvc.perform(post("/api/v1/software-installations")
                        .with(jwtFor("tech-c", "WORKSHOP_TECHNICIAN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"assetId":%d,"softwareProductId":%d,"licenseAllocationId":%d,"installedVersion":"365"}
                                """.formatted(assetB.longValue(), prodId.longValue(), allocId.longValue())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.complianceStatus").value("REVIEW_REQUIRED"));

        // 4. Suspend license entitlement -> linked installation automatically recalculates to NON_COMPLIANT
        mockMvc.perform(patch("/api/v1/software-licenses/" + licId)
                        .with(jwtFor("officer-c", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"status":"SUSPENDED"}
                                """))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/software-installations")
                        .with(jwtFor("auditor-c", "AUDITOR"))
                        .param("assetId", assetA.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[0].complianceStatus").value("NON_COMPLIANT"));

        // 5. Approved & completed renewal recalculates NON_COMPLIANT -> COMPLIANT
        String nextExpiry = LocalDate.now().plusYears(1).toString();
        Number renewalId = JsonPath.read(mockMvc.perform(post("/api/v1/license-renewals")
                        .with(jwtFor("officer-c", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"renewalCode":"REN-COMP-1","softwareLicenseId":%d,"requestedQuantity":3,"proposedExpirationDate":"%s","justification":"Restore license"}
                                """.formatted(licId.longValue(), nextExpiry)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString(), "$.data.id");
        mockMvc.perform(post("/api/v1/license-renewals/" + renewalId + "/approve")
                        .with(jwtFor("mgr-c", "AUTHORIZED_MANAGER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"decisionNotes":"Approved"}
                                """))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/license-renewals/" + renewalId + "/complete")
                        .with(jwtFor("officer-c", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"finalizedQuantity":3}
                                """))
                .andExpect(status().isOk());

        // Custodian views their own installation status -> COMPLIANT
        mockMvc.perform(get("/api/v1/software-installations")
                        .with(jwtFor("cust-comp-1", "DEPARTMENT_CUSTODIAN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[0].complianceStatus").value("COMPLIANT"));

        // 6. Deallocate seat -> automatically recalculates COMPLIANT -> REVIEW_REQUIRED
        mockMvc.perform(post("/api/v1/license-allocations/" + allocId + "/deallocate")
                        .with(jwtFor("officer-c", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"reason":"Released seat"}
                                """))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/software-installations")
                        .with(jwtFor("auditor-c", "AUDITOR"))
                        .param("assetId", assetA.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[0].complianceStatus").value("REVIEW_REQUIRED"));

        // 7. Re-allocate seat -> automatically upgrades REVIEW_REQUIRED -> COMPLIANT
        mockMvc.perform(post("/api/v1/license-allocations")
                        .with(jwtFor("officer-c", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"softwareLicenseId":%d,"allocationTargetType":"EMPLOYEE","employeeId":%d}
                                """.formatted(licId.longValue(), empId.longValue())))
                .andExpect(status().isCreated());

        mockMvc.perform(get("/api/v1/software-installations")
                        .with(jwtFor("auditor-c", "AUDITOR"))
                        .param("assetId", assetA.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[0].complianceStatus").value("COMPLIANT"));

        // 8. Asset Officer can invoke /reconcile; Auditor cannot (403)
        mockMvc.perform(post("/api/v1/software-installations/" + instAId + "/reconcile")
                        .with(jwtFor("auditor-c", "AUDITOR")))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/v1/software-installations/" + instAId + "/reconcile")
                        .with(jwtFor("officer-c", "ASSET_OFFICER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.complianceStatus").value("COMPLIANT"));

        // 9. Assigning pre-installed Laptop B (REVIEW_REQUIRED) to licensed custodian only upgrades
        // compliance once the custodian confirms receipt (PENDING_CONFIRMATION is not active custody)
        mockMvc.perform(get("/api/v1/software-installations")
                        .with(jwtFor("auditor-c", "AUDITOR"))
                        .param("assetId", assetB.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[0].complianceStatus").value("REVIEW_REQUIRED"));

        // Default assignment policy blocks assigning a second laptop without an approved exception
        mockMvc.perform(post("/api/v1/assignments")
                        .with(jwtFor("officer-c", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"assetId":%d,"departmentId":%d,"custodianSubjectId":"cust-comp-1"}
                                """.formatted(assetB.longValue(), deptId.longValue())))
                .andExpect(status().isConflict());

        Number excId = JsonPath.read(mockMvc.perform(post("/api/v1/assignments/exceptions")
                        .with(jwtFor("officer-c", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"custodianSubjectId":"cust-comp-1","departmentId":%d,"assetCategoryId":%d,"assetId":%d,"reason":"Temporary dual laptop compliance verification"}
                                """.formatted(deptId.longValue(), hwCatId.longValue(), assetB.longValue())))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString(), "$.data.id");

        mockMvc.perform(post("/api/v1/assignments/exceptions/" + excId + "/decision")
                        .with(jwtFor("mgr-c", "AUTHORIZED_MANAGER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"approved":true,"notes":"Approved for compliance verification"}
                                """))
                .andExpect(status().isOk());

        Number assignBId = JsonPath.read(mockMvc.perform(post("/api/v1/assignments")
                        .with(jwtFor("officer-c", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"assetId":%d,"departmentId":%d,"custodianSubjectId":"cust-comp-1","exceptionRequestId":%d}
                                """.formatted(assetB.longValue(), deptId.longValue(), excId.longValue())))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString(), "$.data.id");

        mockMvc.perform(get("/api/v1/software-installations")
                        .with(jwtFor("auditor-c", "AUDITOR"))
                        .param("assetId", assetB.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[0].complianceStatus").value("REVIEW_REQUIRED"));

        // Confirm receipt activates custody -> automatically upgrades REVIEW_REQUIRED -> COMPLIANT
        mockMvc.perform(post("/api/v1/assignments/" + assignBId + "/confirmation")
                        .with(jwtFor("cust-comp-1", "DEPARTMENT_CUSTODIAN")))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/software-installations")
                        .with(jwtFor("auditor-c", "AUDITOR"))
                        .param("assetId", assetB.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[0].complianceStatus").value("COMPLIANT"));

        // Return Laptop B -> unassigned -> automatically recalculates back to REVIEW_REQUIRED
        Number returnBId = JsonPath.read(mockMvc.perform(post("/api/v1/asset-returns")
                        .with(jwtFor("cust-comp-1", "DEPARTMENT_CUSTODIAN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"assignmentId":%d,"returnReason":"Returned after project"}
                                """.formatted(assignBId.longValue())))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString(), "$.data.id");

        mockMvc.perform(post("/api/v1/asset-returns/" + returnBId + "/confirm")
                        .with(jwtFor("officer-c", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"confirmedCondition":"GOOD"}
                                """))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/software-installations")
                        .with(jwtFor("auditor-c", "AUDITOR"))
                        .param("assetId", assetB.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[0].complianceStatus").value("REVIEW_REQUIRED"));
    }
}
