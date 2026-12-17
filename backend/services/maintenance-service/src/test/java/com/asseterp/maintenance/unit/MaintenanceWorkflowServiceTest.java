package com.asseterp.maintenance.unit;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.asseterp.common.error.ForbiddenOperationException;
import com.asseterp.common.error.ResourceConflictException;
import com.asseterp.maintenance.approval.domain.MaintenanceApproval;
import com.asseterp.maintenance.approval.persistence.MaintenanceApprovalRepository;
import com.asseterp.maintenance.audit.AuditPublisher;
import com.asseterp.maintenance.diagnosis.persistence.MaintenanceDiagnosisRepository;
import com.asseterp.maintenance.inspection.persistence.MaintenanceInspectionRepository;
import com.asseterp.maintenance.integration.AssetServiceClient;
import com.asseterp.maintenance.request.api.dto.MaintenanceWorkflowDtos.RecordWorkDto;
import com.asseterp.maintenance.request.application.MaintenanceWorkflowService;
import com.asseterp.maintenance.request.domain.MaintenancePriority;
import com.asseterp.maintenance.request.domain.MaintenanceRequest;
import com.asseterp.maintenance.request.persistence.MaintenanceRequestRepository;
import com.asseterp.maintenance.work.persistence.MaintenanceWorkRecordRepository;
import java.math.BigDecimal;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class MaintenanceWorkflowServiceTest {

    private final MaintenanceRequestRepository requestRepository = mock(MaintenanceRequestRepository.class);
    private final MaintenanceInspectionRepository inspectionRepository = mock(MaintenanceInspectionRepository.class);
    private final MaintenanceDiagnosisRepository diagnosisRepository = mock(MaintenanceDiagnosisRepository.class);
    private final MaintenanceApprovalRepository approvalRepository = mock(MaintenanceApprovalRepository.class);
    private final MaintenanceWorkRecordRepository workRecordRepository = mock(MaintenanceWorkRecordRepository.class);
    private final AssetServiceClient assetServiceClient = mock(AssetServiceClient.class);
    private final AuditPublisher auditPublisher = mock(AuditPublisher.class);

    private final MaintenanceWorkflowService service = new MaintenanceWorkflowService(
            requestRepository,
            inspectionRepository,
            diagnosisRepository,
            approvalRepository,
            workRecordRepository,
            assetServiceClient,
            auditPublisher);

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
}

