package com.asseterp.reporting.report.api.dto;

import com.asseterp.reporting.report.domain.ReportRecord;
import com.asseterp.reporting.report.domain.ReportStatus;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

public final class ReportDtos {

    private ReportDtos() {
    }

    public record ReportRecordResponse(
            Long id,
            String reportReference,
            String reportType,
            String generatedBySubjectId,
            Instant generatedAt,
            LocalDate periodStart,
            LocalDate periodEnd,
            ReportStatus status,
            String filterSummary,
            long recordCount
    ) {
        public static ReportRecordResponse from(ReportRecord r) {
            return new ReportRecordResponse(
                    r.getId(),
                    r.getReportReference(),
                    r.getReportType(),
                    r.getGeneratedBySubjectId(),
                    r.getGeneratedAt(),
                    r.getPeriodStart(),
                    r.getPeriodEnd(),
                    r.getStatus(),
                    r.getFilterSummary(),
                    r.getRecordCount());
        }
    }

    public record AssetLifecycleReportResponse(
            Long assetId,
            Map<String, Object> assetSummary,
            List<Map<String, Object>> lifecycleEvents,
            List<Map<String, Object>> maintenanceHistory
    ) {
    }

    public record ManagementSummaryResponse(
            long totalAssets,
            long totalAssignments,
            long totalTransfers,
            long totalMaintenanceRequests,
            long totalDisposals,
            long totalAuditEvents,
            Instant generatedAt
    ) {
    }
}

