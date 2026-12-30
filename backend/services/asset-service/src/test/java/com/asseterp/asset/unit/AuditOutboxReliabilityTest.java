package com.asseterp.asset.unit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.asseterp.asset.audit.AuditOutboxEvent;
import com.asseterp.asset.audit.AuditOutboxEventRepository;
import com.asseterp.asset.audit.AuditOutboxRelay;
import com.asseterp.asset.audit.AuditPublisher;
import com.asseterp.common.audit.AuditOutboxBackoff;
import com.asseterp.common.audit.AuditOutboxStatus;
import com.asseterp.common.audit.AuditResult;
import com.asseterp.common.logging.CorrelationIdHolder;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.slf4j.MDC;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.client.RestClient;

class AuditOutboxReliabilityTest {

    @AfterEach
    void cleanup() {
        SecurityContextHolder.clearContext();
        MDC.remove(CorrelationIdHolder.MDC_KEY);
    }

    @Test
    void publisherPersistsSanitizedEventIntoLocalOutboxEvenWithoutReportingService() {
        AuditOutboxEventRepository repo = mock(AuditOutboxEventRepository.class);
        when(repo.save(any(AuditOutboxEvent.class))).thenAnswer(inv -> inv.getArgument(0));
        AuditPublisher publisher = new AuditPublisher(repo);

        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(
                "officer-1", "n/a", List.of(new SimpleGrantedAuthority("ROLE_ASSET_OFFICER"))));
        MDC.put(CorrelationIdHolder.MDC_KEY, "corr-outbox-1");

        publisher.publishChange(
                "ASSET_CONDITION",
                42L,
                "AST-0042",
                "ASSET_CONDITION_UPDATED",
                "EMP-0009",
                AuditResult.SUCCESS,
                "Inspection damage",
                Map.of("condition", "GOOD", "password", "secret"),
                Map.of("condition", "DAMAGED"),
                Map.of("assetTag", "AST-0042"));

        ArgumentCaptor<AuditOutboxEvent> captor = ArgumentCaptor.forClass(AuditOutboxEvent.class);
        verify(repo).save(captor.capture());

        AuditOutboxEvent saved = captor.getValue();
        assertThat(saved.getStatus()).isEqualTo(AuditOutboxStatus.PENDING);
        assertThat(saved.getBusinessReference()).isEqualTo("AST-0042");
        assertThat(saved.getCorrelationId()).isEqualTo("corr-outbox-1");
        assertThat(saved.getAction()).isEqualTo("ASSET_CONDITION_UPDATED");
        assertThat(saved.getPayload().get("actorRole")).isEqualTo("ASSET_OFFICER");
        assertThat(saved.getPayload().get("employeeId")).isEqualTo("EMP-0009");
        assertThat(saved.getPayload().get("reason")).isEqualTo("Inspection damage");
        @SuppressWarnings("unchecked")
        Map<String, Object> prev = (Map<String, Object>) saved.getPayload().get("previousValues");
        assertThat(prev).containsEntry("condition", "GOOD").containsEntry("password", "[REDACTED]");
    }

    @Test
    void relayMarksFailedAfterMaxAttemptsAndExponentialBackoffGrows() {
        AuditOutboxEventRepository repo = mock(AuditOutboxEventRepository.class);
        RestClient.Builder builder = mock(RestClient.Builder.class);
        RestClient restClient = mock(RestClient.class);
        when(builder.build()).thenReturn(restClient);
        when(restClient.post()).thenThrow(new RuntimeException("Reporting service unavailable"));

        AuditOutboxRelay relay = new AuditOutboxRelay(
                repo, builder, "http://reporting-service:8083", "tok-123", 3);

        AuditOutboxEvent event = AuditOutboxEvent.pending(
                com.asseterp.common.audit.AuditEventPayload.builder()
                        .eventId("evt-retry-1")
                        .serviceName("asset-service")
                        .entityType("ASSET")
                        .entityId("1")
                        .businessReference("AST-0001")
                        .action("ASSET_REGISTERED")
                        .performedBySubjectId("officer-1")
                        .eventTimestamp(Instant.now())
                        .result(AuditResult.SUCCESS)
                        .build(),
                Map.of("eventId", "evt-retry-1"));

        Instant t0 = Instant.parse("2026-12-30T10:00:00Z");
        assertThat(relay.deliverSingle(event, t0)).isFalse();
        assertThat(event.getStatus()).isEqualTo(AuditOutboxStatus.PENDING);
        assertThat(event.getAttemptCount()).isEqualTo(1);
        assertThat(event.getNextAttemptAt()).isBetween(t0.plusSeconds(2), t0.plusSeconds(3));

        assertThat(relay.deliverSingle(event, t0)).isFalse();
        assertThat(event.getStatus()).isEqualTo(AuditOutboxStatus.PENDING);
        assertThat(event.getAttemptCount()).isEqualTo(2);

        assertThat(relay.deliverSingle(event, t0)).isFalse();
        assertThat(event.getStatus()).isEqualTo(AuditOutboxStatus.FAILED);
        assertThat(event.getAttemptCount()).isEqualTo(3);
        assertThat(event.getLastError()).contains("Reporting service unavailable");

        // Manual retry resets cleanly
        event.scheduleImmediateRetry(t0);
        assertThat(event.getStatus()).isEqualTo(AuditOutboxStatus.PENDING);
        assertThat(event.getAttemptCount()).isEqualTo(0);
    }

    @Test
    void backoffScheduleIncreasesAndCapsAtThirtyMinutes() {
        Instant t0 = Instant.parse("2026-12-30T10:00:00Z");
        assertThat(AuditOutboxBackoff.nextAttemptAt(t0, 1)).isEqualTo(t0.plusSeconds(2));
        assertThat(AuditOutboxBackoff.nextAttemptAt(t0, 2)).isEqualTo(t0.plusSeconds(4));
        assertThat(AuditOutboxBackoff.nextAttemptAt(t0, 3)).isEqualTo(t0.plusSeconds(8));
        assertThat(AuditOutboxBackoff.nextAttemptAt(t0, 4)).isEqualTo(t0.plusSeconds(16));
        assertThat(AuditOutboxBackoff.nextAttemptAt(t0, 20)).isEqualTo(t0.plusSeconds(1800));
    }
}

