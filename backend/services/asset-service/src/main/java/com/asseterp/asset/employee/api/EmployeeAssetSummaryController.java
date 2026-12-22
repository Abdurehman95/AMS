package com.asseterp.asset.employee.api;

import com.asseterp.asset.employee.api.dto.EmployeeAssetSummaryDtos.EmployeeAssetSummaryResponse;
import com.asseterp.asset.employee.application.EmployeeAssetSummaryService;
import com.asseterp.common.api.ApiResponse;
import com.asseterp.common.logging.CorrelationIdHolder;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/custodians")
public class EmployeeAssetSummaryController {

    private final EmployeeAssetSummaryService summaryService;

    public EmployeeAssetSummaryController(EmployeeAssetSummaryService summaryService) {
        this.summaryService = summaryService;
    }

    @GetMapping("/me/asset-summary")
    @PreAuthorize("@authz.hasAnyPermission(authentication, 'ASSET_READ', 'CUSTODY_CONFIRM', 'OFFBOARDING_READ')")
    public ApiResponse<EmployeeAssetSummaryResponse> mySummary(Authentication authentication) {
        return ApiResponse.ok(summaryService.getSummary("me", authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/{keycloakUserId}/asset-summary")
    @PreAuthorize("@authz.hasAnyPermission(authentication, 'ASSET_READ', 'ASSIGNMENT_READ', 'CUSTODY_CONFIRM', 'OFFBOARDING_READ')")
    public ApiResponse<EmployeeAssetSummaryResponse> summaryForEmployee(
            @PathVariable String keycloakUserId,
            Authentication authentication) {
        return ApiResponse.ok(summaryService.getSummary(keycloakUserId, authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }
}
