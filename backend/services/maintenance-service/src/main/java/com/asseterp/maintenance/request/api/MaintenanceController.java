package com.asseterp.maintenance.request.api;

import com.asseterp.common.api.ApiResponse;
import com.asseterp.common.logging.CorrelationIdHolder;
import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.security.SecuritySubjectUtils;
import com.asseterp.maintenance.activity.application.MaintenanceActivityService;
import com.asseterp.maintenance.activity.application.MaintenanceActivityService.MaintenanceActivityResponse;
import com.asseterp.maintenance.request.api.dto.CreateMaintenanceRequestDto;
import com.asseterp.maintenance.request.api.dto.MaintenanceWorkflowDtos.RestockSparePartDto;
import com.asseterp.maintenance.request.api.dto.MaintenanceWorkflowDtos.UpdateSparePartThresholdDto;
import org.springframework.beans.factory.annotation.Autowired;
import com.asseterp.maintenance.request.api.dto.MaintenanceRequestResponse;
import com.asseterp.maintenance.request.api.dto.MaintenanceWorkflowDtos.ApprovalDecisionDto;
import com.asseterp.maintenance.request.api.dto.MaintenanceWorkflowDtos.AssignTechnicianDto;
import com.asseterp.maintenance.request.api.dto.MaintenanceWorkflowDtos.AssignmentHistoryResponse;
import com.asseterp.maintenance.request.api.dto.MaintenanceWorkflowDtos.CompleteMaintenanceDto;
import com.asseterp.maintenance.request.api.dto.MaintenanceWorkflowDtos.ConfirmReceiptDto;
import com.asseterp.maintenance.request.api.dto.MaintenanceWorkflowDtos.CreateSparePartDto;
import com.asseterp.maintenance.request.api.dto.MaintenanceWorkflowDtos.DiagnosisResponse;
import com.asseterp.maintenance.request.api.dto.MaintenanceWorkflowDtos.InspectionResponse;
import com.asseterp.maintenance.request.api.dto.MaintenanceWorkflowDtos.MaintenanceApprovalResponse;
import com.asseterp.maintenance.request.api.dto.MaintenanceWorkflowDtos.MaterialUsageResponse;
import com.asseterp.maintenance.request.api.dto.MaintenanceWorkflowDtos.RecordDiagnosisDto;
import com.asseterp.maintenance.request.api.dto.MaintenanceWorkflowDtos.RecordInspectionDto;
import com.asseterp.maintenance.request.api.dto.MaintenanceWorkflowDtos.RecordMaterialUsageDto;
import com.asseterp.maintenance.request.api.dto.MaintenanceWorkflowDtos.RecordWorkDto;
import com.asseterp.maintenance.request.api.dto.MaintenanceWorkflowDtos.ReopenMaintenanceDto;
import com.asseterp.maintenance.request.api.dto.MaintenanceWorkflowDtos.SparePartResponse;
import com.asseterp.maintenance.request.api.dto.MaintenanceWorkflowDtos.SubmitApprovalDto;
import com.asseterp.maintenance.request.api.dto.MaintenanceWorkflowDtos.TechnicianAvailabilityResponse;
import com.asseterp.maintenance.request.api.dto.MaintenanceWorkflowDtos.UpdateMaintenanceStatusDto;
import com.asseterp.maintenance.request.api.dto.MaintenanceWorkflowDtos.WorkRecordResponse;
import com.asseterp.maintenance.request.application.MaintenanceWorkflowService;
import com.asseterp.maintenance.request.domain.MaintenancePriority;
import com.asseterp.maintenance.request.domain.MaintenanceStatus;
import com.asseterp.maintenance.sparepart.application.SparePartService;
import com.asseterp.maintenance.sparepart.domain.SparePartStatus;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/maintenance")
public class MaintenanceController {

    private final MaintenanceWorkflowService workflowService;
    private final SparePartService sparePartService;
    private MaintenanceActivityService activityService;

