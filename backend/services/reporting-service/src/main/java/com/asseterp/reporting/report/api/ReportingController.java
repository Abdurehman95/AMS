package com.asseterp.reporting.report.api;

import com.asseterp.common.api.ApiResponse;
import com.asseterp.common.logging.CorrelationIdHolder;
import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.security.SecuritySubjectUtils;
import com.asseterp.reporting.report.api.dto.ReportDtos.AssetLifecycleReportResponse;
import com.asseterp.reporting.report.api.dto.ReportDtos.ManagementSummaryResponse;
import com.asseterp.reporting.report.api.dto.ReportDtos.ReportRecordResponse;
import com.asseterp.reporting.report.application.ReportingService;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import org.springframework.data.domain.Pageable;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/reports")
public class ReportingController {

    private final ReportingService reportingService;

    public ReportingController(ReportingService reportingService) {
        this.reportingService = reportingService;
    }

    @GetMapping("/assets/inventory")
    @PreAuthorize("@authz.hasPermission(authentication, 'REPORTS_INVENTORY_VIEW')")
    public ApiResponse<PageResponse<Map<String, Object>>> assetInventory(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String condition,
            @RequestParam(required = false) Long categoryId,
            @RequestParam(required = false) Long departmentId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            Pageable pageable,
            Authentication authentication) {
        String actor = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "Asset inventory report generated",
                reportingService.generateAssetInventoryReport(
                        status, condition, categoryId, departmentId, from, to, pageable, actor),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/assets/assignments")
    @PreAuthorize("@authz.hasAnyPermission(authentication, 'REPORTS_MANAGEMENT_SUMMARY_VIEW','AUDIT_LOGS_VIEW')")
    public ApiResponse<PageResponse<Map<String, Object>>> assetAssignments(
            @RequestParam(required = false) Long departmentId,
            @RequestParam(required = false) String status,
            Pageable pageable,
            Authentication authentication) {
        String actor = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "Asset assignment report generated",
                reportingService.generateAssignmentReport(departmentId, status, pageable, actor),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/assets/transfers")
    @PreAuthorize("@authz.hasAnyPermission(authentication, 'REPORTS_MANAGEMENT_SUMMARY_VIEW','AUDIT_LOGS_VIEW')")
    public ApiResponse<PageResponse<Map<String, Object>>> assetTransfers(
            @RequestParam(required = false) String status,
            Pageable pageable,
            Authentication authentication) {
        String actor = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "Asset transfer report generated",
                reportingService.generateTransferReport(status, pageable, actor),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/assets/conditions")
    @PreAuthorize("@authz.hasAnyPermission(authentication, 'REPORTS_MANAGEMENT_SUMMARY_VIEW','AUDIT_LOGS_VIEW','MAINTENANCE_WORK')")
    public ApiResponse<PageResponse<Map<String, Object>>> assetConditions(
            @RequestParam(required = false) String condition,
            Pageable pageable,
            Authentication authentication) {
        String actor = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "Asset condition report generated",
                reportingService.generateConditionReport(condition, pageable, actor),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/maintenance")
    @PreAuthorize("@authz.hasAnyPermission(authentication, 'REPORTS_MANAGEMENT_SUMMARY_VIEW','AUDIT_LOGS_VIEW','MAINTENANCE_WORK')")
    public ApiResponse<PageResponse<Map<String, Object>>> maintenanceReport(
            @RequestParam(required = false) Long assetId,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String priority,
            Pageable pageable,
            Authentication authentication) {
        String actor = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "Maintenance report generated",
                reportingService.generateMaintenanceReport(assetId, status, priority, pageable, actor),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/maintenance/history/{assetId}")
    @PreAuthorize("@authz.hasAnyPermission(authentication, 'REPORTS_MANAGEMENT_SUMMARY_VIEW','AUDIT_LOGS_VIEW','MAINTENANCE_WORK')")
    public ApiResponse<List<Map<String, Object>>> maintenanceHistory(
            @PathVariable Long assetId,
            Authentication authentication) {
        String actor = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "Asset maintenance history report generated",
                reportingService.getMaintenanceHistoryForAsset(assetId, actor),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/disposals")
    @PreAuthorize("@authz.hasAnyPermission(authentication, 'REPORTS_MANAGEMENT_SUMMARY_VIEW','AUDIT_LOGS_VIEW')")
    public ApiResponse<PageResponse<Map<String, Object>>> disposalReport(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            Pageable pageable,
            Authentication authentication) {
        String actor = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "Disposal report generated",
                reportingService.generateDisposalReport(from, to, pageable, actor),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/software/utilization")
    @PreAuthorize("@authz.hasAnyPermission(authentication, 'REPORTS_INVENTORY_VIEW','REPORTS_MANAGEMENT_SUMMARY_VIEW','AUDIT_LOGS_VIEW','SOFTWARE_READ')")
    public ApiResponse<PageResponse<Map<String, Object>>> softwareUtilization(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String licenseType,
            Pageable pageable,
            Authentication authentication) {
        String actor = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "Software license utilization report generated",
                reportingService.generateSoftwareUtilizationReport(status, licenseType, pageable, actor),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/software/expirations")
    @PreAuthorize("@authz.hasAnyPermission(authentication, 'REPORTS_INVENTORY_VIEW','REPORTS_MANAGEMENT_SUMMARY_VIEW','AUDIT_LOGS_VIEW','SOFTWARE_READ')")
    public ApiResponse<List<Map<String, Object>>> softwareExpirations(
            @RequestParam(defaultValue = "60") int days,
            Authentication authentication) {
        String actor = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "Software license expiration report generated",
                reportingService.generateSoftwareExpirationsReport(days, actor),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/software/summary")
    @PreAuthorize("@authz.hasAnyPermission(authentication, 'REPORTS_INVENTORY_VIEW','REPORTS_MANAGEMENT_SUMMARY_VIEW','AUDIT_LOGS_VIEW','SOFTWARE_READ')")
    public ApiResponse<Map<String, Object>> softwareSummary(Authentication authentication) {
        String actor = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "Software license summary report generated",
                reportingService.getSoftwareSummaryReport(actor),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/assets/lifecycle/{assetId}")
    @PreAuthorize("@authz.hasAnyPermission(authentication, 'REPORTS_MANAGEMENT_SUMMARY_VIEW','AUDIT_LOGS_VIEW')")
    public ApiResponse<AssetLifecycleReportResponse> lifecycleReport(
            @PathVariable Long assetId,
            Authentication authentication) {
        String actor = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "Asset lifecycle report generated",
                reportingService.generateLifecycleReport(assetId, actor),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/management/summary")
    @PreAuthorize("@authz.hasPermission(authentication, 'REPORTS_MANAGEMENT_SUMMARY_VIEW')")
    public ApiResponse<ManagementSummaryResponse> managementSummary(Authentication authentication) {
        String actor = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "Management summary generated",
                reportingService.generateManagementSummary(actor),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/history")
    @PreAuthorize("@authz.hasAnyPermission(authentication, 'REPORTS_MANAGEMENT_SUMMARY_VIEW','AUDIT_LOGS_VIEW')")
    public ApiResponse<PageResponse<ReportRecordResponse>> history(
            @RequestParam(required = false) String reportType,
            @RequestParam(required = false) String generatedBy,
            Pageable pageable) {
        return ApiResponse.ok(
                "Report generation history retrieved",
                reportingService.history(reportType, generatedBy, pageable),
                CorrelationIdHolder.getCurrentCorrelationId());
    }
}

