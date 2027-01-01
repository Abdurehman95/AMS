package com.asseterp.reporting.report.application;

import com.asseterp.common.logging.CorrelationIdHolder;
import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.pagination.PageableValidator;
import com.asseterp.common.security.SecuritySubjectUtils;
import com.asseterp.reporting.audit.persistence.AuditLogRepository;
import com.asseterp.reporting.integration.ReportingIntegrationClient;
import com.asseterp.reporting.report.api.dto.ReportDtos.AssetLifecycleReportResponse;
import com.asseterp.reporting.report.api.dto.ReportDtos.ManagementSummaryResponse;
import com.asseterp.reporting.report.api.dto.ReportDtos.ReportRecordResponse;
import com.asseterp.reporting.report.domain.ReportRecord;
import com.asseterp.reporting.report.domain.ReportStatus;
import com.asseterp.reporting.report.persistence.ReportRecordRepository;
import jakarta.annotation.PreDestroy;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CompletionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ReportingService {

    private static final Set<String> REPORT_SORT_FIELDS = Set.of("id", "generatedAt", "reportType");
    private static final Sort REPORT_DEFAULT_SORT = Sort.by(Sort.Direction.DESC, "generatedAt").and(Sort.by(Sort.Direction.DESC, "id"));

    private final ReportingIntegrationClient integrationClient;
    private final ReportRecordRepository reportRecordRepository;
    private final AuditLogRepository auditLogRepository;
    private final ExecutorService summaryExecutor = Executors.newFixedThreadPool(6, runnable -> {
        Thread thread = new Thread(runnable, "reporting-fanout");
        thread.setDaemon(true);
        return thread;
    });

    @PreDestroy
    void shutdownExecutor() {
        summaryExecutor.shutdownNow();
    }

    public ReportingService(
            ReportingIntegrationClient integrationClient,
            ReportRecordRepository reportRecordRepository,
            AuditLogRepository auditLogRepository) {
        this.integrationClient = integrationClient;
        this.reportRecordRepository = reportRecordRepository;
        this.auditLogRepository = auditLogRepository;
    }

    public PageResponse<Map<String, Object>> generateAssetInventoryReport(
            String status, String condition, Long categoryId, Long departmentId,
            LocalDate from, LocalDate to, Pageable pageable, String actor) {
        Pageable validated = PageableValidator.validate(pageable, Set.of("id", "createdAt"), Sort.by(Sort.Direction.DESC, "id"));
        PageResponse<Map<String, Object>> result = integrationClient.fetchAssets(
                status, condition, categoryId, departmentId, from, to, validated);
        recordReport("ASSET_INVENTORY", actor, from, to,
                "status=" + status + ",condition=" + condition, result.totalElements());
        return result;
    }

    public PageResponse<Map<String, Object>> generateAssignmentReport(
            Long departmentId, String status, Pageable pageable, String actor) {
        Pageable validated = PageableValidator.validate(pageable, Set.of("id", "assignedAt"), Sort.by(Sort.Direction.DESC, "id"));
        PageResponse<Map<String, Object>> result = integrationClient.fetchAssignments(departmentId, status, validated);
        recordReport("ASSET_ASSIGNMENTS", actor, null, null,
                "departmentId=" + departmentId + ",status=" + status, result.totalElements());
        return result;
    }

    public PageResponse<Map<String, Object>> generateTransferReport(
            String status, Pageable pageable, String actor) {
        Pageable validated = PageableValidator.validate(pageable, Set.of("id", "requestedAt"), Sort.by(Sort.Direction.DESC, "id"));
        PageResponse<Map<String, Object>> result = integrationClient.fetchTransfers(status, validated);
        recordReport("ASSET_TRANSFERS", actor, null, null, "status=" + status, result.totalElements());
        return result;
    }

    public PageResponse<Map<String, Object>> generateConditionReport(
            String condition, Pageable pageable, String actor) {
        Pageable validated = PageableValidator.validate(pageable, Set.of("id", "createdAt"), Sort.by(Sort.Direction.DESC, "id"));
        PageResponse<Map<String, Object>> result = integrationClient.fetchAssets(
                null, condition, null, null, null, null, validated);
        recordReport("ASSET_CONDITIONS", actor, null, null, "condition=" + condition, result.totalElements());
        return result;
    }

    public PageResponse<Map<String, Object>> generateMaintenanceReport(
            Long assetId, String status, String priority, Pageable pageable, String actor) {
        Pageable validated = PageableValidator.validate(pageable, Set.of("id", "requestDate"), Sort.by(Sort.Direction.DESC, "id"));
        PageResponse<Map<String, Object>> result = integrationClient.fetchMaintenance(assetId, status, priority, validated);
        recordReport("MAINTENANCE_ACTIVITIES", actor, null, null,
                "assetId=" + assetId + ",status=" + status + ",priority=" + priority, result.totalElements());
        return result;
    }

    public List<Map<String, Object>> getMaintenanceHistoryForAsset(Long assetId, String actor) {
        List<Map<String, Object>> result = integrationClient.fetchMaintenanceHistory(assetId);
        recordReport("ASSET_MAINTENANCE_HISTORY", actor, null, null, "assetId=" + assetId, result.size());
        return result;
    }

    public PageResponse<Map<String, Object>> generateDisposalReport(
            LocalDate from, LocalDate to, Pageable pageable, String actor) {
        Pageable validated = PageableValidator.validate(pageable, Set.of("id", "disposalDate"), Sort.by(Sort.Direction.DESC, "id"));
        PageResponse<Map<String, Object>> result = integrationClient.fetchDisposals(from, to, validated);
        recordReport("ASSET_DISPOSALS", actor, from, to, "from=" + from + ",to=" + to, result.totalElements());
        return result;
    }

    public PageResponse<Map<String, Object>> generateSoftwareUtilizationReport(
            String status, String licenseType, Pageable pageable, String actor) {
        Pageable validated = PageableValidator.validate(
                pageable, Set.of("id", "licenseCode", "expirationDate", "purchasedQuantity", "allocatedQuantity"),
                Sort.by(Sort.Direction.ASC, "expirationDate"));
        PageResponse<Map<String, Object>> result = integrationClient.fetchSoftwareLicenses(status, licenseType, validated);
        recordReport("SOFTWARE_UTILIZATION", actor, null, null,
                "status=" + status + ",licenseType=" + licenseType, result.totalElements());
        return result;
    }

    public List<Map<String, Object>> generateSoftwareExpirationsReport(int days, String actor) {
        List<Map<String, Object>> result = integrationClient.fetchSoftwareExpirations(days);
        recordReport("SOFTWARE_EXPIRATIONS", actor, null, null, "days=" + days, result.size());
        return result;
    }

    public Map<String, Object> getSoftwareSummaryReport(String actor) {
        Map<String, Object> summary = integrationClient.fetchSoftwareSummary();
        recordReport("SOFTWARE_SUMMARY", actor, null, null, "summary", 1L);
        return summary;
    }

    public AssetLifecycleReportResponse generateLifecycleReport(Long assetId, String actor) {
        Map<String, Object> summary = integrationClient.fetchAssetSummary(assetId);
        List<Map<String, Object>> lifecycle = integrationClient.fetchAssetLifecycle(assetId);
        List<Map<String, Object>> maintenance = integrationClient.fetchMaintenanceHistory(assetId);
        recordReport("ASSET_LIFECYCLE", actor, null, null,
                "assetId=" + assetId, lifecycle.size() + maintenance.size());
        return new AssetLifecycleReportResponse(assetId, summary, lifecycle, maintenance);
    }

    public ManagementSummaryResponse generateManagementSummary(String actor) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String token = SecuritySubjectUtils.extractTokenValue(auth);
        String correlationId = CorrelationIdHolder.getCurrentCorrelationId();

        CompletableFuture<Long> assetsFuture = CompletableFuture.supplyAsync(
                () -> integrationClient.fetchCountOnly(
                        "/internal/v1/reporting/assets", "Asset Service", token, correlationId).totalElements(),
                summaryExecutor);
        CompletableFuture<Long> assignmentsFuture = CompletableFuture.supplyAsync(
                () -> integrationClient.fetchCountOnly(
                        "/internal/v1/reporting/assignments", "Asset Service", token, correlationId).totalElements(),
                summaryExecutor);
        CompletableFuture<Long> transfersFuture = CompletableFuture.supplyAsync(
                () -> integrationClient.fetchCountOnly(
                        "/internal/v1/reporting/transfers", "Asset Service", token, correlationId).totalElements(),
                summaryExecutor);
        CompletableFuture<Long> maintenanceFuture = CompletableFuture.supplyAsync(
                () -> integrationClient.fetchCountOnly(
                        "/internal/v1/reporting/maintenance", "Maintenance Service", token, correlationId).totalElements(),
                summaryExecutor);
        CompletableFuture<Long> disposalsFuture = CompletableFuture.supplyAsync(
                () -> integrationClient.fetchCountOnly(
                        "/internal/v1/reporting/disposals", "Asset Service", token, correlationId).totalElements(),
                summaryExecutor);
        CompletableFuture<Long> auditFuture = CompletableFuture.supplyAsync(
                auditLogRepository::count,
                summaryExecutor);

        try {
            CompletableFuture.allOf(
                    assetsFuture, assignmentsFuture, transfersFuture,
                    maintenanceFuture, disposalsFuture, auditFuture).join();
        } catch (CompletionException ex) {
            if (ex.getCause() instanceof RuntimeException runtime) {
                throw runtime;
            }
            throw ex;
        }

        recordReport("MANAGEMENT_SUMMARY", actor, null, null, "executive-summary", 1L);
        return new ManagementSummaryResponse(
                assetsFuture.join(),
                assignmentsFuture.join(),
                transfersFuture.join(),
                maintenanceFuture.join(),
                disposalsFuture.join(),
                auditFuture.join(),
                Instant.now());
    }

    @Transactional(readOnly = true)
    public PageResponse<ReportRecordResponse> history(String reportType, String generatedBy, Pageable pageable) {
        Pageable validated = PageableValidator.validate(pageable, REPORT_SORT_FIELDS, REPORT_DEFAULT_SORT);
        return PageResponse.from(reportRecordRepository
                .search(
                        reportType != null && !reportType.isBlank() ? reportType.trim() : null,
                        generatedBy != null && !generatedBy.isBlank() ? generatedBy.trim() : null,
                        validated)
                .map(ReportRecordResponse::from));
    }

    private void recordReport(
            String reportType, String actor, LocalDate from, LocalDate to, String filterSummary, long count) {
        String ref = "RPT-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase(Locale.ROOT);
        reportRecordRepository.save(ReportRecord.record(
                ref, reportType, actor, from, to, ReportStatus.GENERATED, filterSummary, count));
    }
}

