package com.asseterp.asset.unit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.asseterp.asset.activity.application.OperationalActivityService;
import com.asseterp.asset.asset.domain.Asset;
import com.asseterp.asset.asset.domain.AssetCondition;
import com.asseterp.asset.asset.persistence.AssetRepository;
import com.asseterp.asset.assignment.domain.AssetAssignment;
import com.asseterp.asset.assignment.persistence.AssetAssignmentRepository;
import com.asseterp.asset.audit.AuditPublisher;
import com.asseterp.asset.category.domain.AssetCategory;
import com.asseterp.asset.category.domain.CategoryType;
import com.asseterp.asset.department.domain.Department;
import com.asseterp.asset.employee.persistence.EmployeeRepository;
import com.asseterp.asset.rbac.domain.ActorCategory;
import com.asseterp.asset.rbac.persistence.UserRoleAssignmentRepository;
import com.asseterp.asset.software.api.dto.SoftwareRequestDtos.AllocateRequestLicensePayload;
import com.asseterp.asset.software.api.dto.SoftwareRequestDtos.AssignSoftwareTaskPayload;
import com.asseterp.asset.software.api.dto.SoftwareRequestDtos.CancelSoftwareRequestPayload;
import com.asseterp.asset.software.api.dto.SoftwareRequestDtos.CreateSoftwareRequestPayload;
import com.asseterp.asset.software.api.dto.SoftwareRequestDtos.ReviewSoftwareRequestPayload;
import com.asseterp.asset.software.application.LicenseAllocationService;
import com.asseterp.asset.software.application.SoftwareComplianceService;
import com.asseterp.asset.software.application.SoftwareInstallationService;
import com.asseterp.asset.software.application.SoftwareProductService;
import com.asseterp.asset.software.application.SoftwareRequestService;
import com.asseterp.asset.software.domain.AllocationTargetType;
import com.asseterp.asset.software.domain.LicenseAllocation;
import com.asseterp.asset.software.domain.LicensingModel;
import com.asseterp.asset.software.domain.PreliminaryLicenseStatus;
import com.asseterp.asset.software.domain.SoftwareLicense;
import com.asseterp.asset.software.domain.SoftwareLicenseType;
import com.asseterp.asset.software.domain.SoftwareProduct;
import com.asseterp.asset.software.domain.SoftwareRequest;
import com.asseterp.asset.software.domain.SoftwareRequestHistory;
import com.asseterp.asset.software.domain.SoftwareRequestStatus;
import com.asseterp.asset.software.persistence.LicenseAllocationRepository;
import com.asseterp.asset.software.persistence.SoftwareInstallationRepository;
import com.asseterp.asset.software.persistence.SoftwareLicenseRepository;
import com.asseterp.asset.software.persistence.SoftwareRequestHistoryRepository;
import com.asseterp.asset.software.persistence.SoftwareRequestRepository;
import com.asseterp.common.error.BusinessRuleException;
import com.asseterp.common.error.ForbiddenOperationException;
import com.asseterp.common.error.ResourceConflictException;
import com.asseterp.common.identifier.BusinessIdentifierGenerator;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.TestingAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.test.util.ReflectionTestUtils;

class SoftwareRequestServiceTest {

    private final SoftwareRequestRepository requestRepository = mock(SoftwareRequestRepository.class);
    private final SoftwareRequestHistoryRepository historyRepository = mock(SoftwareRequestHistoryRepository.class);
    private final SoftwareProductService productService = mock(SoftwareProductService.class);
    private final SoftwareLicenseRepository licenseRepository = mock(SoftwareLicenseRepository.class);
    private final LicenseAllocationRepository allocationRepository = mock(LicenseAllocationRepository.class);
    private final SoftwareInstallationRepository installationRepository = mock(SoftwareInstallationRepository.class);
    private final SoftwareInstallationService installationService = mock(SoftwareInstallationService.class);
    private final LicenseAllocationService allocationService = mock(LicenseAllocationService.class);
    private final SoftwareComplianceService complianceService = mock(SoftwareComplianceService.class);
    private final AssetRepository assetRepository = mock(AssetRepository.class);
    private final AssetAssignmentRepository assignmentRepository = mock(AssetAssignmentRepository.class);
    private final EmployeeRepository employeeRepository = mock(EmployeeRepository.class);
    private final UserRoleAssignmentRepository roleAssignmentRepository = mock(UserRoleAssignmentRepository.class);
    private final BusinessIdentifierGenerator identifierGenerator = mock(BusinessIdentifierGenerator.class);
    private final OperationalActivityService activityService = mock(OperationalActivityService.class);
    private final AuditPublisher auditPublisher = mock(AuditPublisher.class);

