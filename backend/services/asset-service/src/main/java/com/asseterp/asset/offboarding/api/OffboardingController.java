package com.asseterp.asset.offboarding.api;

import com.asseterp.asset.offboarding.api.dto.OffboardingDtos.ApproveOffboardingExceptionRequest;
import com.asseterp.asset.offboarding.api.dto.OffboardingDtos.CloseOffboardingRequest;
import com.asseterp.asset.offboarding.api.dto.OffboardingDtos.InitiateOffboardingRequest;
import com.asseterp.asset.offboarding.api.dto.OffboardingDtos.OffboardingChecklistResponse;
import com.asseterp.asset.offboarding.api.dto.OffboardingDtos.ResolveOffboardingItemRequest;
import com.asseterp.asset.offboarding.application.OffboardingService;
import com.asseterp.asset.offboarding.domain.OffboardingChecklistStatus;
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
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/offboarding-checklists")
public class OffboardingController {

    private final OffboardingService service;

    public OffboardingController(OffboardingService service) {
        this.service = service;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("@authz.hasPermission(authentication, '" + PermissionCodes.OFFBOARDING_MANAGE + "')")
    public ApiResponse<OffboardingChecklistResponse> initiate(
            @Valid @RequestBody InitiateOffboardingRequest request,
            Authentication authentication) {
        return ApiResponse.ok("Offboarding checklist initiated",
                service.initiate(request, authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping
    @PreAuthorize("@authz.hasPermission(authentication, '" + PermissionCodes.OFFBOARDING_READ + "')")
    public ApiResponse<PageResponse<OffboardingChecklistResponse>> list(
            @RequestParam(required = false) String employeeSubjectId,
            @RequestParam(required = false) OffboardingChecklistStatus status,
            Authentication authentication,
            @PageableDefault(size = 20) Pageable pageable) {
        return ApiResponse.ok(service.list(employeeSubjectId, status, authentication, pageable),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/{id}")
    @PreAuthorize("@authz.hasPermission(authentication, '" + PermissionCodes.OFFBOARDING_READ + "')")
    public ApiResponse<OffboardingChecklistResponse> get(
            @PathVariable Long id,
            Authentication authentication) {
        return ApiResponse.ok(service.get(id, authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/{id}/items/{itemId}/resolve")
    @PreAuthorize("@authz.hasPermission(authentication, '" + PermissionCodes.OFFBOARDING_MANAGE + "')")
    public ApiResponse<OffboardingChecklistResponse> resolveItem(
            @PathVariable Long id,
            @PathVariable Long itemId,
            @Valid @RequestBody ResolveOffboardingItemRequest request,
            Authentication authentication) {
        return ApiResponse.ok("Checklist item updated",
                service.resolveItem(id, itemId, request, authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/{id}/items/{itemId}/approve-exception")
    @PreAuthorize("@authz.hasPermission(authentication, '" + PermissionCodes.OFFBOARDING_EXCEPTION_APPROVE + "')")
    public ApiResponse<OffboardingChecklistResponse> approveException(
            @PathVariable Long id,
            @PathVariable Long itemId,
            @Valid @RequestBody ApproveOffboardingExceptionRequest request,
            Authentication authentication) {
        return ApiResponse.ok("Offboarding exception approved",
                service.approveException(id, itemId, request, authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/{id}/close")
    @PreAuthorize("@authz.hasPermission(authentication, '" + PermissionCodes.OFFBOARDING_MANAGE + "')")
    public ApiResponse<OffboardingChecklistResponse> close(
            @PathVariable Long id,
            @RequestBody(required = false) CloseOffboardingRequest request,
            Authentication authentication) {
        return ApiResponse.ok("Offboarding checklist closed",
                service.close(id, request, authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }
}
