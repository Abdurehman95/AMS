package com.asseterp.asset.employee.api;

import com.asseterp.asset.assignment.api.dto.AssetAssignmentResponse;
import com.asseterp.asset.assignment.domain.AssignmentStatus;
import com.asseterp.asset.employee.api.dto.AssociateCustodianDepartmentRequest;
import com.asseterp.asset.employee.api.dto.CustodianSummaryResponse;
import com.asseterp.asset.employee.api.dto.EmployeeDepartmentHistoryResponse;
import com.asseterp.asset.employee.application.CustodianService;
import com.asseterp.common.api.ApiResponse;
import com.asseterp.common.logging.CorrelationIdHolder;
import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.security.SecuritySubjectUtils;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/custodians")
public class CustodianController {

    private final CustodianService custodianService;

    public CustodianController(CustodianService custodianService) {
        this.custodianService = custodianService;
    }

    @GetMapping
    @PreAuthorize("@authz.hasAnyPermission(authentication, 'ASSET_READ', 'ASSIGNMENT_READ', 'TRANSFER_READ', 'EMPLOYEE_MANAGE')")
    public ApiResponse<PageResponse<CustodianSummaryResponse>> list(
            @RequestParam(required = false) Long departmentId,
            @RequestParam(required = false) Boolean active,
            @RequestParam(required = false) String query,
            Pageable pageable) {
        return ApiResponse.ok(
                "Custodians retrieved",
                custodianService.listCustodians(departmentId, active, query, pageable),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/{keycloakUserId}")
    @PreAuthorize("isAuthenticated()")
    public ApiResponse<CustodianSummaryResponse> get(
            @PathVariable String keycloakUserId,
            Authentication authentication) {
        return ApiResponse.ok(
                "Custodian retrieved",
                custodianService.getCustodian(keycloakUserId, authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PutMapping("/{keycloakUserId}/department")
    @PreAuthorize("@authz.hasPermission(authentication, 'EMPLOYEE_MANAGE')")
    public ApiResponse<CustodianSummaryResponse> associateDepartment(
            @PathVariable String keycloakUserId,
            @Valid @RequestBody AssociateCustodianDepartmentRequest request,
            Authentication authentication) {
        String actor = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "Custodian department association updated",
                custodianService.associateDepartment(keycloakUserId, request, actor),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/{keycloakUserId}/department-history")
    @PreAuthorize("isAuthenticated()")
    public ApiResponse<List<EmployeeDepartmentHistoryResponse>> departmentHistory(
            @PathVariable String keycloakUserId,
            Authentication authentication) {
        return ApiResponse.ok(
                "Custodian department history retrieved",
                custodianService.getDepartmentHistory(keycloakUserId, authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/{keycloakUserId}/assets")
    @PreAuthorize("@authz.hasAnyPermission(authentication, 'ASSET_READ', 'ASSIGNMENT_READ', 'CUSTODY_CONFIRM')")
    public ApiResponse<PageResponse<AssetAssignmentResponse>> assignedAssets(
            @PathVariable String keycloakUserId,
            @RequestParam(required = false) AssignmentStatus status,
            Pageable pageable,
            Authentication authentication) {
        return ApiResponse.ok(
                "Custodian assigned assets retrieved",
                custodianService.listCustodianAssets(keycloakUserId, status, pageable, authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @DeleteMapping("/{keycloakUserId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("@authz.hasPermission(authentication, 'EMPLOYEE_DEACTIVATE')")
    public void deleteCustodian(@PathVariable String keycloakUserId) {
        custodianService.deleteCustodian(keycloakUserId);
    }
}

