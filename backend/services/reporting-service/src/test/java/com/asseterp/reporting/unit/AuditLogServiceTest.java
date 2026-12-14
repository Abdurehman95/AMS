package com.asseterp.reporting.unit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.asseterp.reporting.audit.api.dto.AuditEventRequest;
import com.asseterp.reporting.audit.api.dto.AuditLogResponse;
import com.asseterp.reporting.audit.application.AuditLogService;
import com.asseterp.reporting.audit.domain.AuditLog;
import com.asseterp.reporting.audit.persistence.AuditLogRepository;
import java.time.Instant;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class AuditLogServiceTest {

    private final AuditLogRepository repository = mock(AuditLogRepository.class);
    private final AuditLogService service = new AuditLogService(repository);

    @Test
    void redactsSensitiveFieldsFromAuditDetails() {
        when(repository.findByEventId("evt-1")).thenReturn(Optional.empty());
        when(repository.saveAndFlush(any(AuditLog.class))).thenAnswer(inv -> inv.getArgument(0));

        AuditLogResponse response = service.record(new AuditEventRequest(
                "evt-1", "asset-service", "ASSET", "1", "REGISTER_ASSET",
                "officer-1", Instant.now(), "corr-1", "SUCCESS",
                Map.of("assetTag", "AST-1", "access_token", "secret-jwt", "password", "hunter2")));

        assertThat(response.details()).containsEntry("assetTag", "AST-1");
        assertThat(response.details()).containsEntry("access_token", "[REDACTED]");
        assertThat(response.details()).containsEntry("password", "[REDACTED]");
    }
}

