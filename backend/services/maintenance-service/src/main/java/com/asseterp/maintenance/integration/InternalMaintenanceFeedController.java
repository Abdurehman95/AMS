package com.asseterp.maintenance.integration;

import com.asseterp.common.pagination.PageResponse;
import com.asseterp.maintenance.request.api.dto.MaintenanceRequestResponse;
import com.asseterp.maintenance.request.application.MaintenanceWorkflowService;
import com.asseterp.maintenance.request.domain.MaintenancePriority;
import com.asseterp.maintenance.request.domain.MaintenanceStatus;
import java.util.List;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Read-only internal feed endpoints used by Reporting Service over REST.
 */
@RestController
@RequestMapping("/internal/v1/reporting")
public class InternalMaintenanceFeedController {

    private final MaintenanceWorkflowService workflowService;

    public InternalMaintenanceFeedController(MaintenanceWorkflowService workflowService) {
        this.workflowService = workflowService;
    }

    @GetMapping("/maintenance")
    @PreAuthorize("hasAnyRole('ASSET_OFFICER','WORKSHOP_TECHNICIAN','AUTHORIZED_MANAGER','AUDITOR','SYSTEM_ADMIN','INTERNAL_SERVICE')")
    public PageResponse<MaintenanceRequestResponse> maintenanceRequests(
            @RequestParam(required = false) Long assetId,
            @RequestParam(required = false) MaintenanceStatus status,
            @RequestParam(required = false) MaintenancePriority priority,
            Pageable pageable) {
        return workflowService.searchRequests(assetId, status, priority, null, pageable);
    }

    @GetMapping("/maintenance/history/{assetId}")
    @PreAuthorize("hasAnyRole('ASSET_OFFICER','WORKSHOP_TECHNICIAN','AUTHORIZED_MANAGER','AUDITOR','SYSTEM_ADMIN','INTERNAL_SERVICE')")
    public List<MaintenanceRequestResponse> assetHistory(@PathVariable Long assetId) {
        return workflowService.historyForAsset(assetId);
    }
}

