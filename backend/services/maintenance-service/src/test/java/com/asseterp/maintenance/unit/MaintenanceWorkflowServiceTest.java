package com.asseterp.maintenance.unit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.asseterp.common.error.BusinessRuleException;
import com.asseterp.common.error.ForbiddenOperationException;
import com.asseterp.common.error.ResourceConflictException;
import com.asseterp.common.identifier.BusinessIdentifierGenerator;
import com.asseterp.maintenance.approval.domain.ApprovalStatus;
import com.asseterp.maintenance.approval.domain.MaintenanceApproval;
import com.asseterp.maintenance.approval.persistence.MaintenanceApprovalRepository;
import com.asseterp.maintenance.audit.AuditPublisher;
import com.asseterp.maintenance.diagnosis.domain.MaintenanceDiagnosis;
import com.asseterp.maintenance.diagnosis.domain.RepairClassification;
import com.asseterp.maintenance.diagnosis.persistence.MaintenanceDiagnosisRepository;
import com.asseterp.maintenance.inspection.persistence.MaintenanceInspectionRepository;
import com.asseterp.maintenance.integration.AssetServiceClient;
import com.asseterp.maintenance.request.api.dto.CreateMaintenanceRequestDto;
import com.asseterp.maintenance.request.api.dto.MaintenanceWorkflowDtos.CompleteMaintenanceDto;
import com.asseterp.maintenance.request.api.dto.MaintenanceWorkflowDtos.RecordDiagnosisDto;
import com.asseterp.maintenance.request.api.dto.MaintenanceWorkflowDtos.RecordWorkDto;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import com.asseterp.maintenance.request.application.MaintenanceWorkflowService;
import com.asseterp.maintenance.request.domain.MaintenancePriority;
import com.asseterp.maintenance.request.domain.MaintenanceRequest;
import com.asseterp.maintenance.request.domain.MaintenanceStatus;
import com.asseterp.maintenance.request.persistence.MaintenanceRequestRepository;
import com.asseterp.maintenance.work.domain.MaintenanceWorkRecord;
import com.asseterp.maintenance.work.persistence.MaintenanceWorkRecordRepository;
import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

class MaintenanceWorkflowServiceTest {

    private final MaintenanceRequestRepository requestRepository = mock(MaintenanceRequestRepository.class);
    private final MaintenanceInspectionRepository inspectionRepository = mock(MaintenanceInspectionRepository.class);
    private final MaintenanceDiagnosisRepository diagnosisRepository = mock(MaintenanceDiagnosisRepository.class);
    private final MaintenanceApprovalRepository approvalRepository = mock(MaintenanceApprovalRepository.class);
    private final MaintenanceWorkRecordRepository workRecordRepository = mock(MaintenanceWorkRecordRepository.class);
    private final AssetServiceClient assetServiceClient = mock(AssetServiceClient.class);
    private final AuditPublisher auditPublisher = mock(AuditPublisher.class);
    private final BusinessIdentifierGenerator identifierGenerator = mock(BusinessIdentifierGenerator.class);

    private final MaintenanceWorkflowService service = new MaintenanceWorkflowService(
            requestRepository,
            inspectionRepository,
            diagnosisRepository,
            approvalRepository,
            workRecordRepository,
            assetServiceClient,
            auditPublisher,
            identifierGenerator);

    @Test
    void blocksRepairWorkOnMajorMaintenanceBeforeApproval() {
        MaintenanceRequest req = MaintenanceRequest.create(
                "MNT-1", 10L, "AST-1", "cust-1", "Engine overhaul", MaintenancePriority.HIGH, true);
        req.assignTechnician("tech-1");
        req.submitForApproval();

        when(requestRepository.findById(1L)).thenReturn(Optional.of(req));

        assertThatThrownBy(() -> service.recordWork(
                1L, new RecordWorkDto("Overhaul", null, null, null, BigDecimal.ZERO), "tech-1"))
                .isInstanceOf(ResourceConflictException.class);
    }

