package com.asseterp.reporting.report.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Objects;

@Entity
@Table(name = "report_records")
public class ReportRecord {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "report_reference", nullable = false, unique = true, length = 50)
    private String reportReference;

    @Column(name = "report_type", nullable = false, length = 50)
    private String reportType;

    @Column(name = "generated_by_subject_id", nullable = false, length = 100)
    private String generatedBySubjectId;

    @Column(name = "generated_at", nullable = false)
    private Instant generatedAt;

    @Column(name = "period_start")
    private LocalDate periodStart;

    @Column(name = "period_end")
    private LocalDate periodEnd;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 30)
    private ReportStatus status;

    @Column(name = "filter_summary")
    private String filterSummary;

    @Column(name = "record_count", nullable = false)
    private long recordCount;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected ReportRecord() {
    }

    public static ReportRecord record(
            String reportReference,
            String reportType,
            String generatedBySubjectId,
            LocalDate periodStart,
            LocalDate periodEnd,
            ReportStatus status,
            String filterSummary,
            long recordCount) {
        ReportRecord rec = new ReportRecord();
        rec.reportReference = Objects.requireNonNull(reportReference, "reportReference");
        rec.reportType = Objects.requireNonNull(reportType, "reportType");
        rec.generatedBySubjectId = Objects.requireNonNull(generatedBySubjectId, "generatedBySubjectId");
        Instant now = Instant.now();
        rec.generatedAt = now;
        rec.createdAt = now;
        rec.periodStart = periodStart;
        rec.periodEnd = periodEnd;
        rec.status = Objects.requireNonNull(status, "status");
        rec.filterSummary = filterSummary;
        rec.recordCount = recordCount;
        return rec;
    }

    public Long getId() {
        return id;
    }

    public String getReportReference() {
        return reportReference;
    }

    public String getReportType() {
        return reportType;
    }

    public String getGeneratedBySubjectId() {
        return generatedBySubjectId;
    }

    public Instant getGeneratedAt() {
        return generatedAt;
    }

    public LocalDate getPeriodStart() {
        return periodStart;
    }

    public LocalDate getPeriodEnd() {
        return periodEnd;
    }

    public ReportStatus getStatus() {
        return status;
    }

    public String getFilterSummary() {
        return filterSummary;
    }

    public long getRecordCount() {
        return recordCount;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}

