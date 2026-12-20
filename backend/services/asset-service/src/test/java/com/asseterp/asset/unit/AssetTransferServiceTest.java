package com.asseterp.asset.unit;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.asseterp.asset.asset.domain.Asset;
import com.asseterp.asset.asset.domain.AssetCondition;
import com.asseterp.asset.asset.persistence.AssetRepository;
import com.asseterp.asset.assignment.persistence.AssetAssignmentRepository;
import com.asseterp.asset.audit.AuditPublisher;
import com.asseterp.asset.category.domain.AssetCategory;
import com.asseterp.asset.department.application.DepartmentService;
import com.asseterp.asset.department.domain.Department;
import com.asseterp.asset.employee.application.CustodianEligibilityValidator;
import com.asseterp.asset.transfer.api.dto.TransferDecisionRequest;
import com.asseterp.asset.transfer.application.AssetTransferService;
import com.asseterp.asset.transfer.domain.AssetTransferRequest;
import com.asseterp.asset.transfer.persistence.AssetTransferRequestRepository;
import com.asseterp.asset.user.application.UserAccountSyncService;
import com.asseterp.common.error.ForbiddenOperationException;
import com.asseterp.common.error.ResourceConflictException;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class AssetTransferServiceTest {

    private final AssetTransferRequestRepository transferRepository = mock(AssetTransferRequestRepository.class);
    private final AssetRepository assetRepository = mock(AssetRepository.class);
    private final AssetAssignmentRepository assignmentRepository = mock(AssetAssignmentRepository.class);
    private final DepartmentService departmentService = mock(DepartmentService.class);
    private final UserAccountSyncService userAccountSyncService = mock(UserAccountSyncService.class);
    private final CustodianEligibilityValidator custodianEligibilityValidator = mock(CustodianEligibilityValidator.class);
    private final AuditPublisher auditPublisher = mock(AuditPublisher.class);

    private final AssetTransferService service = new AssetTransferService(
            transferRepository,
            assetRepository,
            assignmentRepository,
            departmentService,
            userAccountSyncService,
            custodianEligibilityValidator,
            auditPublisher);

    @Test
    void rejectsSelfApprovalByRequester() {
        Asset asset = Asset.register("AST-1", "Laptop", null,
                AssetCategory.create("IT", "IT", null), null,
                null, null, null, null, null, null, AssetCondition.GOOD, null, null);
        Department from = Department.create("FIN", "Finance", null);
        Department to = Department.create("OPS", "Operations", null);
        AssetTransferRequest pending = AssetTransferRequest.submit(
                asset, from, to, "cust-1", "cust-2", "manager-1", "Move");
        when(transferRepository.findWithDetailsById(1L)).thenReturn(Optional.of(pending));

        assertThatThrownBy(() -> service.decide(1L, new TransferDecisionRequest(true, "Approved"), "manager-1"))
                .isInstanceOf(ForbiddenOperationException.class);
    }

    @Test
    void rejectsProcessingUnapprovedTransfer() {
        Asset asset = Asset.register("AST-1", "Laptop", null,
                AssetCategory.create("IT", "IT", null), null,
                null, null, null, null, null, null, AssetCondition.GOOD, null, null);
        Department from = Department.create("FIN", "Finance", null);
        Department to = Department.create("OPS", "Operations", null);
        AssetTransferRequest pending = AssetTransferRequest.submit(
                asset, from, to, "cust-1", "cust-2", "cust-1", "Move");
        when(transferRepository.findWithDetailsById(1L)).thenReturn(Optional.of(pending));

        assertThatThrownBy(() -> service.process(1L, "officer-1"))
                .isInstanceOf(ResourceConflictException.class);
    }
}