    private final SoftwareRequestService service = new SoftwareRequestService(
            requestRepository, historyRepository, productService, licenseRepository,
            allocationRepository, installationRepository, installationService, allocationService,
            complianceService, assetRepository, assignmentRepository, employeeRepository,
            roleAssignmentRepository, identifierGenerator, activityService, auditPublisher);

    private SoftwareProduct activeLicensedProduct() {
        SoftwareProduct p = SoftwareProduct.create("M365", "Microsoft Office", "Microsoft", "365", null, true, null);
        ReflectionTestUtils.setField(p, "id", 1L);
        return p;
    }

    private Asset assignedAsset() {
        AssetCategory cat = AssetCategory.create("LAPTOP", "Laptop", null, CategoryType.HARDWARE);
        ReflectionTestUtils.setField(cat, "id", 1L);
        Asset a = Asset.register("AST-0001", "Dell Latitude", null, cat, null,
                "SN-1", "Latitude 5440", "Dell", LocalDate.now(), null, "ETB", AssetCondition.GOOD, "HQ", null);
        ReflectionTestUtils.setField(a, "id", 10L);
        return a;
    }

    private Department financeDept() {
        Department d = Department.create("FIN", "Finance", null);
        ReflectionTestUtils.setField(d, "id", 5L);
        return d;
    }

    @Test
    void blocksCustodianRequestingSoftwareOnAnotherEmployeesDevice() {
        SoftwareProduct product = activeLicensedProduct();
        Asset asset = assignedAsset();
        Department dept = financeDept();
        AssetAssignment assignment = AssetAssignment.createPending(asset, dept, "other-user", null, "officer-1");
        assignment.confirmReceipt();

        when(productService.requireProduct(1L)).thenReturn(product);
        when(assetRepository.findWithDetailsById(10L)).thenReturn(Optional.of(asset));
        when(assignmentRepository.findFirstByAssetIdAndStatusIn(eq(10L), any())).thenReturn(Optional.of(assignment));

        Authentication auth = new TestingAuthenticationToken("custodian-1", null, "ROLE_DEPARTMENT_CUSTODIAN");

        assertThatThrownBy(() -> service.submit(
                new CreateSoftwareRequestPayload(1L, 10L, "Need Office for spreadsheets", null), auth))
                .isInstanceOf(ForbiddenOperationException.class);
    }

    @Test
    void approvesRequestWhenLicenseAvailableWithoutAllocatingSeat() {
        SoftwareProduct product = activeLicensedProduct();
        Asset asset = assignedAsset();
        Department dept = financeDept();
        SoftwareLicense license = SoftwareLicense.create(
                "LIC-0001", product, "M365 E3", "Microsoft",
                SoftwareLicenseType.SUBSCRIPTION, LicensingModel.DEVICE,
                5, LocalDate.now(), LocalDate.now().plusYears(1), null, null, null, null, null);
        ReflectionTestUtils.setField(license, "id", 30L);

        SoftwareRequest req = SoftwareRequest.submit(
                "SWR-0001", product, asset, null, "cust-1", dept, "Reporting", null);
        ReflectionTestUtils.setField(req, "id", 100L);

        when(requestRepository.findWithDetailsById(100L)).thenReturn(Optional.of(req));
        when(licenseRepository.findAllByStatusNot(any())).thenReturn(List.of(license));
        when(requestRepository.saveAndFlush(any(SoftwareRequest.class))).thenAnswer(i -> i.getArgument(0));
        when(historyRepository.saveAndFlush(any(SoftwareRequestHistory.class))).thenAnswer(i -> i.getArgument(0));

        var res = service.review(100L, new ReviewSoftwareRequestPayload(true, "Approved"), "officer-1");

        assertThat(res.status()).isEqualTo(SoftwareRequestStatus.APPROVED_FOR_INSTALLATION);
        assertThat(res.preliminaryLicenseStatus()).isEqualTo(PreliminaryLicenseStatus.AVAILABLE);
        verify(allocationService, never()).allocate(any(), any());
    }

