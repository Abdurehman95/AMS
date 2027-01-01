package com.asseterp.asset.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.asseterp.asset.asset.domain.Asset;
import com.asseterp.asset.asset.domain.AssetCondition;
import com.asseterp.asset.asset.domain.AssetStatus;
import com.asseterp.asset.asset.persistence.AssetRepository;
import com.asseterp.asset.assignment.domain.AssetAssignment;
import com.asseterp.asset.assignment.domain.AssignmentStatus;
import com.asseterp.asset.assignment.persistence.AssetAssignmentRepository;
import com.asseterp.asset.category.domain.AssetCategory;
import com.asseterp.asset.category.domain.CategoryType;
import com.asseterp.asset.category.persistence.AssetCategoryRepository;
import com.asseterp.asset.department.domain.Department;
import com.asseterp.asset.department.persistence.DepartmentRepository;
import com.asseterp.asset.employee.domain.Employee;
import com.asseterp.asset.employee.persistence.EmployeeRepository;
import com.asseterp.asset.inventory.domain.InventoryItem;
import com.asseterp.asset.inventory.domain.InventoryItemType;
import com.asseterp.asset.inventory.domain.InventoryTransaction;
import com.asseterp.asset.inventory.domain.InventoryTransactionType;
import com.asseterp.asset.inventory.persistence.InventoryItemRepository;
import com.asseterp.asset.inventory.persistence.InventoryTransactionRepository;
import com.asseterp.asset.model.domain.HardwareModel;
import com.asseterp.asset.model.persistence.HardwareModelRepository;
import com.asseterp.asset.transfer.domain.AssetTransferRequest;
import com.asseterp.asset.transfer.persistence.AssetTransferRequestRepository;
import com.asseterp.asset.user.domain.UserAccount;
import com.asseterp.asset.user.persistence.UserAccountRepository;
import com.asseterp.common.security.KeycloakRealmRoleConverter;
import com.jayway.jsonpath.JsonPath;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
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
        "asseterp.documents.storage-root=./target/test-documents",
        "asseterp.integration.maintenance-service-url=http://127.0.0.1:19997",
        "asseterp.audit.internal-token=chk-test-token"
})
@AutoConfigureMockMvc
@Testcontainers
class AssetCheckInWorkflowIntegrationTest {

