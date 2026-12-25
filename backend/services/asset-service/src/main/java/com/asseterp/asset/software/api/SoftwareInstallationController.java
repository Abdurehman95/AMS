package com.asseterp.asset.software.api;

import com.asseterp.asset.software.api.dto.CreateSoftwareInstallationRequest;
import com.asseterp.asset.software.api.dto.ReconcileSoftwareInstallationRequest;
import com.asseterp.asset.software.api.dto.RemoveSoftwareInstallationRequest;
import com.asseterp.asset.software.api.dto.SoftwareInstallationResponse;
import com.asseterp.asset.software.application.SoftwareInstallationService;
import com.asseterp.asset.software.domain.InstallationComplianceStatus;
import com.asseterp.asset.software.domain.InstallationStatus;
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
@RequestMapping("/api/v1/software-installations")
public class SoftwareInstallationController {

    private final SoftwareInstallationService installationService;

    public SoftwareInstallationController(SoftwareInstallationService installationService) {
        this.installationService = installationService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("@authz.hasPermission(authentication, 'SOFTWARE_INSTALL_MANAGE')")
    public ApiResponse<SoftwareInstallationResponse> install(
            @Valid @RequestBody CreateSoftwareInstallationRequest request,
            Authentication authentication) {
        String actor = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "Software installation recorded",
                installationService.recordInstallation(request, actor),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping
    @PreAuthorize("@authz.hasPermission(authentication, 'SOFTWARE_READ')")
    public ApiResponse<PageResponse<SoftwareInstallationResponse>> list(
            @RequestParam(required = false) Long assetId,
            @RequestParam(required = false) Long softwareProductId,
            @RequestParam(required = false) InstallationStatus status,
            @RequestParam(required = false) InstallationComplianceStatus complianceStatus,
            Pageable pageable,
            Authentication authentication) {
        return ApiResponse.ok(
                "Software installations retrieved",
                installationService.search(
                        assetId, softwareProductId, status, complianceStatus, pageable, authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/{id}/remove")
    @PreAuthorize("@authz.hasPermission(authentication, 'SOFTWARE_INSTALL_MANAGE')")
    public ApiResponse<SoftwareInstallationResponse> remove(
            @PathVariable Long id,
            @Valid @RequestBody(required = false) RemoveSoftwareInstallationRequest request,
            Authentication authentication) {
        String actor = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "Software installation removed",
                installationService.removeInstallation(id, request, actor),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/{id}/reconcile")
    @PreAuthorize("@authz.hasPermission(authentication, 'SOFTWARE_LICENSE_MANAGE')")
    public ApiResponse<SoftwareInstallationResponse> reconcile(
            @PathVariable Long id,
            @Valid @RequestBody(required = false) ReconcileSoftwareInstallationRequest request,
            Authentication authentication) {
        String actor = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "Software installation compliance reconciled",
                installationService.reconcileInstallation(id, request, actor),
                CorrelationIdHolder.getCurrentCorrelationId());
    }
}