    @Test
    void preventsSelfApprovalOfMaintenanceApproval() {
        MaintenanceRequest req = MaintenanceRequest.create(
                "MNT-2", 10L, "AST-1", "cust-1", "Major repair", MaintenancePriority.HIGH, true);
        MaintenanceApproval approval = MaintenanceApproval.createPending(req, "manager-1", "Please approve");

        when(approvalRepository.findWithRequestById(5L)).thenReturn(Optional.of(approval));

        assertThatThrownBy(() -> service.approve(5L, "Approved", "manager-1"))
                .isInstanceOf(ForbiddenOperationException.class);
    }

    @Test
    void blocksRepairWhenLatestApprovalIsRejectedDespiteEarlierApprovedRecord() {
        MaintenanceRequest req = MaintenanceRequest.create(
                "MNT-3", 10L, "AST-1", "cust-1", "Gearbox fault", MaintenancePriority.HIGH, true);
        req.assignTechnician("tech-1");
        req.markDiagnosed(true);

        MaintenanceApproval newerRejected = MaintenanceApproval.createPending(req, "tech-1", "Resubmitted");
        newerRejected.reject("manager-1", "Needs revised quote");
        MaintenanceApproval olderApproved = MaintenanceApproval.createPending(req, "tech-1", "Initial");
        olderApproved.approve("manager-1", "Earlier ok");

        when(requestRepository.findById(3L)).thenReturn(Optional.of(req));
        when(approvalRepository.findByMaintenanceRequestIdOrderByRequestedAtDesc(3L))
                .thenReturn(java.util.List.of(newerRejected, olderApproved));

        assertThatThrownBy(() -> service.recordWork(
                3L, new RecordWorkDto("Proceeding anyway", null, null, null, BigDecimal.ZERO), "tech-1"))
                .isInstanceOf(ResourceConflictException.class);
    }

    @Test
    void autoSubmitsMajorRepairDiagnosisForManagerApproval() {
        MaintenanceRequest req = MaintenanceRequest.create(
                "MNT-4", 10L, "AST-4", "cust-1", "Board failure", MaintenancePriority.HIGH, false);
        ReflectionTestUtils.setField(req, "id", 4L);
        req.assignTechnician("tech-1");
        req.markInspected();

        when(requestRepository.findById(4L)).thenReturn(Optional.of(req));
        when(diagnosisRepository.saveAndFlush(any(MaintenanceDiagnosis.class)))
                .thenAnswer(inv -> inv.getArgument(0));
        when(approvalRepository.existsByMaintenanceRequestIdAndApprovalStatus(4L, ApprovalStatus.PENDING))
                .thenReturn(false);
        when(approvalRepository.saveAndFlush(any(MaintenanceApproval.class)))
                .thenAnswer(inv -> inv.getArgument(0));
        when(requestRepository.saveAndFlush(any(MaintenanceRequest.class)))
                .thenAnswer(inv -> inv.getArgument(0));

        service.recordDiagnosis(
                4L,
                new RecordDiagnosisDto("Mainboard short", "Power surge", "Replace mainboard", true),
                "tech-1");

        assertThat(req.getStatus()).isEqualTo(MaintenanceStatus.PENDING_APPROVAL);
        assertThat(req.isMajorMaintenance()).isTrue();
        verify(approvalRepository).saveAndFlush(any(MaintenanceApproval.class));
    }

    @Test
    void minorRepairDiagnosisDoesNotCreateManagerApproval() {
        MaintenanceRequest req = MaintenanceRequest.create(
                "MNT-5", 10L, "AST-5", "cust-1", "Loose cable", MaintenancePriority.LOW, false);
        ReflectionTestUtils.setField(req, "id", 5L);
        req.assignTechnician("tech-1");
        req.markInspected();

        when(requestRepository.findById(5L)).thenReturn(Optional.of(req));
        when(diagnosisRepository.saveAndFlush(any(MaintenanceDiagnosis.class)))
                .thenAnswer(inv -> inv.getArgument(0));
        when(requestRepository.saveAndFlush(any(MaintenanceRequest.class)))
                .thenAnswer(inv -> inv.getArgument(0));

        service.recordDiagnosis(
                5L,
                new RecordDiagnosisDto("Cable unplugged", "Vibration", "Reseat display cable", false),
                "tech-1");

        assertThat(req.getStatus()).isEqualTo(MaintenanceStatus.DIAGNOSED);
        assertThat(req.isMajorMaintenance()).isFalse();
        verify(approvalRepository, never()).saveAndFlush(any(MaintenanceApproval.class));
    }

