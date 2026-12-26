package com.asseterp.asset.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.asseterp.asset.asset.domain.Asset;
import com.asseterp.asset.asset.domain.AssetCondition;
import com.asseterp.asset.asset.persistence.AssetRepository;
import com.asseterp.asset.assignment.domain.AssetAssignment;
import com.asseterp.asset.assignment.persistence.AssetAssignmentRepository;
import com.asseterp.asset.category.domain.AssetCategory;
import com.asseterp.asset.category.persistence.AssetCategoryRepository;
import com.asseterp.asset.condition.domain.AssetConditionHistory;
import com.asseterp.asset.condition.domain.ConditionChangeSource;
import com.asseterp.asset.condition.persistence.AssetConditionHistoryRepository;
import com.asseterp.asset.department.domain.Department;
import com.asseterp.asset.department.persistence.DepartmentRepository;
import com.asseterp.asset.receiving.domain.QualificationStatus;
import com.asseterp.asset.receiving.domain.ReceivedItem;
import com.asseterp.asset.receiving.domain.ReceivingRecord;
import com.asseterp.asset.receiving.domain.ReceivingType;
import com.asseterp.asset.receiving.domain.VerificationStatus;
import com.asseterp.asset.receiving.persistence.ReceivedItemRepository;
import com.asseterp.asset.receiving.persistence.ReceivingRecordRepository;
import com.asseterp.asset.transfer.domain.AssetTransferRequest;
import com.asseterp.asset.transfer.persistence.AssetTransferRequestRepository;
import java.math.BigDecimal;
import java.time.LocalDate;
import javax.sql.DataSource;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.support.TransactionTemplate;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

@SpringBootTest(properties = {
        "eureka.client.enabled=false",
        "spring.cloud.discovery.enabled=false"
})
@Testcontainers
class AssetDatabaseIntegrationTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:16-alpine");

    @MockitoBean
    private JwtDecoder jwtDecoder;

    @Autowired
    private DataSource dataSource;

    @Autowired
    private DepartmentRepository departmentRepository;

    @Autowired
    private AssetCategoryRepository categoryRepository;

    @Autowired
    private ReceivingRecordRepository receivingRecordRepository;

    @Autowired
    private ReceivedItemRepository receivedItemRepository;

    @Autowired
    private AssetRepository assetRepository;

    @Autowired
    private AssetAssignmentRepository assignmentRepository;

    @Autowired
    private AssetTransferRequestRepository transferRepository;

    @Autowired
    private AssetConditionHistoryRepository conditionHistoryRepository;

    @Autowired
    private TransactionTemplate transactionTemplate;

    @Test
    void flywayAppliesAllMigrationsAndEnforcesDatabaseConstraints() {
        JdbcTemplate jdbc = new JdbcTemplate(dataSource);
        Integer appliedCount = jdbc.queryForObject(
                "SELECT COUNT(*) FROM flyway_schema_history WHERE success = true", Integer.class);
        assertThat(appliedCount).isGreaterThanOrEqualTo(6);

        Department deptA = departmentRepository.saveAndFlush(Department.create("FIN", "Finance", "Finance Dept"));
        Department deptB = departmentRepository.saveAndFlush(Department.create("OPS", "Operations", "Operations Dept"));
        AssetCategory cat = categoryRepository.saveAndFlush(AssetCategory.create("IT-HW", "IT Hardware", "Computers"));

        ReceivingRecord rr = receivingRecordRepository.saveAndFlush(
                ReceivingRecord.create("REC-2026-001", ReceivingType.PURCHASE, "PO-101",
                        LocalDate.of(2026, 12, 1), "Acme Supplies", "Workstations", "store-user-1"));

        ReceivedItem ri = ReceivedItem.create(rr, "Workstation Pro", "Desktop", 1, new BigDecimal("1500.00"));
        ri.verify(VerificationStatus.VERIFIED, "Inspected", "store-user-1");
        ri.qualify(QualificationStatus.FIXED_ASSET, "Qualified", "asset-officer-1");
        ri = receivedItemRepository.saveAndFlush(ri);

        Asset asset = assetRepository.saveAndFlush(Asset.register(
                "AST-0001", "Workstation Pro", "Finance PC", cat, ri,
                "SN-100", "OptiPlex", "Dell", LocalDate.of(2026, 12, 1),
                new BigDecimal("1500.00"), "USD", AssetCondition.NEW, "HQ-2F", null));

        // Duplicate asset_tag rejected by database unique constraint
        Asset duplicateTag = Asset.register(
                "AST-0001", "Duplicate", null, cat, null,
                null, null, null, null, null, null, AssetCondition.GOOD, null, null);
        assertThatThrownBy(() -> assetRepository.saveAndFlush(duplicateTag))
                .isInstanceOf(DataIntegrityViolationException.class);

        // Partial unique index enforces at most one active/pending assignment
        AssetAssignment first = assignmentRepository.saveAndFlush(
                AssetAssignment.createPending(asset, deptA, "custodian-1", null, "asset-officer-1"));
        AssetAssignment conflicting = AssetAssignment.createPending(asset, deptB, "custodian-2", null, "asset-officer-1");
        assertThatThrownBy(() -> assignmentRepository.saveAndFlush(conflicting))
                .isInstanceOf(DataIntegrityViolationException.class);

        // Ending the assignment allows creating a replacement assignment
        first.end("Reassigned");
        assignmentRepository.saveAndFlush(first);
        AssetAssignment second = assignmentRepository.saveAndFlush(
                AssetAssignment.createPending(asset, deptB, "custodian-2", null, "asset-officer-1"));
        assertThat(second.getId()).isNotNull();

        // Transfer check constraint prevents same source and destination department
        AssetTransferRequest invalidTransfer = AssetTransferRequest.submit(
                "TRF-0001", asset, deptA, deptA, "custodian-1", "custodian-2", "custodian-1", "Same dept");
        assertThatThrownBy(() -> transferRepository.saveAndFlush(invalidTransfer))
                .isInstanceOf(DataIntegrityViolationException.class);

        // Condition history persists
        AssetConditionHistory history = conditionHistoryRepository.saveAndFlush(
                AssetConditionHistory.record(asset, null, AssetCondition.NEW, "Initial condition",
                        "asset-officer-1", ConditionChangeSource.RECEIVING));
        assertThat(history.getId()).isNotNull();
    }

    @Test
    void transactionRollbackLeavesNoPersistedData() {
        transactionTemplate.executeWithoutResult(status -> {
            departmentRepository.saveAndFlush(Department.create("TMP", "Temp Dept", null));
            status.setRollbackOnly();
        });

        assertThat(departmentRepository.findByCodeIgnoreCase("TMP")).isEmpty();
    }
}

