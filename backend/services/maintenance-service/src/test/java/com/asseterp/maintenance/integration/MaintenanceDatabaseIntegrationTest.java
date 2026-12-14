package com.asseterp.maintenance.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.asseterp.maintenance.approval.domain.MaintenanceApproval;
import com.asseterp.maintenance.approval.persistence.MaintenanceApprovalRepository;
import com.asseterp.maintenance.diagnosis.domain.MaintenanceDiagnosis;
import com.asseterp.maintenance.diagnosis.persistence.MaintenanceDiagnosisRepository;
import com.asseterp.maintenance.inspection.domain.MaintenanceInspection;
import com.asseterp.maintenance.inspection.persistence.MaintenanceInspectionRepository;
import com.asseterp.maintenance.material.domain.MaintenanceMaterialUsage;
import com.asseterp.maintenance.material.persistence.MaintenanceMaterialUsageRepository;
import com.asseterp.maintenance.request.domain.MaintenancePriority;
import com.asseterp.maintenance.request.domain.MaintenanceRequest;
import com.asseterp.maintenance.request.persistence.MaintenanceRequestRepository;
import com.asseterp.maintenance.sparepart.domain.SparePart;
import com.asseterp.maintenance.sparepart.persistence.SparePartRepository;
import com.asseterp.maintenance.work.domain.MaintenanceWorkRecord;
import com.asseterp.maintenance.work.persistence.MaintenanceWorkRecordRepository;
import java.math.BigDecimal;
import javax.sql.DataSource;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

@SpringBootTest(properties = {
        "eureka.client.enabled=false",
        "spring.cloud.discovery.enabled=false"
})
@Testcontainers
class MaintenanceDatabaseIntegrationTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:16-alpine");

    @MockitoBean
    private JwtDecoder jwtDecoder;

    @Autowired
    private DataSource dataSource;

    @Autowired
    private MaintenanceRequestRepository requestRepository;

    @Autowired
    private MaintenanceInspectionRepository inspectionRepository;

    @Autowired
    private MaintenanceDiagnosisRepository diagnosisRepository;

    @Autowired
    private MaintenanceApprovalRepository approvalRepository;

    @Autowired
    private MaintenanceWorkRecordRepository workRecordRepository;

    @Autowired
    private SparePartRepository sparePartRepository;

    @Autowired
    private MaintenanceMaterialUsageRepository materialUsageRepository;

    @Test
    void flywayAppliesMigrationsAndPersistsMaintenanceGraph() {
        JdbcTemplate jdbc = new JdbcTemplate(dataSource);
        Integer appliedCount = jdbc.queryForObject(
                "SELECT COUNT(*) FROM flyway_schema_history WHERE success = true", Integer.class);
        assertThat(appliedCount).isGreaterThanOrEqualTo(4);

        MaintenanceRequest req = requestRepository.saveAndFlush(MaintenanceRequest.create(
                "MNT-2026-001", 100L, "AST-0001", "custodian-1",
                "Power supply failure", MaintenancePriority.HIGH, true));

        inspectionRepository.saveAndFlush(MaintenanceInspection.record(
                req, "tech-1", "Burned PSU capacitor", "DAMAGED", "Replace PSU"));
        diagnosisRepository.saveAndFlush(MaintenanceDiagnosis.record(
                req, "tech-1", "Faulty PSU", "Voltage surge", "PSU replacement", true));
        approvalRepository.saveAndFlush(MaintenanceApproval.createPending(req, "officer-1", "Major repair"));
        workRecordRepository.saveAndFlush(MaintenanceWorkRecord.record(
                req, "tech-1", "Replaced PSU", null, null, "Operational", new BigDecimal("25.00")));

        SparePart part = sparePartRepository.saveAndFlush(SparePart.create(
                "PSU-500W", "500W Power Supply", "ATX PSU", "UNIT",
                new BigDecimal("5.000"), new BigDecimal("1.000"), new BigDecimal("80.00")));

        // Duplicate part code rejected
        assertThatThrownBy(() -> sparePartRepository.saveAndFlush(SparePart.create(
                "PSU-500W", "Duplicate", null, "UNIT",
                new BigDecimal("1.000"), null, null)))
                .isInstanceOf(DataIntegrityViolationException.class);

        part.consume(new BigDecimal("1.000"));
        sparePartRepository.saveAndFlush(part);

        MaintenanceMaterialUsage usage = materialUsageRepository.saveAndFlush(
                MaintenanceMaterialUsage.record(req, part, new BigDecimal("1.000"), new BigDecimal("80.00"), "tech-1"));
        assertThat(usage.getId()).isNotNull();
    }
}

