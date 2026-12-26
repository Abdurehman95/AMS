package com.asseterp.asset.unit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.asseterp.asset.asset.domain.Asset;
import com.asseterp.asset.asset.domain.AssetCondition;
import com.asseterp.asset.asset.persistence.AssetRepository;
import com.asseterp.asset.assignment.domain.AssetAssignment;
import com.asseterp.asset.assignment.domain.AssignmentStatus;
import com.asseterp.asset.assignment.persistence.AssetAssignmentRepository;
import com.asseterp.asset.audit.AuditPublisher;
import com.asseterp.asset.category.domain.AssetCategory;
import com.asseterp.asset.department.application.DepartmentService;
import com.asseterp.asset.department.domain.Department;
import com.asseterp.asset.employee.application.CustodianEligibilityValidator;
import com.asseterp.asset.software.application.SoftwareComplianceService;
import com.asseterp.asset.transfer.api.dto.ConfirmTransferReceiptRequest;
import com.asseterp.asset.transfer.api.dto.TransferDecisionRequest;
import com.asseterp.asset.transfer.application.AssetTransferService;
import com.asseterp.asset.transfer.domain.AssetTransferRequest;
import com.asseterp.asset.transfer.domain.TransferStatus;
import com.asseterp.asset.transfer.persistence.AssetTransferHistoryRepository;
import com.asseterp.asset.transfer.persistence.AssetTransferRequestRepository;
import com.asseterp.asset.user.application.UserAccountSyncService;
import com.asseterp.common.error.BusinessRuleException;
import com.asseterp.common.error.ForbiddenOperationException;
import com.asseterp.common.error.ResourceConflictException;
import com.asseterp.common.identifier.BusinessIdentifierGenerator;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.util.ReflectionTestUtils;

class AssetTransferServiceTest {

    private final AssetTransferRequestRepository transferRepository = mock(AssetTransferRequestRepository.class);
    private final AssetRepository assetRepository = mock(AssetRepository.class);
    private final AssetAssignmentRepository assignmentRepository = mock(AssetAssignmentRepository.class);
    private final DepartmentService departmentService = mock(DepartmentService.class);
    private final UserAccountSyncService userAccountSyncService = mock(UserAccountSyncService.class);
    private final CustodianEligibilityValidator custodianEligibilityValidator = mock(CustodianEligibilityValidator.class);
    private final AuditPublisher auditPublisher = mock(AuditPublisher.class);
    private final BusinessIdentifierGenerator identifierGenerator = mock(BusinessIdentifierGenerator.class);
    private final AssetTransferHistoryRepository historyRepository = mock(AssetTransferHistoryRepository.class);
    private final SoftwareComplianceService complianceService = mock(SoftwareComplianceService.class);

    private final AssetTransferService service = createService();

    private AssetTransferService createService() {
        AssetTransferService svc = new AssetTransferService(
                transferRepository,
                assetRepository,
                assignmentRepository,
                departmentService,
                userAccountSyncService,
                custodianEligibilityValidator,
                auditPublisher,
                identifierGenerator);
        svc.setHistoryRepository(historyRepository);
        svc.setComplianceService(complianceService);
        return svc;
    }

    private Asset makeAsset(Long id) {
        Asset asset = Asset.register("AST-0001", "Latitude 5440", null,
                AssetCategory.create("IT", "IT", null), null,
                null, null, null, null, null, null, AssetCondition.GOOD, "Room 204", null);
        ReflectionTestUtils.setField(asset, "id", id);
        return asset;
    }

    private Department makeDept(Long id, String code, String name) {
        Department d = Department.create(code, name, null);
        ReflectionTestUtils.setField(d, "id", id);
        return d;
    }

    private Authentication auth(String subject, String... roles) {
        List<SimpleGrantedAuthority> auths = java.util.Arrays.stream(roles)
                .map(r -> new SimpleGrantedAuthority("ROLE_" + r))
                .toList();
        return new UsernamePasswordAuthenticationToken(subject, "n/a", auths);
    }

    @Test
    void rejectsSelfApprovalByRequester() {
        Asset asset = makeAsset(10L);
        Department from = makeDept(1L, "IT", "IT");
        Department to = makeDept(2L, "FIN", "Finance");
        AssetTransferRequest pending = AssetTransferRequest.submit(
                "TRF-0001", asset, from, to, "cust-1", "cust-2", "manager-1", "Move");
        when(transferRepository.findWithDetailsById(1L)).thenReturn(Optional.of(pending));

        assertThatThrownBy(() -> service.decide(1L, new TransferDecisionRequest(true, "Approved"), "manager-1"))
                .isInstanceOf(ForbiddenOperationException.class);
    }

