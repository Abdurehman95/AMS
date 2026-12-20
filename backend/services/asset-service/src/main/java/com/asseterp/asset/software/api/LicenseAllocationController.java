package com.asseterp.asset.software.api;

import com.asseterp.asset.software.api.dto.CreateLicenseAllocationRequest;
import com.asseterp.asset.software.api.dto.DeallocateLicenseRequest;
import com.asseterp.asset.software.api.dto.LicenseAllocationResponse;
import com.asseterp.asset.software.application.LicenseAllocationService;
import com.asseterp.asset.software.domain.LicenseAllocationStatus;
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
@RequestMapping("/api/v1/license-allocations")
public class LicenseAllocationController {

    private final LicenseAllocationService allocationService;

    public LicenseAllocationController(LicenseAllocationService allocationService) {
        this.allocationService = allocationService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("@authz.hasPermission(authentication, 'SOFTWARE_ALLOCATE')")
    public ApiResponse<LicenseAllocationResponse> allocate(
            @Valid @RequestBody CreateLicenseAllocationRequest request,
            Authentication authentication) {
        String actor = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "License seat allocated",
                allocationService.allocate(request, actor),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping
    @PreAuthorize("@authz.hasPermission(authentication, 'SOFTWARE_READ')")
    public ApiResponse<PageResponse<LicenseAllocationResponse>> list(
            @RequestParam(required = false) Long softwareLicenseId,
            @RequestParam(required = false) Long employeeId,
            @RequestParam(required = false) Long assetId,
            @RequestParam(required = false) Long departmentId,
            @RequestParam(required = false) LicenseAllocationStatus status,
            Pageable pageable,
            Authentication authentication) {
        return ApiResponse.ok(
                "License allocations retrieved",
                allocationService.search(
                        softwareLicenseId, employeeId, assetId, departmentId, status, pageable, authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/{id}/deallocate")
    @PreAuthorize("@authz.hasPermission(authentication, 'SOFTWARE_ALLOCATE')")
    public ApiResponse<LicenseAllocationResponse> deallocate(
            @PathVariable Long id,
            @Valid @RequestBody DeallocateLicenseRequest request,
            Authentication authentication) {
        String actor = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "License seat deallocated",
                allocationService.deallocate(id, request, actor),
                CorrelationIdHolder.getCurrentCorrelationId());
    }
}

