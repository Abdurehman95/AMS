package com.asseterp.reporting.unit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.asseterp.common.audit.AuditResult;
import com.asseterp.common.audit.AuditSanitizer;
import com.asseterp.common.error.ForbiddenOperationException;
import com.asseterp.reporting.audit.api.AuditController;
import com.asseterp.reporting.audit.api.InternalAuditController;
import com.asseterp.reporting.audit.api.dto.AuditEventRequest;
import com.asseterp.reporting.audit.application.AuditLogService;
import com.asseterp.reporting.audit.domain.AuditLog;
import com.asseterp.reporting.audit.persistence.AuditLogRepository;
import java.lang.reflect.Method;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PutMapping;

class AuditEnhancementTest {

    private final AuditLogRepository repo = mock(AuditLogRepository.class);
    private final AuditLogService service = new AuditLogService(repo);

    @Test
    void recordsStandardizedEventWithBeforeAfterDiffAndRedactsSecrets() {
        when(repo.findByEventId("evt-100")).thenReturn(Optional.empty());
        when(repo.saveAndFlush(any(AuditLog.class))).thenAnswer(inv -> {
            AuditLog l = inv.getArgument(0);
            ReflectionTestUtils.setField(l, "id", 10L);
            return l;
        });

        AuditEventRequest req = new AuditEventRequest(
                "evt-100",
                "asset-service",
                "ASSET_CONDITION",
                "12",
                "AST-0012",
                "ASSET_CONDITION_UPDATED",
                "user-officer-1",
                "EMP-0005",
                "ASSET_OFFICER",
                null, // omitted -> server UTC timestamp generated
                "corr-xyz",
                "SUCCESS",
                "Screen cracked during handover",
                Map.of("condition", "GOOD", "password", "super-secret"),
                Map.of("condition", "DAMAGED", "access_token", "jwt-abc"),
                Map.of("source", "MANUAL"),
                Map.of("licenseKey", "KEY-9999", "assetTag", "AST-0012"));

        var res = service.record(req);

        assertThat(res.id()).isEqualTo(10L);
        assertThat(res.businessReference()).isEqualTo("AST-0012");
        assertThat(res.employeeId()).isEqualTo("EMP-0005");
        assertThat(res.actorRole()).isEqualTo("ASSET_OFFICER");
        assertThat(res.result()).isEqualTo(AuditResult.SUCCESS.name());
        assertThat(res.reason()).isEqualTo("Screen cracked during handover");
        assertThat(res.correlationId()).isEqualTo("corr-xyz");
        assertThat(res.eventTimestamp()).isNotNull().isBeforeOrEqualTo(Instant.now());
        assertThat(res.previousValues()).containsEntry("condition", "GOOD").containsEntry("password", "[REDACTED]");
        assertThat(res.newValues()).containsEntry("condition", "DAMAGED").containsEntry("access_token", "[REDACTED]");
        assertThat(res.details()).containsEntry("licenseKey", "[REDACTED]").containsEntry("assetTag", "AST-0012");
    }

    @Test
    void duplicateEventIdIsIdempotent() {
        AuditLog existing = AuditLog.create(
                "evt-dup", "asset-service", "ASSET", "1", "AST-0001", "ASSET_REGISTERED",
                "actor-1", "EMP-0001", "ASSET_OFFICER", Instant.now(), "corr-1",
                "SUCCESS", null, Map.of(), Map.of(), Map.of(), Map.of());
        ReflectionTestUtils.setField(existing, "id", 1L);
        when(repo.findByEventId("evt-dup")).thenReturn(Optional.of(existing));

        var res = service.record(new AuditEventRequest(
                "evt-dup", "asset-service", "ASSET", "1", "ASSET_REGISTERED",
                "actor-1", Instant.now(), "corr-1", "SUCCESS", Map.of()));

        assertThat(res.id()).isEqualTo(1L);
        verify(repo, never()).saveAndFlush(any());
    }

    @Test
    void internalIngestRejectsUnauthorizedAndAcceptsInternalTokenOrRole() {
        InternalAuditController controller = new InternalAuditController(service, "top-secret-audit-token");
        AuditEventRequest req = new AuditEventRequest(
                "evt-sec", "asset-service", "ASSET", "1", "ASSET_REGISTERED",
                "actor-1", Instant.now(), "corr-1", "SUCCESS", Map.of());

        var custodian = new UsernamePasswordAuthenticationToken(
                "cust-1", "n/a", List.of(new SimpleGrantedAuthority("ROLE_DEPARTMENT_CUSTODIAN")));
        var internalSvc = new UsernamePasswordAuthenticationToken(
                "svc-asset", "n/a", List.of(new SimpleGrantedAuthority("ROLE_INTERNAL_SERVICE")));

        when(repo.findByEventId("evt-sec")).thenReturn(Optional.empty());
        when(repo.saveAndFlush(any(AuditLog.class))).thenAnswer(inv -> inv.getArgument(0));

        // Regular user without header -> REJECTED
        assertThatThrownBy(() -> controller.ingest(null, custodian, req))
                .isInstanceOf(ForbiddenOperationException.class);
        // Wrong header token -> REJECTED
        assertThatThrownBy(() -> controller.ingest("wrong-token", custodian, req))
                .isInstanceOf(ForbiddenOperationException.class);
        // Valid shared internal header -> ALLOWED
        assertThat(controller.ingest("top-secret-audit-token", null, req)).isNotNull();
        // ROLE_INTERNAL_SERVICE JWT -> ALLOWED
        assertThat(controller.ingest(null, internalSvc, req)).isNotNull();
    }