    @Test
    void setsPendingLicenseAvailabilityWhenNoValidSeatExists() {
        SoftwareProduct product = activeLicensedProduct();
        Asset asset = assignedAsset();
        Department dept = financeDept();
        SoftwareRequest req = SoftwareRequest.submit(
                "SWR-0002", product, asset, null, "cust-1", dept, "Reporting", null);
        ReflectionTestUtils.setField(req, "id", 101L);

        when(requestRepository.findWithDetailsById(101L)).thenReturn(Optional.of(req));
        when(licenseRepository.findAllByStatusNot(any())).thenReturn(List.of());
        when(requestRepository.saveAndFlush(any(SoftwareRequest.class))).thenAnswer(i -> i.getArgument(0));
        when(historyRepository.saveAndFlush(any(SoftwareRequestHistory.class))).thenAnswer(i -> i.getArgument(0));

        var res = service.review(101L, new ReviewSoftwareRequestPayload(true, null), "officer-1");

        assertThat(res.status()).isEqualTo(SoftwareRequestStatus.PENDING_LICENSE_AVAILABILITY);
        assertThat(res.preliminaryLicenseStatus()).isEqualTo(PreliminaryLicenseStatus.UNAVAILABLE);
    }

    @Test
    void blocksLicenseAllocationBeforeInstallationCompletes() {
        SoftwareRequest req = SoftwareRequest.submit(
                "SWR-0003", activeLicensedProduct(), assignedAsset(), null, "cust-1", financeDept(), "Need it", null);
        ReflectionTestUtils.setField(req, "id", 102L);
        when(requestRepository.findWithDetailsById(102L)).thenReturn(Optional.of(req));

        assertThatThrownBy(() -> service.allocateLicense(
                102L, new AllocateRequestLicensePayload(30L, AllocationTargetType.DEVICE, false, null), "officer-1"))
                .isInstanceOf(ResourceConflictException.class)
                .hasMessageContaining("after successful installation");
    }

    @Test
    void blocksAssigningNonTechnicianUserToInstallationTask() {
        SoftwareRequest req = SoftwareRequest.submit(
                "SWR-0004", activeLicensedProduct(), assignedAsset(), null, "cust-1", financeDept(), "Need it", null);
        req.approveForInstallation("officer-1", PreliminaryLicenseStatus.AVAILABLE, "ok");
        ReflectionTestUtils.setField(req, "id", 103L);
        when(requestRepository.findWithDetailsById(103L)).thenReturn(Optional.of(req));
        when(roleAssignmentRepository.existsActiveRoleForUserAndActorCategory("not-tech", ActorCategory.WORKSHOP_TECHNICIAN))
                .thenReturn(false);

        assertThatThrownBy(() -> service.assignTechnician(
                103L, new AssignSoftwareTaskPayload("not-tech", null), "admin-1"))
                .isInstanceOf(BusinessRuleException.class);
    }

    @Test
    void blocksCancellingRequestWhileActiveLicenseAllocationExists() {
        SoftwareProduct product = activeLicensedProduct();
        Asset asset = assignedAsset();
        Department dept = financeDept();
        SoftwareLicense license = SoftwareLicense.create(
                "LIC-0002", product, "M365 E3", "Microsoft",
                SoftwareLicenseType.SUBSCRIPTION, LicensingModel.DEVICE,
                5, LocalDate.now(), LocalDate.now().plusYears(1), null, null, null, null, null);
        LicenseAllocation allocation = LicenseAllocation.allocate(
                license, AllocationTargetType.DEVICE, null, asset, dept, "officer-1", null);
        SoftwareRequest req = SoftwareRequest.submit(
                "SWR-0005", product, asset, null, "cust-1", dept, "Need it", null);
        req.recordLicenseAllocated(allocation, false, com.asseterp.asset.software.domain.InstallationComplianceStatus.COMPLIANT);
        ReflectionTestUtils.setField(req, "id", 104L);

        when(requestRepository.findWithDetailsById(104L)).thenReturn(Optional.of(req));
        Authentication auth = new TestingAuthenticationToken("officer-1", null, "ROLE_ASSET_OFFICER");

        assertThatThrownBy(() -> service.cancel(
                104L, new CancelSoftwareRequestPayload("Changed mind"), auth))
                .isInstanceOf(ResourceConflictException.class)
                .hasMessageContaining("Release the active license allocation");
    }

    @Test
    void blocksAnotherEmployeeFromConfirmingSoftwareRequest() {
        SoftwareRequest req = SoftwareRequest.submit(
                "SWR-0006", activeLicensedProduct(), assignedAsset(), null, "cust-owner", financeDept(), "Need it", null);
        req.recordInstallationSuccess(null, "24.1", "ok", false);
        ReflectionTestUtils.setField(req, "id", 105L);
        when(requestRepository.findWithDetailsById(105L)).thenReturn(Optional.of(req));

        Authentication auth = new TestingAuthenticationToken("other-cust", null, "ROLE_DEPARTMENT_CUSTODIAN");
        assertThatThrownBy(() -> service.confirmWorking(105L, null, auth))
                .isInstanceOf(ForbiddenOperationException.class);
    }
}
