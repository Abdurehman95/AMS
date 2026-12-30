package com.asseterp.reporting.audit.domain;

import com.asseterp.common.audit.ProcessedEventStatus;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.Objects;

@Entity
@Table(name = "processed_events")
public class ProcessedEvent {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "event_id", nullable = false, unique = true, length = 100)
    private String eventId;

    @Column(name = "event_type", nullable = false, length = 100)
    private String eventType;

    @Column(name = "source_service", nullable = false, length = 60)
    private String sourceService;

    @Column(name = "correlation_id", length = 100)
    private String correlationId;

    @Enumerated(EnumType.STRING)
    @Column(name = "processing_status", nullable = false, length = 20)
    private ProcessedEventStatus processingStatus;

    @Column(name = "last_error")
    private String lastError;

    @Column(name = "processed_at", nullable = false)
    private Instant processedAt;

    protected ProcessedEvent() {
    }

    public static ProcessedEvent completed(
            String eventId, String eventType, String sourceService, String correlationId) {
        ProcessedEvent row = new ProcessedEvent();
        row.eventId = Objects.requireNonNull(eventId, "eventId");
        row.eventType = Objects.requireNonNull(eventType, "eventType");
        row.sourceService = Objects.requireNonNull(sourceService, "sourceService");
        row.correlationId = correlationId;
        row.processingStatus = ProcessedEventStatus.COMPLETED;
        row.processedAt = Instant.now();
        return row;
    }

    public Long getId() { return id; }
    public String getEventId() { return eventId; }
    public String getEventType() { return eventType; }
    public String getSourceService() { return sourceService; }
    public String getCorrelationId() { return correlationId; }
    public ProcessedEventStatus getProcessingStatus() { return processingStatus; }
    public String getLastError() { return lastError; }
    public Instant getProcessedAt() { return processedAt; }
}