    @Test
    void auditControllerExposesNoUpdateOrDeleteEndpoints() {
        for (Method method : AuditController.class.getDeclaredMethods()) {
            assertThat(method.getAnnotation(PutMapping.class)).isNull();
            assertThat(method.getAnnotation(PatchMapping.class)).isNull();
            assertThat(method.getAnnotation(DeleteMapping.class)).isNull();
        }
    }

    @Test
    void correlatedEventsAndAccessLoggingPreventInfiniteRecursion() {
        AuditLog ev1 = AuditLog.create(
                "e1", "asset-service", "SOFTWARE_REQUEST", "2", "SWR-0002", "APPROVE_SOFTWARE_FOR_INSTALLATION",
                "officer-1", "EMP-0003", "ASSET_OFFICER", Instant.parse("2026-12-30T08:00:00Z"), "corr-chain",
                "SUCCESS", "Seats available", Map.of("status", "SUBMITTED"), Map.of("status", "APPROVED_FOR_INSTALLATION"),
                Map.of(), Map.of());
        AuditLog ev2 = AuditLog.create(
                "e2", "maintenance-service", "MAINTENANCE_REQUEST", "5", "MNT-0005", "CREATE_MAINTENANCE_REQUEST",
                "tech-1", "EMP-0007", "WORKSHOP_TECHNICIAN", Instant.parse("2026-12-30T08:01:00Z"), "corr-chain",
                "SUCCESS", null, Map.of(), Map.of("status", "REQUESTED"),
                Map.of(), Map.of());

        when(repo.findByCorrelationIdOrderByEventTimestampAscIdAsc("corr-chain")).thenReturn(List.of(ev1, ev2));

        var trace = service.getByCorrelationId("corr-chain", "auditor-1", "req-corr-99");
        assertThat(trace).hasSize(2);
        assertThat(trace.get(0).serviceName()).isEqualTo("asset-service");
        assertThat(trace.get(1).serviceName()).isEqualTo("maintenance-service");

        ArgumentCaptor<AuditLog> captor = ArgumentCaptor.forClass(AuditLog.class);
        verify(repo).save(captor.capture());
        assertThat(captor.getValue().getAction()).isEqualTo("AUDIT_CORRELATION_VIEWED");
        assertThat(captor.getValue().getPerformedBySubjectId()).isEqualTo("auditor-1");

        // Viewing an AUDIT_ACCESS record itself must NOT recursively log another view event
        AuditLog accessLog = AuditLog.create(
                "e3", "reporting-service", "AUDIT_LOG", "10", null, "AUDIT_RECORD_VIEWED",
                "auditor-1", null, null, Instant.now(), "c", "SUCCESS", null,
                Map.of(), Map.of(), Map.of(), Map.of());
        ReflectionTestUtils.setField(accessLog, "id", 99L);
        when(repo.findById(99L)).thenReturn(Optional.of(accessLog));
        org.mockito.Mockito.clearInvocations(repo);
        service.getById(99L, "auditor-1", "c2");
        verify(repo, never()).save(any());
    }

    @Test
    @SuppressWarnings("unchecked")
    void searchSupportsEnhancedFiltersAndPagination() {
        when(repo.findAll(any(Specification.class), any(PageRequest.class)))
                .thenReturn(new PageImpl<>(List.of(), PageRequest.of(0, 10), 0));

        var page = service.search(
                "asset-service", "ASSET", null, "REGISTERED",
                "EMP-0001", "EMP-0001", "AST-0001", "AST-0001",
                "SUCCESS", "corr-1",
                Instant.parse("2026-01-01T00:00:00Z"),
                Instant.parse("2026-12-31T23:59:59Z"),
                PageRequest.of(0, 10));

        assertThat(page.content()).isEmpty();
        assertThat(page.size()).isEqualTo(10);
    }

    @Test
    @SuppressWarnings("unchecked")
    void sanitizerRedactsNestedListsAndMaps() {
        Map<String, Object> safe = AuditSanitizer.sanitizeMap(Map.of(
                "nested", Map.of("refreshToken", "rt-123", "ok", "yes"),
                "items", List.of(Map.of("client_secret", "sec-1", "label", "ok"))));

        Map<String, Object> nested = (Map<String, Object>) safe.get("nested");
        assertThat(nested).containsEntry("refreshToken", "[REDACTED]").containsEntry("ok", "yes");
        List<Map<String, Object>> items = (List<Map<String, Object>>) safe.get("items");
        assertThat(items.get(0)).containsEntry("client_secret", "[REDACTED]").containsEntry("label", "ok");
    }
}