    @Test
    void rejectsProcessingUnapprovedTransfer() {
        Asset asset = makeAsset(10L);
        Department from = makeDept(1L, "IT", "IT");
        Department to = makeDept(2L, "FIN", "Finance");
        AssetTransferRequest pending = AssetTransferRequest.submit(
                "TRF-0002", asset, from, to, "cust-1", "cust-2", "cust-1", "Move");
        when(transferRepository.findWithDetailsById(1L)).thenReturn(Optional.of(pending));

        assertThatThrownBy(() -> service.process(1L, "officer-1"))
                .isInstanceOf(ResourceConflictException.class);
    }

    @Test
    void processingKeepsPreviousAssignmentActiveAndLocationUnchanged() {
        Asset asset = makeAsset(10L);
        Department from = makeDept(1L, "IT", "IT");
        Department to = makeDept(2L, "FIN", "Finance");
        AssetAssignment active = AssetAssignment.createPending(asset, from, "cust-1", null, "officer-1");
        ReflectionTestUtils.setField(active, "id", 100L);
        active.confirmReceipt();

        AssetTransferRequest transfer = AssetTransferRequest.submit(
                "TRF-0003", asset, from, to, "cust-1", "cust-2", "cust-1", "Relocation");
        ReflectionTestUtils.setField(transfer, "id", 3L);
        transfer.linkSourceAssignment(100L, "Room 204", null);
        transfer.approve("manager-1", "Approved");

        when(transferRepository.findWithDetailsById(3L)).thenReturn(Optional.of(transfer));
        when(assetRepository.findByIdForUpdate(10L)).thenReturn(Optional.of(asset));
        when(assignmentRepository.findFirstByAssetIdAndStatusIn(10L, List.of(AssignmentStatus.ACTIVE)))
                .thenReturn(Optional.of(active));
        when(assignmentRepository.existsByAssetIdAndStatusIn(10L, List.of(AssignmentStatus.PENDING_CONFIRMATION)))
                .thenReturn(false);
        when(departmentService.requireDepartment(2L)).thenReturn(to);
        when(userAccountSyncService.findBySubject("cust-2")).thenReturn(Optional.empty());
        when(assignmentRepository.saveAndFlush(any(AssetAssignment.class)))
                .thenAnswer(inv -> {
                    AssetAssignment a = inv.getArgument(0);
                    if (a.getId() == null) ReflectionTestUtils.setField(a, "id", 200L);
                    return a;
                });
        when(transferRepository.saveAndFlush(any(AssetTransferRequest.class)))
                .thenAnswer(inv -> inv.getArgument(0));

        var res = service.process(3L, "officer-1");

        assertThat(res.status()).isEqualTo(TransferStatus.AWAITING_RECEIPT);
        assertThat(active.getStatus()).isEqualTo(AssignmentStatus.ACTIVE);
        assertThat(asset.getLocation()).isEqualTo("Room 204");
        assertThat(res.pendingAssignmentId()).isEqualTo(200L);
        verify(complianceService, never()).recalculateForAsset(any(), anyString());
    }

    @Test
    void confirmReceiptAtomicallySwapsAssignmentsAndRecordsComplianceFailure() {
        Asset asset = makeAsset(10L);
        Department from = makeDept(1L, "IT", "IT");
        Department to = makeDept(2L, "FIN", "Finance");
        AssetAssignment prevActive = AssetAssignment.createPending(asset, from, "cust-1", null, "officer-1");
        ReflectionTestUtils.setField(prevActive, "id", 100L);
        prevActive.confirmReceipt();

        AssetAssignment pending = AssetAssignment.createPending(asset, to, "cust-2", null, "officer-1");
        ReflectionTestUtils.setField(pending, "id", 200L);
        pending.linkTransferRequest(4L);

        AssetTransferRequest transfer = AssetTransferRequest.submit(
                "TRF-0004", asset, from, to, "cust-1", "cust-2", "cust-1", "Team move");
        ReflectionTestUtils.setField(transfer, "id", 4L);
        transfer.linkSourceAssignment(100L, "Room 204", null);
        transfer.approve("manager-1", "OK");
        transfer.markAwaitingReceipt("officer-1", 200L);

        when(transferRepository.findWithDetailsById(4L)).thenReturn(Optional.of(transfer));
        when(assetRepository.findByIdForUpdate(10L)).thenReturn(Optional.of(asset));
        when(departmentService.requireDepartment(2L)).thenReturn(to);
        when(assignmentRepository.findFirstByAssetIdAndStatusIn(10L, List.of(AssignmentStatus.PENDING_CONFIRMATION)))
                .thenReturn(Optional.of(pending));
        when(assignmentRepository.findFirstByAssetIdAndStatusIn(10L, List.of(AssignmentStatus.ACTIVE)))
                .thenReturn(Optional.of(prevActive));
        when(assignmentRepository.saveAndFlush(any(AssetAssignment.class)))
                .thenAnswer(inv -> inv.getArgument(0));
        when(transferRepository.saveAndFlush(any(AssetTransferRequest.class)))
                .thenAnswer(inv -> inv.getArgument(0));
        doThrow(new RuntimeException("Compliance timeout"))
                .when(complianceService).recalculateForAsset(any(), anyString());

        // Non-destination custodian blocked
        assertThatThrownBy(() -> service.confirmReceipt(4L, null, auth("cust-1", "DEPARTMENT_CUSTODIAN")))
                .isInstanceOf(ForbiddenOperationException.class);

        var res = service.confirmReceipt(
                4L,
                new ConfirmTransferReceiptRequest("Received in good order", null, "GOOD"),
                auth("cust-2", "DEPARTMENT_CUSTODIAN"));

        assertThat(res.status()).isEqualTo(TransferStatus.RECEIVED);
        assertThat(prevActive.getStatus()).isEqualTo(AssignmentStatus.ENDED);
        assertThat(pending.getStatus()).isEqualTo(AssignmentStatus.ACTIVE);
        assertThat(res.complianceSyncStatus()).isEqualTo("FAILED");
        assertThat(res.complianceSyncError()).contains("Compliance timeout");
    }