    @Test
    void completeRequiresActiveCollectionLocation() {
        MaintenanceRequest req = MaintenanceRequest.create(
                "MNT-6", 10L, "AST-6", "cust-1", "Keyboard fault", MaintenancePriority.MEDIUM, false);
        ReflectionTestUtils.setField(req, "id", 6L);
        req.assignTechnician("tech-1");
        req.startWork();

        MaintenanceWorkRecord work = MaintenanceWorkRecord.record(
                req, "tech-1", "Replaced keyboard", null, null, "Passed", BigDecimal.ZERO);

        when(requestRepository.findById(6L)).thenReturn(Optional.of(req));
        when(workRecordRepository.findByMaintenanceRequestIdOrderByCreatedAtDesc(6L))
                .thenReturn(List.of(work));
        when(assetServiceClient.listLocations(true))
                .thenReturn(List.of(new AssetServiceClient.LocationSummaryResponse(
                        2L, "LOC01", "it support", "floor 3", true)));

        assertThatThrownBy(() -> service.complete(
                6L, new CompleteMaintenanceDto("Done", "GOOD", "Replaced keys", null), "tech-1"))
                .isInstanceOf(BusinessRuleException.class)
                .hasMessageContaining("collection location");

        assertThatThrownBy(() -> service.complete(
                6L, new CompleteMaintenanceDto("Done", "GOOD", "Replaced keys", 999L), "tech-1"))
                .isInstanceOf(BusinessRuleException.class)
                .hasMessageContaining("does not exist or is inactive");
    }

    @Test
    void createRequestDoesNotForceMajorMaintenanceBeforeDiagnosis() {
        when(requestRepository.existsByAssetIdAndStatusNotIn(any(), any())).thenReturn(false);
        when(assetServiceClient.checkMaintenanceEligibility(10L))
                .thenReturn(new AssetServiceClient.AssetEligibilityResponse(
                        10L, "AST-10", "Laptop", "ASSIGNED", "GOOD",
                        true, "Eligible", 1L, "IT", "cust-1"));
        when(identifierGenerator.nextId(any(), any())).thenReturn("MNT-0010");
        when(requestRepository.saveAndFlush(any(MaintenanceRequest.class)))
                .thenAnswer(inv -> inv.getArgument(0));

        Authentication auth = new UsernamePasswordAuthenticationToken("cust-1", "n/a", List.of());
        var res = service.createRequest(
                new CreateMaintenanceRequestDto(10L, "Slow boot", MaintenancePriority.MEDIUM, true),
                auth);

        assertThat(res.majorMaintenance()).isFalse();
        assertThat(res.status()).isEqualTo(MaintenanceStatus.REQUESTED);
        verify(approvalRepository, never()).saveAndFlush(any(MaintenanceApproval.class));
    }

    @Test
    void minorReplacementDiagnosisClearsCustodianFlagAndAllowsDirectRepair() {
        MaintenanceRequest req = MaintenanceRequest.create(
                "MNT-7", 10L, "AST-7", "cust-1", "Frayed power cable", MaintenancePriority.MEDIUM, true);
        ReflectionTestUtils.setField(req, "id", 7L);
        req.assignTechnician("tech-1");
        req.markInspected();

        when(requestRepository.findById(7L)).thenReturn(Optional.of(req));
        when(diagnosisRepository.saveAndFlush(any(MaintenanceDiagnosis.class)))
                .thenAnswer(inv -> inv.getArgument(0));
        when(approvalRepository.findByMaintenanceRequestIdOrderByRequestedAtDesc(7L))
                .thenReturn(List.of());
        when(requestRepository.saveAndFlush(any(MaintenanceRequest.class)))
                .thenAnswer(inv -> inv.getArgument(0));

        service.recordDiagnosis(
                7L,
                new RecordDiagnosisDto(
                        "Cable insulation worn", "Wear", "Swap power cable", false,
                        RepairClassification.MINOR_REPLACEMENT, "Power cable", "CBL-01",
                        BigDecimal.valueOf(15)),
                "tech-1");

        assertThat(req.isMajorMaintenance()).isFalse();
        assertThat(req.getStatus()).isEqualTo(MaintenanceStatus.DIAGNOSED);
        verify(approvalRepository, never()).saveAndFlush(any(MaintenanceApproval.class));
        service.ensureExecutableForRepair(req);
    }

