package com.asseterp.asset.kit.api;

import com.asseterp.asset.kit.api.dto.OnboardingKitDtos.CreateOnboardingKitRequest;
import com.asseterp.asset.kit.api.dto.OnboardingKitDtos.IssueOnboardingKitRequest;
import com.asseterp.asset.kit.api.dto.OnboardingKitDtos.KitAvailabilityResponse;
import com.asseterp.asset.kit.api.dto.OnboardingKitDtos.OnboardingKitIssueResponse;
import com.asseterp.asset.kit.api.dto.OnboardingKitDtos.OnboardingKitResponse;
import com.asseterp.asset.kit.api.dto.OnboardingKitDtos.UpdateOnboardingKitRequest;
import com.asseterp.asset.kit.application.OnboardingKitService;
import com.asseterp.common.api.ApiResponse;
import com.asseterp.common.logging.CorrelationIdHolder;
import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.security.PermissionCodes;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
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
@RequestMapping("/api/v1/onboarding-kits")
public class OnboardingKitController {

    private final OnboardingKitService service;

    public OnboardingKitController(OnboardingKitService service) {
        this.service = service;
    }

    @GetMapping
    @PreAuthorize("@authz.hasPermission(authentication, '" + PermissionCodes.KIT_READ + "')")
    public ApiResponse<PageResponse<OnboardingKitResponse>> list(@PageableDefault(size = 20) Pageable pageable) {
        return ApiResponse.ok(service.listKits(pageable), CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/{id}")
    @PreAuthorize("@authz.hasPermission(authentication, '" + PermissionCodes.KIT_READ + "')")
    public ApiResponse<OnboardingKitResponse> get(@PathVariable Long id) {
        return ApiResponse.ok(service.getKit(id), CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("@authz.hasPermission(authentication, '" + PermissionCodes.KIT_MANAGE + "')")
    public ApiResponse<OnboardingKitResponse> create(@Valid @RequestBody CreateOnboardingKitRequest request) {
        return ApiResponse.ok("Onboarding kit created", service.createKit(request),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PatchMapping("/{id}")
    @PreAuthorize("@authz.hasPermission(authentication, '" + PermissionCodes.KIT_MANAGE + "')")
    public ApiResponse<OnboardingKitResponse> update(
            @PathVariable Long id,
            @Valid @RequestBody UpdateOnboardingKitRequest request) {
        return ApiResponse.ok("Onboarding kit updated", service.updateKit(id, request),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/{id}/availability")
    @PreAuthorize("@authz.hasPermission(authentication, '" + PermissionCodes.KIT_READ + "')")
    public ApiResponse<KitAvailabilityResponse> checkAvailability(@PathVariable Long id) {
        return ApiResponse.ok(service.checkAvailability(id), CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/{id}/issue")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("@authz.hasPermission(authentication, '" + PermissionCodes.KIT_ISSUE + "')")
    public ApiResponse<OnboardingKitIssueResponse> issue(
            @PathVariable Long id,
            @Valid @RequestBody IssueOnboardingKitRequest request,
            Authentication authentication) {
        return ApiResponse.ok("Onboarding kit issued", service.issueKit(id, request, authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/issues")
    @PreAuthorize("@authz.hasPermission(authentication, '" + PermissionCodes.KIT_READ + "')")
    public ApiResponse<PageResponse<OnboardingKitIssueResponse>> listIssues(
            @RequestParam(required = false) String employeeSubjectId,
            Authentication authentication,
            @PageableDefault(size = 20) Pageable pageable) {
        return ApiResponse.ok(service.listIssues(employeeSubjectId, authentication, pageable),
                CorrelationIdHolder.getCurrentCorrelationId());
    }
}
