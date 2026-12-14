package com.asseterp.reporting.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.asseterp.reporting.audit.domain.AuditLog;
import com.asseterp.reporting.audit.persistence.AuditLogRepository;
import com.asseterp.reporting.report.domain.ReportRecord;
import com.asseterp.reporting.report.domain.ReportStatus;
import com.asseterp.reporting.report.persistence.ReportRecordRepository;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Map;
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
class ReportingDatabaseIntegrationTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:16-alpine");

    @MockitoBean
    private JwtDecoder jwtDecoder;

    @Autowired
    private DataSource dataSource;

    @Autowired
    private ReportRecordRepository reportRecordRepository;

    @Autowired
    private AuditLogRepository auditLogRepository;

    @Test
    void flywayAppliesMigrationsAndPersistsReportAndJsonbAuditLogs() {
        JdbcTemplate jdbc = new JdbcTemplate(dataSource);
        Integer appliedCount = jdbc.queryForObject(
                "SELECT COUNT(*) FROM flyway_schema_history WHERE success = true", Integer.class);
        assertThat(appliedCount).isGreaterThanOrEqualTo(2);

        ReportRecord report = reportRecordRepository.saveAndFlush(ReportRecord.record(
                "RPT-2026-001", "ASSET_INVENTORY", "auditor-1",
                LocalDate.of(2026, 1, 1), LocalDate.of(2026, 12, 31),
                ReportStatus.GENERATED, "status=AVAILABLE", 12L));
        assertThat(report.getId()).isNotNull();

        AuditLog audit = auditLogRepository.saveAndFlush(AuditLog.create(
                "evt-001", "asset-service", "ASSET", "1", "REGISTER_ASSET",
                "asset-officer-1", Instant.now(), "corr-1", "SUCCESS",
                Map.of("assetTag", "AST-0001", "status", "AVAILABLE")));
        assertThat(audit.getId()).isNotNull();
        assertThat(audit.getDetails()).containsEntry("assetTag", "AST-0001");

        assertThatThrownBy(() -> auditLogRepository.saveAndFlush(AuditLog.create(
                "evt-001", "asset-service", "ASSET", "1", "REGISTER_ASSET",
                "asset-officer-1", Instant.now(), "corr-2", "SUCCESS", Map.of())))
                .isInstanceOf(DataIntegrityViolationException.class);
    }
}

