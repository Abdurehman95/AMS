package com.asseterp.asset.integration;

import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.asseterp.asset.user.application.UserAccountSyncService;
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
class P8ItamWorkflowIntegrationTest {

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
    void fullP8ModelsLocationsInventoryKitsSummaryOffboardingAndActivityWorkflow() throws Exception {
        // 1. Setup categories, department, custodian, another custodian, and employee
        MvcResult hwCatRes = mockMvc.perform(post("/api/v1/asset-categories")
                        .with(jwtFor("admin-p8", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"code":"P8-HW","name":"Workstations","description":"Workstations","categoryType":"HARDWARE"}
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        Number hwCatId = JsonPath.read(hwCatRes.getResponse().getContentAsString(), "$.data.id");

        MvcResult deptRes = mockMvc.perform(post("/api/v1/departments")
                        .with(jwtFor("admin-p8", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"code":"P8-ENG","name":"Platform Engineering"}
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        Number deptId = JsonPath.read(deptRes.getResponse().getContentAsString(), "$.data.id");

        mockMvc.perform(put("/api/v1/role-assignments/users/cust-p8-1")
                        .with(jwtFor("admin-p8", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"cust.one","roleNames":["DEPARTMENT_CUSTODIAN"]}
                                """))
                .andExpect(status().isOk());

        mockMvc.perform(put("/api/v1/role-assignments/users/cust-p8-2")
                        .with(jwtFor("admin-p8", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"cust.two","roleNames":["DEPARTMENT_CUSTODIAN"]}
                                """))
                .andExpect(status().isOk());

        mockMvc.perform(put("/api/v1/custodians/cust-p8-1/department")
                        .with(jwtFor("admin-p8", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"departmentId":%d,"employeeCode":"EMP-P8-01","fullName":"Cust One","email":"c1@itam.local","jobTitle":"Engineer"}
                                """.formatted(deptId.longValue())))
                .andExpect(status().isOk());

        mockMvc.perform(put("/api/v1/custodians/cust-p8-2/department")
                        .with(jwtFor("admin-p8", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"departmentId":%d,"employeeCode":"EMP-P8-02","fullName":"Cust Two","email":"c2@itam.local","jobTitle":"Analyst"}
                                """.formatted(deptId.longValue())))
                .andExpect(status().isOk());

        // 2. Locations: parent campus + child lab + movement + delete conflict
        MvcResult campusRes = mockMvc.perform(post("/api/v1/locations")
                        .with(jwtFor("admin-p8", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"code":"LOC-MAIN","name":"Main Campus","address":"Building A","description":"Primary campus"}
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        Number campusId = JsonPath.read(campusRes.getResponse().getContentAsString(), "$.data.id");

        MvcResult labRes = mockMvc.perform(post("/api/v1/locations")
                        .with(jwtFor("admin-p8", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"code":"LOC-LAB1","name":"IT Store Room","parentLocationId":%d,"address":"Floor 2"}
                                """.formatted(campusId.longValue())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.parentLocationId").value(campusId.longValue()))
                .andReturn();
        Number labId = JsonPath.read(labRes.getResponse().getContentAsString(), "$.data.id");

        // 3. Hardware Model CRUD & reuse across assets
        MvcResult modelRes = mockMvc.perform(post("/api/v1/hardware-models")
                        .with(jwtFor("admin-p8", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "modelCode":"MOD-LAT5440",
                                  "modelName":"Dell Latitude 5440",
                                  "manufacturer":"Dell",
                                  "categoryId":%d,
                                  "productNumber":"LAT-5440-P8",
                                  "defaultProcessor":"Intel Core i7",
                                  "defaultRamSpec":"16GB",
                                  "defaultStorageSpec":"512GB NVMe",
                                  "defaultOperatingSystem":"Windows 11 Pro",
                                  "defaultWarrantyMonths":36
                                }
                                """.formatted(hwCatId.longValue())))
                .andExpect(status().isCreated())
                .andReturn();
        Number modelId = JsonPath.read(modelRes.getResponse().getContentAsString(), "$.data.id");

        // Store receives & verifies 2 hardware items -> Asset Officer registers both linked to the reusable model + location
        MvcResult recRes = mockMvc.perform(post("/api/v1/receiving-records")
                        .with(jwtFor("store-p8", "STORE_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "receivingReference":"RCV-P8-01",
                                  "receivingType":"PURCHASE",
                                  "sourceReference":"PO-P8",
                                  "receivedDate":"2026-12-01",
                                  "sourceName":"Dell Direct",
                                  "items":[
                                    {"itemName":"Latitude Laptop 1","quantity":1,"unitCost":1200.00,"itemType":"HARDWARE","manufacturer":"Dell","model":"Latitude 5440","serialNumber":"SN-P8-100","itemCondition":"NEW"},
                                    {"itemName":"Latitude Laptop 2","quantity":1,"unitCost":1200.00,"itemType":"HARDWARE","manufacturer":"Dell","model":"Latitude 5440","serialNumber":"SN-P8-101","itemCondition":"NEW"}
                                  ]
                                }
                                """))
                .andExpect(status().isCreated())
                .andReturn();

        Long[] assetIds = new Long[2];
        for (int idx = 0; idx < 2; idx++) {
            Number riId = JsonPath.read(recRes.getResponse().getContentAsString(), "$.data.items[" + idx + "].id");

            mockMvc.perform(post("/api/v1/received-items/{id}/verification", riId.longValue())
                            .with(jwtFor("store-p8", "STORE_OFFICER"))
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {"outcome":"VERIFIED","notes":"Sealed box"}
                                    """))
                    .andExpect(status().isOk());

            mockMvc.perform(post("/api/v1/received-items/{id}/qualification", riId.longValue())
                            .with(jwtFor("officer-p8", "ASSET_OFFICER"))
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {"outcome":"FIXED_ASSET","notes":"Tagged"}
                                    """))
                    .andExpect(status().isOk());

            MvcResult assetRes = mockMvc.perform(post("/api/v1/assets")
                            .with(jwtFor("officer-p8", "ASSET_OFFICER"))
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {
                                      "receivedItemId":%d,
                                      "name":"Latitude 5440 Unit %d",
                                      "categoryId":%d,
                                      "acquisitionDate":"2026-12-01",
                                      "acquisitionCost":1200.00,
                                      "currencyCode":"USD",
                                      "processor":"Intel Core i7",
                                      "ramSpec":"16GB",
                                      "storageSpec":"512GB NVMe",
                                      "operatingSystem":"Windows 11 Pro",
                                      "hardwareModelId":%d,
                                      "locationId":%d
                                    }
                                    """.formatted(riId.longValue(), idx + 1, hwCatId.longValue(), modelId.longValue(), campusId.longValue())))
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.data.hardwareModelId").value(modelId.longValue()))
                    .andExpect(jsonPath("$.data.locationId").value(campusId.longValue()))
                    .andExpect(jsonPath("$.data.processor").value("Intel Core i7"))
                    .andReturn();
            assetIds[idx] = ((Number) JsonPath.read(assetRes.getResponse().getContentAsString(), "$.data.id")).longValue();
        }

        // Cannot delete referenced hardware model or location; deactivating model keeps existing assets valid
        mockMvc.perform(delete("/api/v1/hardware-models/{id}", modelId.longValue())
                        .with(jwtFor("admin-p8", "SYSTEM_ADMIN")))
                .andExpect(status().isConflict());
        mockMvc.perform(delete("/api/v1/locations/{id}", campusId.longValue())
                        .with(jwtFor("admin-p8", "SYSTEM_ADMIN")))
                .andExpect(status().isConflict());

        // Move asset 1 location & verify history
        mockMvc.perform(post("/api/v1/assets/{id}/location-movements", assetIds[0])
                        .with(jwtFor("officer-p8", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"locationId":%d,"reason":"Staged for onboarding issuance"}
                                """.formatted(labId.longValue())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.previousLocationName").value("Main Campus"))
                .andExpect(jsonPath("$.data.newLocationName").value("IT Store Room"));

        mockMvc.perform(get("/api/v1/assets/{id}/location-movements", assetIds[0])
                        .with(jwtFor("auditor-p8", "AUDITOR")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content", hasSize(2)));

        // 4. Quantity Inventory, Thresholds & Deduplicated Low-Stock Alerts
        MvcResult invRes = mockMvc.perform(post("/api/v1/inventory-items")
                        .with(jwtFor("officer-p8", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "sku":"ACC-MOUSE-P8",
                                  "name":"Wireless Mouse",
                                  "itemType":"ACCESSORY",
                                  "locationId":%d,
                                  "unitOfMeasure":"UNIT",
                                  "initialQuantity":4,
                                  "minimumQuantity":3
                                }
                                """.formatted(labId.longValue())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.lowStock").value(false))
                .andReturn();
        Number invId = JsonPath.read(invRes.getResponse().getContentAsString(), "$.data.id");

        // Reject negative/excess stock issue
        mockMvc.perform(post("/api/v1/inventory-items/{id}/transactions", invId.longValue())
                        .with(jwtFor("officer-p8", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"transactionType":"ISSUE","quantity":10,"notes":"Too many"}
                                """))
                .andExpect(status().isConflict());

        // 5. Onboarding Kit template + Availability + Issue with idempotency
        MvcResult kitRes = mockMvc.perform(post("/api/v1/onboarding-kits")
                        .with(jwtFor("officer-p8", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "code":"KIT-DEV-P8",
                                  "name":"Standard Developer Kit",
                                  "description":"Laptop + wireless mouse",
                                  "items":[
                                    {"itemType":"HARDWARE_MODEL","hardwareModelId":%d,"quantity":1},
                                    {"itemType":"INVENTORY_ITEM","inventoryItemId":%d,"quantity":1}
                                  ]
                                }
                                """.formatted(modelId.longValue(), invId.longValue())))
                .andExpect(status().isCreated())
                .andReturn();
        Number kitId = JsonPath.read(kitRes.getResponse().getContentAsString(), "$.data.id");

        mockMvc.perform(get("/api/v1/onboarding-kits/{id}/availability", kitId.longValue())
                        .with(jwtFor("officer-p8", "ASSET_OFFICER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.fullyAvailable").value(true));

        MvcResult issueRes = mockMvc.perform(post("/api/v1/onboarding-kits/{id}/issue", kitId.longValue())
                        .with(jwtFor("officer-p8", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "employeeSubjectId":"cust-p8-1",
                                  "departmentId":%d,
                                  "idempotencyKey":"idem-kit-p8-1",
                                  "selectedAssets":[{"hardwareModelId":%d,"assetId":%d}]
                                }
                                """.formatted(deptId.longValue(), modelId.longValue(), assetIds[0])))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status").value("ISSUED"))
                .andExpect(jsonPath("$.data.lines", hasSize(2)))
                .andReturn();
        List<Number> assignmentIds = JsonPath.read(issueRes.getResponse().getContentAsString(), "$.data.lines[?(@.assignmentId != null)].assignmentId");
        Number assignmentId = assignmentIds.get(0);
        Number issueId = JsonPath.read(issueRes.getResponse().getContentAsString(), "$.data.id");

        // Replaying with same idempotencyKey returns original issue without creating duplicate assignments
        mockMvc.perform(post("/api/v1/onboarding-kits/{id}/issue", kitId.longValue())
                        .with(jwtFor("officer-p8", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "employeeSubjectId":"cust-p8-1",
                                  "departmentId":%d,
                                  "idempotencyKey":"idem-kit-p8-1"
                                }
                                """.formatted(deptId.longValue())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.id").value(issueId.longValue()));

        // Issuing reduced mouse stock from 4 -> 3 triggers low-stock alert (threshold=3)
        mockMvc.perform(get("/api/v1/inventory-alerts?status=OPEN")
                        .with(jwtFor("officer-p8", "ASSET_OFFICER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content", hasSize(1)));

        // Custodian confirms receipt on kit-generated assignment (does NOT bypass custody confirmation)
        mockMvc.perform(post("/api/v1/assignments/{id}/confirmation", assignmentId.longValue())
                        .with(jwtFor("cust-p8-1", "DEPARTMENT_CUSTODIAN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("ACTIVE"));

        // 6. Employee Asset Summary + Cross-Custodian Security Check
        mockMvc.perform(get("/api/v1/custodians/me/asset-summary")
                        .with(jwtFor("cust-p8-1", "DEPARTMENT_CUSTODIAN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.activeHardwareAssignments", hasSize(1)))
                .andExpect(jsonPath("$.data.assignedAccessories[0].netQuantity").value(1));

        mockMvc.perform(get("/api/v1/custodians/cust-p8-1/asset-summary")
                        .with(jwtFor("cust-p8-2", "DEPARTMENT_CUSTODIAN")))
                .andExpect(status().isForbidden());

        // 7. Offboarding Checklist + Return + Close Guard
        MvcResult offRes = mockMvc.perform(post("/api/v1/offboarding-checklists")
                        .with(jwtFor("officer-p8", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"employeeSubjectId":"cust-p8-1","notes":"Role transition"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.totalItems").value(2))
                .andExpect(jsonPath("$.data.outstandingItems").value(2))
                .andReturn();
        Number checklistId = JsonPath.read(offRes.getResponse().getContentAsString(), "$.data.id");
        List<Number> hwItemIds = JsonPath.read(offRes.getResponse().getContentAsString(), "$.data.items[?(@.resourceType == 'HARDWARE_ASSET')].id");
        List<Number> accItemIds = JsonPath.read(offRes.getResponse().getContentAsString(), "$.data.items[?(@.resourceType == 'ACCESSORY')].id");
        Number hwItemId = hwItemIds.get(0);
        Number accItemId = accItemIds.get(0);

        // Cannot close checklist while items are pending
        mockMvc.perform(post("/api/v1/offboarding-checklists/{id}/close", checklistId.longValue())
                        .with(jwtFor("officer-p8", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isConflict());

        // Return hardware item with condition check & mark accessory damaged -> manager approves exception -> close
        mockMvc.perform(post("/api/v1/offboarding-checklists/{id}/items/{itemId}/resolve", checklistId.longValue(), hwItemId.longValue())
                        .with(jwtFor("officer-p8", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"actionStatus":"RETURNED","condition":"FAIR","notes":"Returned clean"}
                                """))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/offboarding-checklists/{id}/items/{itemId}/resolve", checklistId.longValue(), accItemId.longValue())
                        .with(jwtFor("officer-p8", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"actionStatus":"DAMAGED","condition":"DAMAGED","exceptionReason":"Broken scroll wheel","evidenceReference":"DOC-DMG-1"}
                                """))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/offboarding-checklists/{id}/items/{itemId}/approve-exception", checklistId.longValue(), accItemId.longValue())
                        .with(jwtFor("manager-p8", "AUTHORIZED_MANAGER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"remarks":"Wear-and-tear approved"}
                                """))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/offboarding-checklists/{id}/close", checklistId.longValue())
                        .with(jwtFor("officer-p8", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"notes":"All items accounted for"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("CLOSED"));

        // Replenish mouse stock to resolve low-stock alert
        mockMvc.perform(patch("/api/v1/inventory-items/{id}", invId.longValue())
                        .with(jwtFor("admin-p8", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"minimumQuantity":3}
                                """))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/inventory-items/{id}/transactions", invId.longValue())
                        .with(jwtFor("store-p8", "STORE_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"transactionType":"RECEIVE","quantity":5,"notes":"Replenished"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.resultingAvailable").value(8));

        mockMvc.perform(get("/api/v1/inventory-alerts?status=OPEN")
                        .with(jwtFor("auditor-p8", "AUDITOR")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content", hasSize(0)));

        // 8. Recent Activity Feed (role-scoped + non-empty)
        mockMvc.perform(get("/api/v1/activity")
                        .with(jwtFor("auditor-p8", "AUDITOR")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements", greaterThanOrEqualTo(5)));
    }

    @Test
    void validatesAndLinksExistingUnlinkedAssetToActiveCompatibleHardwareModel() throws Exception {
        MvcResult catLapRes = mockMvc.perform(post("/api/v1/asset-categories")
                        .with(jwtFor("admin-ml", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"code":"ML-LAP","name":"ML Laptops","categoryType":"HARDWARE"}
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        Number lapCatId = JsonPath.read(catLapRes.getResponse().getContentAsString(), "$.data.id");

        MvcResult catDeskRes = mockMvc.perform(post("/api/v1/asset-categories")
                        .with(jwtFor("admin-ml", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"code":"ML-DESK","name":"ML Desktops","categoryType":"HARDWARE"}
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        Number deskCatId = JsonPath.read(catDeskRes.getResponse().getContentAsString(), "$.data.id");

        MvcResult lapModelRes = mockMvc.perform(post("/api/v1/hardware-models")
                        .with(jwtFor("officer-ml", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"modelCode":"ML-LAT5440","modelName":"Latitude 5440","manufacturer":"Dell","categoryId":%d,"defaultProcessor":"i7","defaultRamSpec":"16GB"}
                                """.formatted(lapCatId.longValue())))
                .andExpect(status().isCreated())
                .andReturn();
        Number lapModelId = JsonPath.read(lapModelRes.getResponse().getContentAsString(), "$.data.id");

        MvcResult deskModelRes = mockMvc.perform(post("/api/v1/hardware-models")
                        .with(jwtFor("officer-ml", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"modelCode":"ML-OPT7010","modelName":"OptiPlex 7010","manufacturer":"Dell","categoryId":%d}
                                """.formatted(deskCatId.longValue())))
                .andExpect(status().isCreated())
                .andReturn();
        Number deskModelId = JsonPath.read(deskModelRes.getResponse().getContentAsString(), "$.data.id");

        MvcResult inactiveModelRes = mockMvc.perform(post("/api/v1/hardware-models")
                        .with(jwtFor("officer-ml", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"modelCode":"ML-OLD","modelName":"Old Latitude","manufacturer":"Dell","categoryId":%d}
                                """.formatted(lapCatId.longValue())))
                .andExpect(status().isCreated())
                .andReturn();
        Number inactiveModelId = JsonPath.read(inactiveModelRes.getResponse().getContentAsString(), "$.data.id");
        mockMvc.perform(patch("/api/v1/hardware-models/{id}/deactivation", inactiveModelId.longValue())
                        .with(jwtFor("officer-ml", "ASSET_OFFICER")))
                .andExpect(status().isOk());

        // Create legacy unlinked laptop asset
        MvcResult recRes = mockMvc.perform(post("/api/v1/receiving-records")
                        .with(jwtFor("store-ml", "STORE_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "receivingReference":"RCV-ML-01",
                                  "receivingType":"PURCHASE",
                                  "receivedDate":"2026-12-01",
                                  "items":[{"itemName":"Legacy Laptop","quantity":1,"unitCost":900.00,"itemType":"HARDWARE","serialNumber":"SN-ML-LEGACY-1","itemCondition":"GOOD"}]
                                }
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        Number riId = JsonPath.read(recRes.getResponse().getContentAsString(), "$.data.items[0].id");
        mockMvc.perform(post("/api/v1/received-items/{id}/verification", riId.longValue())
                        .with(jwtFor("store-ml", "STORE_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"outcome":"VERIFIED","notes":"OK"}
                                """))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/received-items/{id}/qualification", riId.longValue())
                        .with(jwtFor("officer-ml", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"outcome":"FIXED_ASSET","notes":"Legacy import"}
                                """))
                .andExpect(status().isOk());

        MvcResult assetRes = mockMvc.perform(post("/api/v1/assets")
                        .with(jwtFor("officer-ml", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"receivedItemId":%d,"name":"Legacy Laptop","categoryId":%d,"location":"HQ"}
                                """.formatted(riId.longValue(), lapCatId.longValue())))
                .andExpect(status().isCreated())
                .andReturn();
        String legacyAssetContent = assetRes.getResponse().getContentAsString();
        Long assetId = ((Number) JsonPath.read(legacyAssetContent, "$.data.id")).longValue();
        String legacyAssetTag = JsonPath.read(legacyAssetContent, "$.data.assetTag");

        // Reject inactive model (409) and category mismatch (422)
        mockMvc.perform(patch("/api/v1/assets/{id}", assetId)
                        .with(jwtFor("officer-ml", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"hardwareModelId":%d}
                                """.formatted(inactiveModelId.longValue())))
                .andExpect(status().isConflict());
        mockMvc.perform(patch("/api/v1/assets/{id}", assetId)
                        .with(jwtFor("officer-ml", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"hardwareModelId":%d}
                                """.formatted(deskModelId.longValue())))
                .andExpect(status().isUnprocessableEntity());

        // Link to compatible active model without mutating tag/serial/location/status
        mockMvc.perform(patch("/api/v1/assets/{id}", assetId)
                        .with(jwtFor("officer-ml", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"hardwareModelId":%d}
                                """.formatted(lapModelId.longValue())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.hardwareModelId").value(lapModelId.longValue()))
                .andExpect(jsonPath("$.data.assetTag").value(legacyAssetTag))
                .andExpect(jsonPath("$.data.serialNumber").value("SN-ML-LEGACY-1"))
                .andExpect(jsonPath("$.data.location").value("HQ"))
                .andExpect(jsonPath("$.data.status").value("AVAILABLE"));

        // Asset Register filter by hardwareModelId returns it
        mockMvc.perform(get("/api/v1/assets?hardwareModelId={modelId}", lapModelId.longValue())
                        .with(jwtFor("officer-ml", "ASSET_OFFICER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(1))
                .andExpect(jsonPath("$.data.content[0].assetTag").value(legacyAssetTag));

        // Onboarding Kit referencing that model sees 1 AVAILABLE device & cannot be deleted
        MvcResult kitRes = mockMvc.perform(post("/api/v1/onboarding-kits")
                        .with(jwtFor("officer-ml", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"code":"ML-KIT-1","name":"Laptop Kit","items":[{"itemType":"HARDWARE_MODEL","hardwareModelId":%d,"quantity":1}]}
                                """.formatted(lapModelId.longValue())))
                .andExpect(status().isCreated())
                .andReturn();
        Number kitId = JsonPath.read(kitRes.getResponse().getContentAsString(), "$.data.id");
        mockMvc.perform(get("/api/v1/onboarding-kits/{id}/availability", kitId.longValue())
                        .with(jwtFor("officer-ml", "ASSET_OFFICER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.fullyAvailable").value(true))
                .andExpect(jsonPath("$.data.items[0].availableQuantity").value(1));
    }
}
