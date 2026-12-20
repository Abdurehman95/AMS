package com.asseterp.asset.software.api;

import com.asseterp.asset.software.api.dto.CreateSoftwareLicenseRequest;
import com.asseterp.asset.software.api.dto.SoftwareLicenseResponse;
import com.asseterp.asset.software.api.dto.SoftwareSummaryResponse;
import com.asseterp.asset.software.api.dto.UpdateSoftwareLicenseRequest;
import com.asseterp.asset.software.application.SoftwareLicenseService;
import com.asseterp.asset.software.domain.SoftwareLicenseStatus;
import com.asseterp.asset.software.domain.SoftwareLicenseType;
import com.asseterp.common.api.ApiResponse;
import com.asseterp.common.logging.CorrelationIdHolder;
import com.asseterp.common.pagination.PageResponse;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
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
@RequestMapping("/api/v1/software-licenses")
public class SoftwareLicenseController {

    private final SoftwareLicenseService licenseService;

    public SoftwareLicenseController(SoftwareLicenseService licenseService) {
        this.licenseService = licenseService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("@authz.hasPermission(authentication, 'SOFTWARE_LICENSE_MANAGE')")
    public ApiResponse<SoftwareLicenseResponse> create(@Valid @RequestBody CreateSoftwareLicenseRequest request) {
        return ApiResponse.ok(
                "Software license registered",
                licenseService.create(request),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping
    @PreAuthorize("@authz.hasPermission(authentication, 'SOFTWARE_READ')")
    public ApiResponse<PageResponse<SoftwareLicenseResponse>> list(
            @RequestParam(required = false) Long softwareProductId,
            @RequestParam(required = false) SoftwareLicenseType licenseType,
            @RequestParam(required = false) SoftwareLicenseStatus status,
            @RequestParam(required = false) String query,
            Pageable pageable) {
        return ApiResponse.ok(
                "Software licenses retrieved",
                licenseService.search(softwareProductId, licenseType, status, query, pageable),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/expiring")
    @PreAuthorize("@authz.hasPermission(authentication, 'SOFTWARE_READ')")
    public ApiResponse<List<SoftwareLicenseResponse>> expiring(
            @RequestParam(defaultValue = "30") int days) {
        return ApiResponse.ok(
                "Expiring software licenses retrieved",
                licenseService.findExpiring(days),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/summary")
    @PreAuthorize("@authz.hasPermission(authentication, 'SOFTWARE_READ')")
    public ApiResponse<SoftwareSummaryResponse> summary() {
        return ApiResponse.ok(
                "Software licensing summary retrieved",
                licenseService.getSummary(),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/{id}")
    @PreAuthorize("@authz.hasPermission(authentication, 'SOFTWARE_READ')")
    public ApiResponse<SoftwareLicenseResponse> get(@PathVariable Long id) {
        return ApiResponse.ok(
                "Software license retrieved",
                licenseService.getById(id),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PatchMapping("/{id}")
    @PreAuthorize("@authz.hasPermission(authentication, 'SOFTWARE_LICENSE_MANAGE')")
    public ApiResponse<SoftwareLicenseResponse> update(
            @PathVariable Long id,
            @Valid @RequestBody UpdateSoftwareLicenseRequest request) {
        return ApiResponse.ok(
                "Software license updated",
                licenseService.update(id, request),
                CorrelationIdHolder.getCurrentCorrelationId());
    }
}

