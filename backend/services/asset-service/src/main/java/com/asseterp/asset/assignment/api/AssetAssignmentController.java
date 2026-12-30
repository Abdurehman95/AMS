package com.asseterp.asset.assignment.api;

import com.asseterp.asset.assignment.api.dto.AssetAssignmentResponse;
import com.asseterp.asset.assignment.api.dto.AssignmentPolicyDtos.CustodianAssignmentSummaryResponse;
import com.asseterp.asset.assignment.api.dto.CreateAssignmentRequest;
import com.asseterp.asset.assignment.api.dto.EndAssignmentRequest;
import com.asseterp.asset.assignment.application.AssetAssignmentService;
import com.asseterp.asset.assignment.domain.AssignmentStatus;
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
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class AssetAssignmentController {

    private final AssetAssignmentService assignmentService;

    public AssetAssignmentController(AssetAssignmentService assignmentService) {
        this.assignmentService = assignmentService;
    }

    @PostMapping("/api/v1/assignments")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("@authz.hasPermission(authentication, 'ASSIGNMENT_MANAGE')")
    public ApiResponse<AssetAssignmentResponse> create(
            @Valid @RequestBody CreateAssignmentRequest request,
            Authentication authentication) {
        String actor = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "Assignment created",
                assignmentService.create(request, actor),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/api/v1/assignments")
    @PreAuthorize("@authz.hasPermission(authentication, 'ASSIGNMENT_READ')")
    public ApiResponse<PageResponse<AssetAssignmentResponse>> search(
            @RequestParam(required = false) Long assetId,
            @RequestParam(required = false) Long departmentId,
            @RequestParam(required = false) String custodianSubjectId,
            @RequestParam(required = false) AssignmentStatus status,
            Pageable pageable,
            Authentication authentication) {
        return ApiResponse.ok(
                "Assignments retrieved",
                assignmentService.search(assetId, departmentId, custodianSubjectId, status, pageable, authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/api/v1/assignments/custodian-summary")
    @PreAuthorize("@authz.hasAnyPermission(authentication, 'ASSIGNMENT_READ', 'ASSIGNMENT_MANAGE', 'CUSTODY_CONFIRM')")
    public ApiResponse<CustodianAssignmentSummaryResponse> custodianSummary(
            @RequestParam(required = false) String custodianSubjectId,
            Authentication authentication) {
        return ApiResponse.ok(
                "Custodian assignment summary retrieved",
                assignmentService.getCustodianSummary(custodianSubjectId, authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/api/v1/assignments/my-pending")
    @PreAuthorize("@authz.hasPermission(authentication, 'CUSTODY_CONFIRM')")
    public ApiResponse<List<AssetAssignmentResponse>> myPending(Authentication authentication) {
        return ApiResponse.ok(
                "Pending assignments retrieved",
                assignmentService.listMyPending(authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/api/v1/assignments/my-history")
    @PreAuthorize("@authz.hasAnyPermission(authentication, 'CUSTODY_CONFIRM', 'ASSIGNMENT_READ')")
    public ApiResponse<PageResponse<AssetAssignmentResponse>> myHistory(
            @RequestParam(required = false) AssignmentStatus status,
            Pageable pageable,
            Authentication authentication) {
        return ApiResponse.ok(
                "Custodian assignment history retrieved",
                assignmentService.listMyHistory(status, pageable, authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/api/v1/assignments/{id}/confirmation")
    @PreAuthorize("@authz.hasPermission(authentication, 'CUSTODY_CONFIRM')")
    public ApiResponse<AssetAssignmentResponse> confirm(
            @PathVariable Long id,
            Authentication authentication) {
        return ApiResponse.ok(
                "Assignment confirmed",
                assignmentService.confirm(id, authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/api/v1/assignments/{id}/end")
    @PreAuthorize("@authz.hasPermission(authentication, 'ASSIGNMENT_MANAGE')")
    public ApiResponse<AssetAssignmentResponse> end(
            @PathVariable Long id,
            @Valid @RequestBody EndAssignmentRequest request) {
        return ApiResponse.ok(
                "Assignment ended",
                assignmentService.endAssignment(id, request.reason()),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/api/v1/assets/{assetId}/assignments")
    @PreAuthorize("@authz.hasAnyPermission(authentication, 'ASSIGNMENT_READ', 'ASSET_READ')")
    public ApiResponse<PageResponse<AssetAssignmentResponse>> assetHistory(
            @PathVariable Long assetId,
            Pageable pageable,
            Authentication authentication) {
        return ApiResponse.ok(
                "Asset assignment history retrieved",
                assignmentService.listForAsset(assetId, pageable, authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }
}

