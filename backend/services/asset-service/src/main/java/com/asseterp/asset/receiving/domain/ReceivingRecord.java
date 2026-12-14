package com.asseterp.asset.receiving.domain;

import com.asseterp.common.persistence.AuditableEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.LocalDate;
import java.util.Locale;
import java.util.Objects;

@Entity
@Table(name = "receiving_records")
public class ReceivingRecord extends AuditableEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "receiving_reference", nullable = false, unique = true, length = 50)
    private String receivingReference;

    @Enumerated(EnumType.STRING)
    @Column(name = "receiving_type", nullable = false, length = 20)
    private ReceivingType receivingType;

    @Column(name = "source_reference", length = 100)
    private String sourceReference;

    @Column(name = "received_date", nullable = false)
    private LocalDate receivedDate;

    @Column(name = "source_name", length = 180)
    private String sourceName;

    @Column(name = "description")
    private String description;

    @Column(name = "received_by", nullable = false, length = 100)
    private String receivedBy;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 30)
    private ReceivingRecordStatus status = ReceivingRecordStatus.OPEN;

    @Version
    @Column(name = "version", nullable = false)
    private long version;

    protected ReceivingRecord() {
    }

    public static ReceivingRecord create(
            String receivingReference,
            ReceivingType receivingType,
            String sourceReference,
            LocalDate receivedDate,
            String sourceName,
            String description,
            String receivedBy) {
        ReceivingRecord record = new ReceivingRecord();
        record.receivingReference = normalizeReference(receivingReference);
        record.receivingType = Objects.requireNonNull(receivingType, "receivingType");
        record.sourceReference = sourceReference != null ? sourceReference.trim() : null;
        record.receivedDate = Objects.requireNonNull(receivedDate, "receivedDate");
        record.sourceName = sourceName != null ? sourceName.trim() : null;
        record.description = description != null ? description.trim() : null;
        record.receivedBy = Objects.requireNonNull(receivedBy, "receivedBy");
        record.status = ReceivingRecordStatus.OPEN;
        return record;
    }

    public void markCompleted() {
        this.status = ReceivingRecordStatus.COMPLETED;
    }

    public static String normalizeReference(String ref) {
        return Objects.requireNonNull(ref, "receivingReference").trim().toUpperCase(Locale.ROOT);
    }

    public Long getId() {
        return id;
    }

    public String getReceivingReference() {
        return receivingReference;
    }

    public ReceivingType getReceivingType() {
        return receivingType;
    }

    public String getSourceReference() {
        return sourceReference;
    }

    public LocalDate getReceivedDate() {
        return receivedDate;
    }

    public String getSourceName() {
        return sourceName;
    }

    public String getDescription() {
        return description;
    }

    public String getReceivedBy() {
        return receivedBy;
    }

    public ReceivingRecordStatus getStatus() {
        return status;
    }

    public long getVersion() {
        return version;
    }
}

