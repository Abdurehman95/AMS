package com.asseterp.asset.software.api;

import com.asseterp.asset.software.api.dto.CompleteLicenseRenewalRequest;
import com.asseterp.asset.software.api.dto.CreateLicenseRenewalRequest;
import com.asseterp.asset.software.api.dto.DecideLicenseRenewalRequest;
import com.asseterp.asset.software.api.dto.SoftwareLicenseRenewalResponse;
import com.asseterp.asset.software.application.SoftwareLicenseRenewalService;
import com.asseterp.asset.software.domain.RenewalRequestStatus;
import com.asseterp.common.api.ApiResponse;
import com.asseterp.common.logging.CorrelationIdHolder;
import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.security.SecuritySubjectUtils;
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
@RequestMapping("/api/v1/license-renewals")
public class SoftwareLicenseRenewalController {

    private final SoftwareLicenseRenewalService renewalService;

    public SoftwareLicenseRenewalController(SoftwareLicenseRenewalService renewalService) {
        this.renewalService = renewalService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("@authz.hasPermission(authentication, 'SOFTWARE_RENEWAL_MANAGE')")
    public ApiResponse<SoftwareLicenseRenewalResponse> submit(
            @Valid @RequestBody CreateLicenseRenewalRequest request,
            Authentication authentication) {
        String actor = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "License renewal request submitted",
                renewalService.submit(request, actor),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping
    @PreAuthorize("@authz.hasPermission(authentication, 'SOFTWARE_READ')")
    public ApiResponse<PageResponse<SoftwareLicenseRenewalResponse>> list(
            @RequestParam(required = false) Long softwareLicenseId,
            @RequestParam(required = false) RenewalRequestStatus status,
            Pageable pageable) {
        return ApiResponse.ok(
                "License renewal requests retrieved",
                renewalService.search(softwareLicenseId, status, pageable),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/{id}/approve")
    @PreAuthorize("@authz.hasPermission(authentication, 'SOFTWARE_RENEWAL_APPROVE')")
    public ApiResponse<SoftwareLicenseRenewalResponse> approve(
            @PathVariable Long id,
            @Valid @RequestBody(required = false) DecideLicenseRenewalRequest request,
            Authentication authentication) {
        String actor = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "License renewal approved",
                renewalService.decide(id, true, request, actor),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/{id}/reject")
    @PreAuthorize("@authz.hasPermission(authentication, 'SOFTWARE_RENEWAL_APPROVE')")
    public ApiResponse<SoftwareLicenseRenewalResponse> reject(
            @PathVariable Long id,
            @Valid @RequestBody DecideLicenseRenewalRequest request,
            Authentication authentication) {
        String actor = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "License renewal rejected",
                renewalService.decide(id, false, request, actor),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/{id}/complete")
    @PreAuthorize("@authz.hasPermission(authentication, 'SOFTWARE_LICENSE_MANAGE')")
    public ApiResponse<SoftwareLicenseRenewalResponse> complete(
            @PathVariable Long id,
            @Valid @RequestBody(required = false) CompleteLicenseRenewalRequest request,
            Authentication authentication) {
        String actor = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "License renewal completed",
                renewalService.complete(id, request, actor),
                CorrelationIdHolder.getCurrentCorrelationId());
    }
}