    private static final KeycloakRealmRoleConverter ROLE_CONVERTER = new KeycloakRealmRoleConverter();
    private static final byte[] MINIMAL_PNG = new byte[] {
            (byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A,
            0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52
    };

    @Container
    @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:16-alpine");

    @Autowired private MockMvc mockMvc;
    @Autowired private DepartmentRepository departmentRepository;
    @Autowired private EmployeeRepository employeeRepository;
    @Autowired private UserAccountRepository userAccountRepository;
    @Autowired private AssetCategoryRepository categoryRepository;
    @Autowired private AssetRepository assetRepository;
    @Autowired private AssetAssignmentRepository assignmentRepository;
    @Autowired private AssetTransferRequestRepository transferRepository;
    @Autowired private InventoryItemRepository inventoryItemRepository;
    @Autowired private InventoryTransactionRepository inventoryTxRepository;
    @Autowired private HardwareModelRepository hardwareModelRepository;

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

    private Fixture seedAssignedAsset(String suffix) {
        Department dept = departmentRepository.saveAndFlush(
                Department.create("CHK-" + suffix, "CheckIn Dept " + suffix, "Test"));
        String empSub = "emp-chk-" + suffix;
        var ua = userAccountRepository.saveAndFlush(
                UserAccount.create(empSub, empSub, empSub + "@example.com", "Employee " + suffix));
        employeeRepository.saveAndFlush(Employee.create(
                "EMP-CHK-" + suffix, "Employee " + suffix, empSub + "@example.com",
                "0911000001", "Analyst", dept, empSub));
        AssetCategory cat = categoryRepository.saveAndFlush(
                AssetCategory.create("CHKC-" + suffix, "Laptops " + suffix, null, CategoryType.HARDWARE));
        HardwareModel model = hardwareModelRepository.saveAndFlush(HardwareModel.create(
                "MOD-" + suffix, "Latitude 5440 " + suffix, "Dell", cat,
                null, null, null, null, null, 24, null));
        Asset asset = Asset.register(
                "AST-CHK-" + suffix, "Dell Latitude " + suffix, "Laptop", cat, null,
                "SN-CHK-" + suffix, "Latitude 5440", "Dell",
                LocalDate.now(), BigDecimal.valueOf(1200), "USD", AssetCondition.GOOD,
                "HQ", null, null, null, null, null, null, null, null, null);
        asset.setHardwareModel(model);
        asset.transitionStatus(AssetStatus.ASSIGNED);
        asset = assetRepository.saveAndFlush(asset);

        AssetAssignment assignment = AssetAssignment.createPending(asset, dept, empSub, ua, "officer");
        assignment.confirmReceipt();
        assignment = assignmentRepository.saveAndFlush(assignment);

        InventoryItem charger = inventoryItemRepository.saveAndFlush(InventoryItem.create(
                "CHG-" + suffix, "Laptop Charger " + suffix, InventoryItemType.ACCESSORY,
                cat, null, "65W USB-C", "pcs", 10, 1));
        inventoryTxRepository.saveAndFlush(InventoryTransaction.create(
                charger, InventoryTransactionType.ISSUE, -1, 11, 10,
                null, "MANUAL", "ISS-" + suffix, empSub, "Issued charger", "store"));

        return new Fixture(dept, empSub, cat, asset, assignment, charger);
    }

    @Test
    void healthyAssetCheckInEnforcesVerificationAcknowledgmentReadinessAndPreventsDuplicates() throws Exception {
        String sfx = UUID.randomUUID().toString().substring(0, 6).toUpperCase();
        Fixture fx = seedAssignedAsset(sfx);

        // Unauthorized role rejected
        mockMvc.perform(get("/api/v1/assets/check-in/verify/{tag}", fx.asset.getAssetTag())
                        .with(jwtFor("auditor-1", "AUDITOR")))
                .andExpect(status().isForbidden());

        // Missing asset tag -> 404
        mockMvc.perform(get("/api/v1/assets/check-in/verify/{tag}", "DOES-NOT-EXIST")
                        .with(jwtFor("officer-1", "ASSET_OFFICER")))
                .andExpect(status().isNotFound());

        // Invalid asset tag format -> 400
        mockMvc.perform(get("/api/v1/assets/check-in/verify/{tag}", "BAD TAG!!")
                        .with(jwtFor("officer-1", "ASSET_OFFICER")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("INVALID_ASSET_TAG_FORMAT"));

        // Valid verification returns employee, DB specs & issued accessories
        mockMvc.perform(get("/api/v1/assets/check-in/verify/{tag}", fx.asset.getAssetTag())
                        .with(jwtFor("officer-1", "ASSET_OFFICER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.assetTag").value(fx.asset.getAssetTag()))
                .andExpect(jsonPath("$.data.manufacturer").value("Dell"))
                .andExpect(jsonPath("$.data.location").value("HQ"))
                .andExpect(jsonPath("$.data.employeeCode").value("EMP-CHK-" + sfx))
                .andExpect(jsonPath("$.data.issuedAccessories", hasSize(1)));

        // Receipt validation: physical receipt must be confirmed
        mockMvc.perform(post("/api/v1/assets/check-in/receipt")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "assetTag": "%s",
                                  "returnReasonCode": "REPLACEMENT",
                                  "physicalReceiptConfirmed": false,
                                  "tagMatchesDatabase": true,
                                  "serialModelVerified": true,
                                  "actualPresenterName": "Employee %s"
                                }
                                """.formatted(fx.asset.getAssetTag(), sfx)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("PHYSICAL_RECEIPT_REQUIRED"));

        // Receipt validation: third-party return requires discrepancy notes
        mockMvc.perform(post("/api/v1/assets/check-in/receipt")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "assetTag": "%s",
                                  "returnReasonCode": "REPLACEMENT",
                                  "physicalReceiptConfirmed": true,
                                  "tagMatchesDatabase": true,
                                  "serialModelVerified": true,
                                  "actualPresenterName": "Courier Desk",
                                  "thirdPartyReturn": true
                                }
                                """.formatted(fx.asset.getAssetTag())))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("DISCREPANCY_NOTES_REQUIRED"));

        // Valid physical receipt creates draft return record
        mockMvc.perform(post("/api/v1/assets/check-in/receipt")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "assetTag": "%s",
                                  "returnReasonCode": "REPLACEMENT",
                                  "returnReason": "Replacement laptop issued",
                                  "physicalReceiptConfirmed": true,
                                  "tagMatchesDatabase": true,
                                  "serialModelVerified": true,
                                  "actualPresenterName": "Employee %s"
                                }
                                """.formatted(fx.asset.getAssetTag(), sfx)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.physicalReceiptConfirmed").value(true))
                .andExpect(jsonPath("$.data.returnReasonCode").value("REPLACEMENT"))
                .andExpect(jsonPath("$.data.actualPresenterName").value("Employee " + sfx));

        // Save inspection (GOOD + checklist + functional checks + charger RETURNED)
        MvcResult inspRes = mockMvc.perform(post("/api/v1/assets/check-in/inspection")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "assetTag": "%s",
                                  "returnReasonCode": "REPLACEMENT",
                                  "returnReason": "Replacement laptop issued",
                                  "inspectionCondition": "GOOD",
                                  "inspectionComments": "Clean chassis and working screen",
                                  "accessories": [
                                    {
                                      "inventoryItemId": %d,
                                      "accessorySku": "%s",
                                      "accessoryName": "Laptop Charger",
                                      "expectedQuantity": 1,
                                      "returnedQuantity": 1,
                                      "returnCondition": "RETURNED"
                                    }
                                  ],
                                  "physicalChecklist": [
                                    {"itemKey": "screen", "label": "Screen / Display", "status": "OK"}
                                  ],
                                  "functionalChecks": [
                                    {"checkKey": "powers_on", "label": "Powers On & Boots", "result": "PASS"}
                                  ]
                                }
                                """.formatted(fx.asset.getAssetTag(), fx.charger.getId(), fx.charger.getSku())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status").value("DRAFT_INSPECTION"))
                .andExpect(jsonPath("$.data.physicalReceiptConfirmed").value(true))
                .andExpect(jsonPath("$.data.physicalChecklist", hasSize(1)))
                .andExpect(jsonPath("$.data.functionalChecks", hasSize(1)))
                .andReturn();
        long returnId = ((Number) JsonPath.read(inspRes.getResponse().getContentAsString(), "$.data.id")).longValue();

        // Upload optional PNG photo reusing AssetDocumentService
        MockMultipartFile photo = new MockMultipartFile(
                "file", "front.png", "image/png", MINIMAL_PNG);
        mockMvc.perform(multipart("/api/v1/assets/check-in/{id}/attachments", returnId)
                        .file(photo)
                        .with(jwtFor("officer-1", "ASSET_OFFICER")))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.fileName").value("front.png"));

        // DISPUTED without comments rejected
        mockMvc.perform(post("/api/v1/assets/check-in/{id}/acknowledgment", returnId)
                        .with(jwtFor(fx.empSub, "DEPARTMENT_CUSTODIAN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"status":"DISPUTED"}
                                """))
                .andExpect(status().isBadRequest());

        // Employee agrees
        mockMvc.perform(post("/api/v1/assets/check-in/{id}/acknowledgment", returnId)
                        .with(jwtFor(fx.empSub, "DEPARTMENT_CUSTODIAN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"status":"AGREED","comments":"Confirmed condition"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.acknowledgmentStatus").value("AGREED"));

        // Concurrent confirm race: exactly 1 succeeds (200), 1 conflicts (409)
        var pool = Executors.newFixedThreadPool(2);
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch go = new CountDownLatch(1);
        Callable<Integer> confirmTask = () -> {
            ready.countDown();
            go.await();
            return mockMvc.perform(post("/api/v1/assets/check-in/{id}/confirm", returnId)
                            .with(jwtFor("officer-1", "ASSET_OFFICER"))
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{}"))
                    .andReturn().getResponse().getStatus();
        };
        var f1 = pool.submit(confirmTask);
        var f2 = pool.submit(confirmTask);
        ready.await();
        go.countDown();
        int s1 = f1.get();
        int s2 = f2.get();
        pool.shutdown();
        assertThat(List.of(s1, s2)).containsExactlyInAnyOrder(200, 409);

        // Asset MUST be UNAVAILABLE and assignment ENDED (history preserved)
        assertThat(assetRepository.findById(fx.asset.getId()).orElseThrow().getStatus())
                .isEqualTo(AssetStatus.UNAVAILABLE);
        assertThat(assignmentRepository.findById(fx.assignment.getId()).orElseThrow().getStatus())
                .isEqualTo(AssignmentStatus.ENDED);

        // Incomplete readiness keeps asset UNAVAILABLE
        mockMvc.perform(post("/api/v1/assets/check-in/{id}/readiness", returnId)
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "physicalUsable": true,
                                  "backupStatus": "COMPLETED",
                                  "dataWipeStatus": "PENDING",
                                  "licenseReleaseStatus": "NOT_APPLICABLE",
                                  "accessoriesReviewed": true
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.readinessAssessment.readinessResult").value("INCOMPLETE"))
                .andExpect(jsonPath("$.data.currentAssetStatus").value("UNAVAILABLE"));

        // Passing readiness transitions asset UNAVAILABLE -> AVAILABLE
        mockMvc.perform(post("/api/v1/assets/check-in/{id}/readiness", returnId)
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "physicalUsable": true,
                                  "backupStatus": "COMPLETED",
                                  "dataWipeStatus": "COMPLETED",
                                  "licenseReleaseStatus": "NOT_APPLICABLE",
                                  "accessoriesReviewed": true,
                                  "readinessComments": "Wiped and imaged"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.readinessAssessment.readinessResult").value("PASSED"))
                .andExpect(jsonPath("$.data.currentAssetStatus").value("AVAILABLE"));
    }

    @Test
    void damagedCheckInPreservesReturnAndReportsFailedReferralSafelyAndBlocksConflictingTransfer() throws Exception {
        String sfx = UUID.randomUUID().toString().substring(0, 6).toUpperCase();
        Fixture fx = seedAssignedAsset(sfx);

        // Inspect as FAULTY + officer records employee UNAVAILABLE with witness
        MvcResult inspRes = mockMvc.perform(post("/api/v1/assets/check-in/inspection")
                        .with(jwtFor("officer-2", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "assetTag": "%s",
                                  "returnReason": "Keyboard dead",
                                  "inspectionCondition": "FAULTY",
                                  "inspectionComments": "Keys stuck",
                                  "accessories": []
                                }
                                """.formatted(fx.asset.getAssetTag())))
                .andExpect(status().isCreated())
                .andReturn();
        long returnId = ((Number) JsonPath.read(inspRes.getResponse().getContentAsString(), "$.data.id")).longValue();

        mockMvc.perform(post("/api/v1/assets/check-in/{id}/acknowledgment", returnId)
                        .with(jwtFor("officer-2", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "status": "UNAVAILABLE",
                                  "unavailableReason": "Employee dropped off via courier",
                                  "witnessInformation": "Reception desk #4"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.acknowledgmentStatus").value("UNAVAILABLE"));

        // Confirm succeeds even though maintenance-service stub port 19997 is unreachable -> referral FAILED, asset UNAVAILABLE!
        mockMvc.perform(post("/api/v1/assets/check-in/{id}/confirm", returnId)
                        .with(jwtFor("officer-2", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("CONFIRMED"))
                .andExpect(jsonPath("$.data.currentAssetStatus").value("UNAVAILABLE"))
                .andExpect(jsonPath("$.data.maintenanceReferralStatus").value("FAILED"))
                .andExpect(jsonPath("$.data.maintenanceReferralError",
                        org.hamcrest.Matchers.containsString("19997")));

        // Readiness check blocked for FAULTY asset
        mockMvc.perform(post("/api/v1/assets/check-in/{id}/readiness", returnId)
                        .with(jwtFor("officer-2", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "physicalUsable": true,
                                  "backupStatus": "NOT_APPLICABLE",
                                  "dataWipeStatus": "NOT_APPLICABLE",
                                  "licenseReleaseStatus": "NOT_APPLICABLE",
                                  "accessoriesReviewed": true
                                }
                                """))
                .andExpect(status().isUnprocessableEntity());

        // Retry referral returns 502 cleanly while service unavailable
        mockMvc.perform(post("/api/v1/assets/check-in/{id}/maintenance-referral", returnId)
                        .with(jwtFor("officer-2", "ASSET_OFFICER")))
                .andExpect(status().isBadGateway());

        // Separate asset with pending transfer -> verify rejected with 409 CONFLICTING_TRANSFER_PENDING
        Fixture fx2 = seedAssignedAsset("TR" + sfx.substring(0, 4));
        Department toDept = departmentRepository.saveAndFlush(
                Department.create("TRD-" + sfx.substring(0, 4), "Target Dept " + sfx, "Test"));
        transferRepository.saveAndFlush(AssetTransferRequest.submit(
                "TRF-" + sfx, fx2.asset, fx2.dept, toDept, fx2.empSub, "target-emp", fx2.empSub, "Reassignment"));
        mockMvc.perform(get("/api/v1/assets/check-in/verify/{tag}", fx2.asset.getAssetTag())
                        .with(jwtFor("officer-2", "ASSET_OFFICER")))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("CONFLICTING_TRANSFER_PENDING"));
    }

    @Test
    void failedFunctionalCheckTriggersWorkshopRoutingAndBlocksReadiness() throws Exception {
        String sfx = "FN" + UUID.randomUUID().toString().substring(0, 4).toUpperCase();
        Fixture fx = seedAssignedAsset(sfx);

        MvcResult inspRes = mockMvc.perform(post("/api/v1/assets/check-in/inspection")
                        .with(jwtFor("officer-3", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "assetTag": "%s",
                                  "returnReasonCode": "MAINTENANCE",
                                  "inspectionCondition": "GOOD",
                                  "inspectionComments": "Chassis fine, display flickering",
                                  "accessories": [],
                                  "physicalChecklist": [
                                    {"itemKey": "screen", "label": "Screen / Display", "status": "DAMAGED", "notes": "Dead pixels"}
                                  ],
                                  "functionalChecks": [
                                    {"checkKey": "display_output", "label": "Display Output", "result": "FAIL", "notes": "Flickers constantly"}
                                  ]
                                }
                                """.formatted(fx.asset.getAssetTag())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.functionalChecks[0].result").value("FAIL"))
                .andReturn();
        long returnId = ((Number) JsonPath.read(inspRes.getResponse().getContentAsString(), "$.data.id")).longValue();

        mockMvc.perform(post("/api/v1/assets/check-in/{id}/acknowledgment", returnId)
                        .with(jwtFor(fx.empSub, "DEPARTMENT_CUSTODIAN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"status":"AGREED","comments":"Observed flicker"}
                                """))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/assets/check-in/{id}/confirm", returnId)
                        .with(jwtFor("officer-3", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("CONFIRMED"))
                .andExpect(jsonPath("$.data.currentAssetStatus").value("UNAVAILABLE"))
                .andExpect(jsonPath("$.data.maintenanceReferralStatus").value("FAILED"));

        // Readiness must be blocked with 422 even though overall inspectionCondition was GOOD
        mockMvc.perform(post("/api/v1/assets/check-in/{id}/readiness", returnId)
                        .with(jwtFor("officer-3", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "physicalUsable": true,
                                  "backupStatus": "COMPLETED",
                                  "dataWipeStatus": "COMPLETED",
                                  "licenseReleaseStatus": "NOT_APPLICABLE",
                                  "accessoriesReviewed": true
                                }
                                """))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errorCode").value("ASSET_REQUIRES_MAINTENANCE"));
    }

    private record Fixture(
            Department dept, String empSub, AssetCategory cat,
            Asset asset, AssetAssignment assignment, InventoryItem charger) {
    }
}