    @Test
    void cancelAwaitingReceiptCancelsPendingAssignmentAndPreservesActive() {
        Asset asset = makeAsset(10L);
        Department from = makeDept(1L, "IT", "IT");
        Department to = makeDept(2L, "FIN", "Finance");
        AssetAssignment pending = AssetAssignment.createPending(asset, to, "cust-2", null, "officer-1");
        ReflectionTestUtils.setField(pending, "id", 200L);
        pending.linkTransferRequest(5L);

        AssetTransferRequest transfer = AssetTransferRequest.submit(
                "TRF-0005", asset, from, to, "cust-1", "cust-2", "cust-1", "Move");
        ReflectionTestUtils.setField(transfer, "id", 5L);
        transfer.approve("manager-1", "OK");
        transfer.markAwaitingReceipt("officer-1", 200L);

        when(transferRepository.findWithDetailsById(5L)).thenReturn(Optional.of(transfer));
        when(assignmentRepository.findFirstByAssetIdAndStatusIn(10L, List.of(AssignmentStatus.PENDING_CONFIRMATION)))
                .thenReturn(Optional.of(pending));
        when(assignmentRepository.saveAndFlush(any(AssetAssignment.class)))
                .thenAnswer(inv -> inv.getArgument(0));
        when(transferRepository.saveAndFlush(any(AssetTransferRequest.class)))
                .thenAnswer(inv -> inv.getArgument(0));

        assertThatThrownBy(() -> service.cancel(5L, " ", auth("officer-1", "ASSET_OFFICER")))
                .isInstanceOf(BusinessRuleException.class);

        var res = service.cancel(5L, "Recipient moved teams", auth("officer-1", "ASSET_OFFICER"));

        assertThat(res.status()).isEqualTo(TransferStatus.CANCELLED);
        assertThat(pending.getStatus()).isEqualTo(AssignmentStatus.CANCELLED);
        assertThat(res.cancellationReason()).isEqualTo("Recipient moved teams");
    }

    @Test
    void reportProblemKeepsTransferAwaitingReceipt() {
        Asset asset = makeAsset(10L);
        Department from = makeDept(1L, "IT", "IT");
        Department to = makeDept(2L, "FIN", "Finance");
        AssetTransferRequest transfer = AssetTransferRequest.submit(
                "TRF-0006", asset, from, to, "cust-1", "cust-2", "cust-1", "Move");
        ReflectionTestUtils.setField(transfer, "id", 6L);
        transfer.approve("manager-1", "OK");
        transfer.markAwaitingReceipt("officer-1", 200L);

        when(transferRepository.findWithDetailsById(6L)).thenReturn(Optional.of(transfer));
        when(transferRepository.saveAndFlush(any(AssetTransferRequest.class)))
                .thenAnswer(inv -> inv.getArgument(0));

        var res = service.reportProblem(6L, "Screen cracked during handover", auth("cust-2", "DEPARTMENT_CUSTODIAN"));

        assertThat(res.status()).isEqualTo(TransferStatus.AWAITING_RECEIPT);
        assertThat(res.problemReportReason()).isEqualTo("Screen cracked during handover");
    }
}