    public MaintenanceController(
            MaintenanceWorkflowService workflowService,
            SparePartService sparePartService) {
        this.workflowService = workflowService;
        this.sparePartService = sparePartService;
    }

    @Autowired(required = false)
    public void setActivityService(MaintenanceActivityService activityService) {
        this.activityService = activityService;
    }

    @PostMapping("/requests")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("@authz.hasPermission(authentication, 'MAINTENANCE_CREATE')")
    public ApiResponse<MaintenanceRequestResponse> createRequest(
            @Valid @RequestBody CreateMaintenanceRequestDto dto,
            Authentication authentication) {
        return ApiResponse.ok(
                "Maintenance request created",
                workflowService.createRequest(dto, authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/requests")
    @PreAuthorize("@authz.hasPermission(authentication, 'MAINTENANCE_READ')")
    public ApiResponse<PageResponse<MaintenanceRequestResponse>> listRequests(
            @RequestParam(required = false) Long assetId,
            @RequestParam(required = false) MaintenanceStatus status,
            @RequestParam(required = false) MaintenancePriority priority,
            @RequestParam(required = false) String technician,
            @RequestParam(required = false) Long departmentId,
            @RequestParam(required = false) java.time.Instant submittedFrom,
            @RequestParam(required = false) java.time.Instant submittedTo,
            Pageable pageable,
            Authentication authentication) {
        return ApiResponse.ok(
                "Maintenance requests retrieved",
                workflowService.searchRequests(
                        assetId, status, priority, technician, departmentId, submittedFrom, submittedTo, pageable, authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/technicians")
    @PreAuthorize("@authz.hasAnyPermission(authentication, 'MAINTENANCE_ASSIGN','AUDIT_LOGS_VIEW','REPORTS_MANAGEMENT_SUMMARY_VIEW')")
    public ApiResponse<List<TechnicianAvailabilityResponse>> listTechnicians() {
        return ApiResponse.ok(
                "Technicians retrieved",
                workflowService.listTechnicians(),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/requests/{requestId}/assignment-history")
    @PreAuthorize("@authz.hasAnyPermission(authentication, 'MAINTENANCE_READ','AUDIT_LOGS_VIEW')")
    public ApiResponse<List<AssignmentHistoryResponse>> listAssignmentHistory(
            @PathVariable Long requestId,
            Authentication authentication) {
        return ApiResponse.ok(
                "Assignment history retrieved",
                workflowService.listAssignmentHistory(requestId, authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/requests/{requestId}")
    @PreAuthorize("@authz.hasPermission(authentication, 'MAINTENANCE_READ')")
    public ApiResponse<MaintenanceRequestResponse> getRequest(
            @PathVariable Long requestId,
            Authentication authentication) {
        return ApiResponse.ok(
                "Maintenance request retrieved",
                workflowService.getRequest(requestId, authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PatchMapping("/requests/{requestId}/assign")
    @PreAuthorize("@authz.hasPermission(authentication, 'MAINTENANCE_ASSIGN')")
    public ApiResponse<MaintenanceRequestResponse> assignTechnician(
            @PathVariable Long requestId,
            @Valid @RequestBody AssignTechnicianDto dto,
            Authentication authentication) {
        String actor = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "Technician assigned",
                workflowService.assignTechnician(requestId, dto.technicianSubjectId(), dto.reason(), actor),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PatchMapping("/requests/{requestId}/status")
    @PreAuthorize("@authz.hasAnyPermission(authentication, 'MAINTENANCE_WORK','MAINTENANCE_ASSIGN')")
    public ApiResponse<MaintenanceRequestResponse> updateStatus(
            @PathVariable Long requestId,
            @Valid @RequestBody UpdateMaintenanceStatusDto dto,
            Authentication authentication) {
        return ApiResponse.ok(
                "Maintenance status updated",
                workflowService.updateStatus(requestId, dto.targetStatus(), dto.notes(), authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/requests/{requestId}/inspections")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("@authz.hasPermission(authentication, 'MAINTENANCE_WORK')")
    public ApiResponse<InspectionResponse> recordInspection(
            @PathVariable Long requestId,
            @Valid @RequestBody RecordInspectionDto dto,
            Authentication authentication) {
        String actor = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "Inspection recorded",
                workflowService.recordInspection(requestId, dto, actor),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/requests/{requestId}/inspections")
    @PreAuthorize("@authz.hasAnyPermission(authentication, 'MAINTENANCE_WORK','MAINTENANCE_ASSIGN','MAINTENANCE_APPROVE','REPORTS_MANAGEMENT_SUMMARY_VIEW','AUDIT_LOGS_VIEW')")
    public ApiResponse<List<InspectionResponse>> listInspections(@PathVariable Long requestId) {
        return ApiResponse.ok(
                "Inspections retrieved",
                workflowService.listInspections(requestId),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/requests/{requestId}/diagnoses")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("@authz.hasPermission(authentication, 'MAINTENANCE_WORK')")
    public ApiResponse<DiagnosisResponse> recordDiagnosis(
            @PathVariable Long requestId,
            @Valid @RequestBody RecordDiagnosisDto dto,
            Authentication authentication) {
        String actor = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "Diagnosis recorded",
                workflowService.recordDiagnosis(requestId, dto, actor),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/requests/{requestId}/diagnoses")
    @PreAuthorize("@authz.hasAnyPermission(authentication, 'MAINTENANCE_WORK','MAINTENANCE_ASSIGN','MAINTENANCE_APPROVE','REPORTS_MANAGEMENT_SUMMARY_VIEW','AUDIT_LOGS_VIEW')")
    public ApiResponse<List<DiagnosisResponse>> listDiagnoses(@PathVariable Long requestId) {
        return ApiResponse.ok(
                "Diagnoses retrieved",
                workflowService.listDiagnoses(requestId),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/requests/{requestId}/submit-approval")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("@authz.hasPermission(authentication, 'MAINTENANCE_SUBMIT_APPROVAL')")
    public ApiResponse<MaintenanceApprovalResponse> submitForApproval(
            @PathVariable Long requestId,
            @RequestBody(required = false) SubmitApprovalDto dto,
            Authentication authentication) {
        String actor = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "Maintenance request submitted for approval",
                workflowService.submitForApproval(requestId, dto != null ? dto.remarks() : null, actor),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/approvals/pending")
    @PreAuthorize("@authz.hasAnyPermission(authentication, 'MAINTENANCE_APPROVE','REPORTS_MANAGEMENT_SUMMARY_VIEW')")
    public ApiResponse<PageResponse<MaintenanceApprovalResponse>> listPendingApprovals(Pageable pageable) {
        return ApiResponse.ok(
                "Pending maintenance approvals retrieved",
                workflowService.listPendingApprovals(pageable),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/requests/{requestId}/approvals")
    @PreAuthorize("@authz.hasAnyPermission(authentication, 'MAINTENANCE_WORK','MAINTENANCE_ASSIGN','MAINTENANCE_APPROVE','REPORTS_MANAGEMENT_SUMMARY_VIEW','AUDIT_LOGS_VIEW')")
    public ApiResponse<List<MaintenanceApprovalResponse>> listApprovals(@PathVariable Long requestId) {
        return ApiResponse.ok(
                "Maintenance approvals retrieved",
                workflowService.listApprovalsForRequest(requestId),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PatchMapping("/approvals/{approvalId}/approve")
    @PreAuthorize("@authz.hasPermission(authentication, 'MAINTENANCE_APPROVE')")
    public ApiResponse<MaintenanceApprovalResponse> approve(
            @PathVariable Long approvalId,
            @RequestBody(required = false) ApprovalDecisionDto dto,
            Authentication authentication) {
        String manager = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "Maintenance approval granted",
                workflowService.approve(approvalId, dto != null ? dto.remarks() : null, manager),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PatchMapping("/approvals/{approvalId}/reject")
    @PreAuthorize("@authz.hasPermission(authentication, 'MAINTENANCE_APPROVE')")
    public ApiResponse<MaintenanceApprovalResponse> reject(
            @PathVariable Long approvalId,
            @Valid @RequestBody ApprovalDecisionDto dto,
            Authentication authentication) {
        String manager = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "Maintenance approval rejected",
                workflowService.reject(approvalId, dto.remarks(), manager),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/requests/{requestId}/work-records")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("@authz.hasPermission(authentication, 'MAINTENANCE_WORK')")
    public ApiResponse<WorkRecordResponse> recordWork(
            @PathVariable Long requestId,
            @Valid @RequestBody RecordWorkDto dto,
            Authentication authentication) {
        String technician = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "Repair work record added",
                workflowService.recordWork(requestId, dto, technician),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/requests/{requestId}/work-records")
    @PreAuthorize("@authz.hasAnyPermission(authentication, 'MAINTENANCE_WORK','MAINTENANCE_ASSIGN','MAINTENANCE_APPROVE','REPORTS_MANAGEMENT_SUMMARY_VIEW','AUDIT_LOGS_VIEW')")
    public ApiResponse<List<WorkRecordResponse>> listWorkRecords(@PathVariable Long requestId) {
        return ApiResponse.ok(
                "Work records retrieved",
                workflowService.listWorkRecords(requestId),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/requests/{requestId}/complete")
    @PreAuthorize("@authz.hasPermission(authentication, 'MAINTENANCE_WORK')")
    public ApiResponse<MaintenanceRequestResponse> complete(
            @PathVariable Long requestId,
            @Valid @RequestBody CompleteMaintenanceDto dto,
            Authentication authentication) {
        String technician = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "Repair completed; equipment ready for collection",
                workflowService.complete(requestId, dto, technician),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/requests/{requestId}/confirm-receipt")
    @PreAuthorize("@authz.hasAnyPermission(authentication, 'CUSTODY_CONFIRM','ASSET_RETURN_CONFIRM')")
    public ApiResponse<MaintenanceRequestResponse> confirmReceipt(
            @PathVariable Long requestId,
            @RequestBody(required = false) ConfirmReceiptDto dto,
            Authentication authentication) {
        return ApiResponse.ok(
                "Repaired equipment receipt confirmed",
                workflowService.confirmReceipt(requestId, dto != null ? dto.remarks() : null, authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/requests/{requestId}/reopen")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("@authz.hasPermission(authentication, 'MAINTENANCE_CREATE')")
    public ApiResponse<MaintenanceRequestResponse> reopen(
            @PathVariable Long requestId,
            @Valid @RequestBody ReopenMaintenanceDto dto,
            Authentication authentication) {
        return ApiResponse.ok(
                "Follow-up maintenance request created",
                workflowService.reopenRequest(requestId, dto, authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/assets/{assetId}/history")
    @PreAuthorize("@authz.hasPermission(authentication, 'MAINTENANCE_READ')")
    public ApiResponse<List<MaintenanceRequestResponse>> assetHistory(
            @PathVariable Long assetId,
            Authentication authentication) {
        return ApiResponse.ok(
                "Asset maintenance history retrieved",
                workflowService.historyForAsset(assetId, authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/spare-parts")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("@authz.hasPermission(authentication, 'SPARE_PARTS_CREATE')")
    public ApiResponse<SparePartResponse> createSparePart(@Valid @RequestBody CreateSparePartDto dto) {
        return ApiResponse.ok(
                "Spare part registered",
                sparePartService.createSparePart(dto),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/spare-parts")
    @PreAuthorize("@authz.hasPermission(authentication, 'SPARE_PARTS_READ')")
    public ApiResponse<PageResponse<SparePartResponse>> searchSpareParts(
            @RequestParam(required = false) SparePartStatus status,
            @RequestParam(required = false) String query,
            @RequestParam(required = false) Boolean lowStockOnly,
            Pageable pageable) {
        return ApiResponse.ok(
                "Spare parts retrieved",
                sparePartService.searchSpareParts(status, query, lowStockOnly, pageable),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PatchMapping("/spare-parts/{partId}/threshold")
    @PreAuthorize("@authz.hasAnyPermission(authentication, 'SPARE_PARTS_CREATE','INVENTORY_THRESHOLD_MANAGE')")
    public ApiResponse<SparePartResponse> updateSparePartThreshold(
            @PathVariable Long partId,
            @Valid @RequestBody UpdateSparePartThresholdDto dto) {
        return ApiResponse.ok(
                "Spare part minimum threshold updated",
                sparePartService.updateThreshold(partId, dto.minimumQuantity()),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/spare-parts/{partId}/restock")
    @PreAuthorize("@authz.hasAnyPermission(authentication, 'SPARE_PARTS_CREATE','INVENTORY_MANAGE')")
    public ApiResponse<SparePartResponse> restockSparePart(
            @PathVariable Long partId,
            @Valid @RequestBody RestockSparePartDto dto) {
        return ApiResponse.ok(
                "Spare part stock replenished",
                sparePartService.restock(partId, dto.quantity()),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/activity")
    @PreAuthorize("@authz.hasPermission(authentication, 'ACTIVITY_READ')")
    public ApiResponse<PageResponse<MaintenanceActivityResponse>> listActivity(
            Authentication authentication,
            @RequestParam(required = false) String eventType,
            @RequestParam(required = false) Long assetId,
            Pageable pageable) {
        return ApiResponse.ok(
                "Maintenance activity retrieved",
                activityService.search(authentication, eventType, assetId, pageable),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/spare-parts/{partId}")
    @PreAuthorize("@authz.hasPermission(authentication, 'SPARE_PARTS_READ')")
    public ApiResponse<SparePartResponse> getSparePart(@PathVariable Long partId) {
        return ApiResponse.ok(
                "Spare part retrieved",
                sparePartService.getSparePart(partId),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/requests/{requestId}/materials")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("@authz.hasPermission(authentication, 'MAINTENANCE_WORK')")
    public ApiResponse<MaterialUsageResponse> recordMaterialUsage(
            @PathVariable Long requestId,
            @Valid @RequestBody RecordMaterialUsageDto dto,
            Authentication authentication) {
        String technician = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "Material consumption recorded",
                sparePartService.recordUsage(requestId, dto, technician),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/requests/{requestId}/materials")
    @PreAuthorize("@authz.hasAnyPermission(authentication, 'MAINTENANCE_WORK','MAINTENANCE_ASSIGN','MAINTENANCE_APPROVE','REPORTS_MANAGEMENT_SUMMARY_VIEW','AUDIT_LOGS_VIEW')")
    public ApiResponse<List<MaterialUsageResponse>> listMaterials(@PathVariable Long requestId) {
        return ApiResponse.ok(
                "Material usage retrieved",
                sparePartService.listForRequest(requestId),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/assets/{assetId}/materials-history")
    @PreAuthorize("@authz.hasAnyPermission(authentication, 'MAINTENANCE_WORK','MAINTENANCE_ASSIGN','MAINTENANCE_APPROVE','REPORTS_MANAGEMENT_SUMMARY_VIEW','AUDIT_LOGS_VIEW')")
    public ApiResponse<List<MaterialUsageResponse>> materialHistory(@PathVariable Long assetId) {
        return ApiResponse.ok(
                "Asset material usage history retrieved",
                sparePartService.historyForAsset(assetId),
                CorrelationIdHolder.getCurrentCorrelationId());
    }
}

