package com.asseterp.asset.disposal.api;

import com.asseterp.asset.disposal.api.dto.CompleteDisposalDto;
import com.asseterp.asset.disposal.api.dto.CreateDisposalRequestDto;
import com.asseterp.asset.disposal.api.dto.DisposalDecisionDto;
import com.asseterp.asset.disposal.api.dto.DisposalRecordResponse;
import com.asseterp.asset.disposal.api.dto.DisposalRequestResponse;
import com.asseterp.asset.disposal.application.AssetDisposalService;
import com.asseterp.asset.disposal.domain.DisposalRequestStatus;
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
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/disposals")
public class AssetDisposalController {

    private final AssetDisposalService disposalService;

    public AssetDisposalController(AssetDisposalService disposalService) {
        this.disposalService = disposalService;
    }

    @PostMapping("/requests")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("@authz.hasPermission(authentication, 'DISPOSAL_MANAGE')")
    public ApiResponse<DisposalRequestResponse> create(
            @Valid @RequestBody CreateDisposalRequestDto request,
            Authentication authentication) {
        String actor = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "Disposal request created",
                disposalService.create(request, actor),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/requests")
    @PreAuthorize("@authz.hasPermission(authentication, 'DISPOSAL_READ')")
    public ApiResponse<PageResponse<DisposalRequestResponse>> list(
            @RequestParam(required = false) Long assetId,
            @RequestParam(required = false) DisposalRequestStatus status,
            Pageable pageable) {
        return ApiResponse.ok(
                "Disposal requests retrieved",
                disposalService.search(assetId, status, pageable),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/requests/{requestId}")
    @PreAuthorize("@authz.hasPermission(authentication, 'DISPOSAL_READ')")
    public ApiResponse<DisposalRequestResponse> get(@PathVariable Long requestId) {
        return ApiResponse.ok(
                "Disposal request retrieved",
                disposalService.getById(requestId),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PatchMapping("/requests/{requestId}/submit")
    @PreAuthorize("@authz.hasPermission(authentication, 'DISPOSAL_MANAGE')")
    public ApiResponse<DisposalRequestResponse> submit(@PathVariable Long requestId) {
        return ApiResponse.ok(
                "Disposal request submitted for approval",
                disposalService.submit(requestId),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/approvals/pending")
    @PreAuthorize("@authz.hasAnyPermission(authentication, 'DISPOSAL_APPROVE','REPORTS_MANAGEMENT_SUMMARY_VIEW')")
    public ApiResponse<PageResponse<DisposalRequestResponse>> pendingApprovals(Pageable pageable) {
        return ApiResponse.ok(
                "Pending disposal approvals retrieved",
                disposalService.listPendingApprovals(pageable),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PatchMapping("/approvals/{requestId}/approve")
    @PreAuthorize("@authz.hasPermission(authentication, 'DISPOSAL_APPROVE')")
    public ApiResponse<DisposalRequestResponse> approve(
            @PathVariable Long requestId,
            @RequestBody(required = false) DisposalDecisionDto body,
            Authentication authentication) {
        String manager = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "Disposal request approved",
                disposalService.approve(requestId, manager, body != null ? body.notes() : null),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PatchMapping("/approvals/{requestId}/reject")
    @PreAuthorize("@authz.hasPermission(authentication, 'DISPOSAL_APPROVE')")
    public ApiResponse<DisposalRequestResponse> reject(
            @PathVariable Long requestId,
            @Valid @RequestBody DisposalDecisionDto body,
            Authentication authentication) {
        String manager = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "Disposal request rejected",
                disposalService.reject(requestId, manager, body.notes()),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/requests/{requestId}/complete")
    @PreAuthorize("@authz.hasPermission(authentication, 'DISPOSAL_MANAGE')")
    public ApiResponse<DisposalRecordResponse> complete(
            @PathVariable Long requestId,
            @Valid @RequestBody CompleteDisposalDto dto,
            Authentication authentication) {
        String officer = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "Asset disposal completed",
                disposalService.complete(requestId, dto, officer),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/assets/{assetId}/history")
    @PreAuthorize("@authz.hasPermission(authentication, 'DISPOSAL_READ')")
    public ApiResponse<List<DisposalRequestResponse>> history(@PathVariable Long assetId) {
        return ApiResponse.ok(
                "Asset disposal history retrieved",
                disposalService.historyForAsset(assetId),
                CorrelationIdHolder.getCurrentCorrelationId());
    }
}

