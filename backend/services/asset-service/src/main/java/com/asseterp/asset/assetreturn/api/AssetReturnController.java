package com.asseterp.asset.assetreturn.api;

import com.asseterp.asset.assetreturn.api.dto.AssetReturnResponse;
import com.asseterp.asset.assetreturn.api.dto.ConfirmAssetReturnRequest;
import com.asseterp.asset.assetreturn.api.dto.CreateAssetReturnRequest;
import com.asseterp.asset.assetreturn.application.AssetReturnService;
import com.asseterp.asset.assetreturn.domain.AssetReturnStatus;
import com.asseterp.common.api.ApiResponse;
import com.asseterp.common.logging.CorrelationIdHolder;
import com.asseterp.common.pagination.PageResponse;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/asset-returns")
public class AssetReturnController {

    private final AssetReturnService assetReturnService;

    public AssetReturnController(AssetReturnService assetReturnService) {
        this.assetReturnService = assetReturnService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("@authz.hasPermission(authentication, 'ASSET_RETURN_REQUEST')")
    public ApiResponse<AssetReturnResponse> requestReturn(
            @Valid @RequestBody CreateAssetReturnRequest request,
            Authentication authentication) {
        return ApiResponse.ok(
                "Asset return requested",
                assetReturnService.requestReturn(request, authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping
    @PreAuthorize("@authz.hasAnyPermission(authentication, 'ASSIGNMENT_READ', 'ASSET_RETURN_REQUEST', 'ASSET_RETURN_CONFIRM')")
    public ApiResponse<PageResponse<AssetReturnResponse>> list(
            @RequestParam(required = false) AssetReturnStatus status,
            @RequestParam(required = false) Long departmentId,
            @RequestParam(required = false) Long assetId,
            Pageable pageable,
            Authentication authentication) {
        return ApiResponse.ok(
                "Asset returns retrieved",
                assetReturnService.search(status, departmentId, assetId, pageable, authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/{id}/confirm")
    @PreAuthorize("@authz.hasPermission(authentication, 'ASSET_RETURN_CONFIRM')")
    public ApiResponse<AssetReturnResponse> confirmReturn(
            @PathVariable Long id,
            @Valid @RequestBody(required = false) ConfirmAssetReturnRequest request,
            Authentication authentication) {
        return ApiResponse.ok(
                "Asset return confirmed",
                assetReturnService.confirmReturn(id, request, authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/{id}/cancel")
    @PreAuthorize("@authz.hasAnyPermission(authentication, 'ASSET_RETURN_REQUEST', 'ASSET_RETURN_CONFIRM')")
    public ApiResponse<AssetReturnResponse> cancelReturn(
            @PathVariable Long id,
            Authentication authentication) {
        return ApiResponse.ok(
                "Asset return cancelled",
                assetReturnService.cancelReturn(id, authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }
}