    @Test
    void submitForApprovalRejectsRoutineOrMinorDiagnosis() {
        MaintenanceRequest req = MaintenanceRequest.create(
                "MNT-8", 10L, "AST-8", "cust-1", "Dusty fan", MaintenancePriority.LOW, false);
        ReflectionTestUtils.setField(req, "id", 8L);
        req.assignTechnician("tech-1");
        req.markDiagnosed(false);

        MaintenanceDiagnosis routine = MaintenanceDiagnosis.record(
                req, "tech-1", "Fan dust", "Environment", "Clean fan",
                RepairClassification.ROUTINE_REPAIR, null, null, null);

        when(requestRepository.findById(8L)).thenReturn(Optional.of(req));
        when(diagnosisRepository.findByMaintenanceRequestIdOrderByDiagnosedAtDesc(8L))
                .thenReturn(List.of(routine));

        assertThatThrownBy(() -> service.submitForApproval(8L, "Unnecessary", "tech-1"))
                .isInstanceOf(BusinessRuleException.class)
                .hasMessageContaining("MAJOR_REPLACEMENT");
    }

    @Test
    void majorReplacementRequiresDetailsAndReassessesApprovalWhenChanged() {
        MaintenanceRequest req = MaintenanceRequest.create(
                "MNT-9", 10L, "AST-9", "cust-1", "System dead", MaintenancePriority.HIGH, true);
        ReflectionTestUtils.setField(req, "id", 9L);
        req.assignTechnician("tech-1");
        req.markApproved();

        MaintenanceDiagnosis newMajor = MaintenanceDiagnosis.record(
                req, "tech-1", "Motherboard fried", "Short", "Replace motherboard",
                RepairClassification.MAJOR_REPLACEMENT, "Motherboard rev B", "MB-02",
                BigDecimal.valueOf(450));
        ReflectionTestUtils.setField(newMajor, "id", 200L);

        MaintenanceApproval oldApproved = MaintenanceApproval.createPending(req, "tech-1", "Old plan");
        ReflectionTestUtils.setField(oldApproved, "diagnosisId", 100L);
        oldApproved.approve("manager-1", "Approved old CPU fan");

        when(requestRepository.findById(9L)).thenReturn(Optional.of(req));
        when(diagnosisRepository.saveAndFlush(any(MaintenanceDiagnosis.class)))
                .thenReturn(newMajor);
        when(approvalRepository.existsByMaintenanceRequestIdAndApprovalStatus(9L, ApprovalStatus.PENDING))
                .thenReturn(false);
        when(approvalRepository.saveAndFlush(any(MaintenanceApproval.class)))
                .thenAnswer(inv -> inv.getArgument(0));
        when(requestRepository.saveAndFlush(any(MaintenanceRequest.class)))
                .thenAnswer(inv -> inv.getArgument(0));
        when(diagnosisRepository.findByMaintenanceRequestIdOrderByDiagnosedAtDesc(9L))
                .thenReturn(List.of(newMajor));
        when(approvalRepository.findByMaintenanceRequestIdOrderByRequestedAtDesc(9L))
                .thenReturn(List.of(oldApproved));

        assertThatThrownBy(() -> service.recordDiagnosis(
                9L,
                new RecordDiagnosisDto(
                        "Motherboard fried", "Short", "", true,
                        RepairClassification.MAJOR_REPLACEMENT, "", null, null),
                "tech-1"))
                .isInstanceOf(BusinessRuleException.class)
                .hasMessageContaining("replacement details");

        service.recordDiagnosis(
                9L,
                new RecordDiagnosisDto(
                        "Motherboard fried", "Short", "Replace motherboard", true,
                        RepairClassification.MAJOR_REPLACEMENT, "Motherboard rev B", "MB-02",
                        BigDecimal.valueOf(450)),
                "tech-1");

        assertThat(req.getStatus()).isEqualTo(MaintenanceStatus.PENDING_APPROVAL);
        assertThatThrownBy(() -> service.ensureExecutableForRepair(req))
                .isInstanceOf(ResourceConflictException.class);
    }
}

