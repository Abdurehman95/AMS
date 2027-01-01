package com.asseterp.asset.assetreturn.api;

import com.asseterp.asset.assetreturn.api.dto.AssetCheckInDtos.CheckInAttachmentResponse;
import com.asseterp.asset.assetreturn.api.dto.AssetCheckInDtos.CheckInDetailResponse;
import com.asseterp.asset.assetreturn.api.dto.AssetCheckInDtos.ConfirmCheckInRequest;
import com.asseterp.asset.assetreturn.api.dto.AssetCheckInDtos.SaveAcknowledgmentRequest;
import com.asseterp.asset.assetreturn.api.dto.AssetCheckInDtos.SaveInspectionRequest;
import com.asseterp.asset.assetreturn.api.dto.AssetCheckInDtos.SaveReceiptRequest;
import com.asseterp.asset.assetreturn.api.dto.AssetCheckInDtos.SubmitReadinessRequest;
import com.asseterp.asset.assetreturn.api.dto.AssetCheckInDtos.VerifyAssetCheckInResponse;
import com.asseterp.asset.assetreturn.application.AssetCheckInService;
import com.asseterp.asset.assetreturn.domain.AssetReturnStatus;
import com.asseterp.common.api.ApiResponse;
import com.asseterp.common.logging.CorrelationIdHolder;
import com.asseterp.common.pagination.PageResponse;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1/assets/check-in")
public class AssetCheckInController {

    private final AssetCheckInService checkInService;

    public AssetCheckInController(AssetCheckInService checkInService) {
        this.checkInService = checkInService;
    }

    @GetMapping("/verify/{assetTag}")
    @PreAuthorize("@authz.hasPermission(authentication, 'ASSET_RETURN_CONFIRM')")
    public ApiResponse<VerifyAssetCheckInResponse> verify(
            @PathVariable String assetTag,
            Authentication authentication) {
        return ApiResponse.ok(
                "Asset verified for check-in",
                checkInService.verifyByAssetTag(assetTag, authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/receipt")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("@authz.hasPermission(authentication, 'ASSET_RETURN_CONFIRM')")
    public ApiResponse<CheckInDetailResponse> saveReceipt(
            @Valid @RequestBody SaveReceiptRequest request,
            Authentication authentication) {
        return ApiResponse.ok(
                "Physical receipt confirmed",
                checkInService.saveReceipt(request, authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/inspection")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("@authz.hasPermission(authentication, 'ASSET_RETURN_CONFIRM')")
    public ApiResponse<CheckInDetailResponse> saveInspection(
            @Valid @RequestBody SaveInspectionRequest request,
            Authentication authentication) {
        return ApiResponse.ok(
                "Asset inspection saved",
                checkInService.saveInspection(request, authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping(value = "/{id}/attachments", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("@authz.hasPermission(authentication, 'ASSET_RETURN_CONFIRM')")
    public ApiResponse<CheckInAttachmentResponse> uploadAttachment(
            @PathVariable Long id,
            @RequestPart("file") MultipartFile file,
            Authentication authentication) {
        return ApiResponse.ok(
                "Inspection photo attached",
                checkInService.uploadAttachment(id, file, authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/{id}/acknowledgment")
    @PreAuthorize("isAuthenticated()")
    public ApiResponse<CheckInDetailResponse> saveAcknowledgment(
            @PathVariable Long id,
            @Valid @RequestBody SaveAcknowledgmentRequest request,
            Authentication authentication) {
        return ApiResponse.ok(
                "Acknowledgment recorded",
                checkInService.saveAcknowledgment(id, request, authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/{id}/confirm")
    @PreAuthorize("@authz.hasPermission(authentication, 'ASSET_RETURN_CONFIRM')")
    public ApiResponse<CheckInDetailResponse> confirm(
            @PathVariable Long id,
            @Valid @RequestBody(required = false) ConfirmCheckInRequest request,
            Authentication authentication) {
        return ApiResponse.ok(
                "Asset check-in confirmed",
                checkInService.confirmCheckIn(id, request, authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/{id}/readiness")
    @PreAuthorize("@authz.hasPermission(authentication, 'ASSET_RETURN_CONFIRM')")
    public ApiResponse<CheckInDetailResponse> submitReadiness(
            @PathVariable Long id,
            @Valid @RequestBody SubmitReadinessRequest request,
            Authentication authentication) {
        return ApiResponse.ok(
                "Readiness assessment saved",
                checkInService.submitReadiness(id, request, authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/{id}/maintenance-referral")
    @PreAuthorize("@authz.hasPermission(authentication, 'ASSET_RETURN_CONFIRM')")
    public ApiResponse<CheckInDetailResponse> retryMaintenanceReferral(
            @PathVariable Long id,
            Authentication authentication) {
        return ApiResponse.ok(
                "Asset referred to Workshop Management",
                checkInService.retryMaintenanceReferral(id, authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/{id}/cancel")
    @PreAuthorize("@authz.hasPermission(authentication, 'ASSET_RETURN_CONFIRM')")
    public ApiResponse<CheckInDetailResponse> cancel(
            @PathVariable Long id,
            Authentication authentication) {
        return ApiResponse.ok(
                "Check-in draft cancelled",
                checkInService.cancelDraft(id, authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/{id}")
    @PreAuthorize("@authz.hasAnyPermission(authentication, 'ASSET_RETURN_CONFIRM', 'ASSIGNMENT_READ', 'ASSET_RETURN_REQUEST')")
    public ApiResponse<CheckInDetailResponse> get(
            @PathVariable Long id,
            Authentication authentication) {
        return ApiResponse.ok(
                "Asset check-in retrieved",
                checkInService.getDetail(id, authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping
    @PreAuthorize("@authz.hasAnyPermission(authentication, 'ASSET_RETURN_CONFIRM', 'ASSIGNMENT_READ', 'ASSET_RETURN_REQUEST')")
    public ApiResponse<PageResponse<CheckInDetailResponse>> list(
            @RequestParam(required = false) AssetReturnStatus status,
            @RequestParam(required = false) Long departmentId,
            @RequestParam(required = false) Long assetId,
            Pageable pageable,
            Authentication authentication) {
        return ApiResponse.ok(
                "Asset check-ins retrieved",
                checkInService.list(status, departmentId, assetId, pageable, authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }
}

