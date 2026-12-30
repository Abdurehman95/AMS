package com.asseterp.asset.software.api;

import com.asseterp.asset.software.api.dto.LicenseAllocationResponse;
import com.asseterp.asset.software.api.dto.LicenseReservationDtos.ConvertLicenseReservationRequest;
import com.asseterp.asset.software.api.dto.LicenseReservationDtos.CreateLicenseReservationRequest;
import com.asseterp.asset.software.api.dto.LicenseReservationDtos.LicenseReservationResponse;
import com.asseterp.asset.software.api.dto.LicenseReservationDtos.ReleaseLicenseReservationRequest;
import com.asseterp.asset.software.api.dto.LicenseReservationDtos.ReservationExpirationRunResponse;
import com.asseterp.asset.software.application.LicenseReservationService;
import com.asseterp.asset.software.domain.LicenseReservationStatus;
import com.asseterp.common.api.ApiResponse;
import com.asseterp.common.logging.CorrelationIdHolder;
import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.security.SecuritySubjectUtils;
import jakarta.validation.Valid;
import java.time.Instant;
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
@RequestMapping("/api/v1/license-reservations")
public class LicenseReservationController {

    private final LicenseReservationService reservationService;

    public LicenseReservationController(LicenseReservationService reservationService) {
        this.reservationService = reservationService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("@authz.hasPermission(authentication, 'SOFTWARE_ALLOCATE')")
    public ApiResponse<LicenseReservationResponse> reserve(
            @Valid @RequestBody CreateLicenseReservationRequest request,
            Authentication authentication) {
        String actor = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "License seat reserved",
                reservationService.reserve(request, actor),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping
    @PreAuthorize("@authz.hasPermission(authentication, 'SOFTWARE_READ')")
    public ApiResponse<PageResponse<LicenseReservationResponse>> list(
            @RequestParam(required = false) Long softwareLicenseId,
            @RequestParam(required = false) Long softwareProductId,
            @RequestParam(required = false) Long softwareRequestId,
            @RequestParam(required = false) LicenseReservationStatus status,
            Pageable pageable) {
        return ApiResponse.ok(
                "License reservations retrieved",
                reservationService.search(softwareLicenseId, softwareProductId, softwareRequestId, status, pageable),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/{id}")
    @PreAuthorize("@authz.hasPermission(authentication, 'SOFTWARE_READ')")
    public ApiResponse<LicenseReservationResponse> get(@PathVariable Long id) {
        return ApiResponse.ok(
                "License reservation retrieved",
                reservationService.getById(id),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/by-request/{requestId}")
    @PreAuthorize("@authz.hasPermission(authentication, 'SOFTWARE_READ')")
    public ApiResponse<LicenseReservationResponse> getByRequest(@PathVariable Long requestId) {
        return ApiResponse.ok(
                "License reservation retrieved",
                reservationService.getLatestForRequest(requestId),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/{id}/convert")
    @PreAuthorize("@authz.hasPermission(authentication, 'SOFTWARE_ALLOCATE')")
    public ApiResponse<LicenseAllocationResponse> convert(
            @PathVariable Long id,
            @Valid @RequestBody(required = false) ConvertLicenseReservationRequest request,
            Authentication authentication) {
        String actor = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "License reservation converted to active allocation",
                reservationService.convertToAllocation(id, request, actor),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/{id}/release")
    @PreAuthorize("@authz.hasPermission(authentication, 'SOFTWARE_ALLOCATE')")
    public ApiResponse<LicenseReservationResponse> release(
            @PathVariable Long id,
            @Valid @RequestBody ReleaseLicenseReservationRequest request,
            Authentication authentication) {
        String actor = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "License reservation released",
                reservationService.release(id, request.reason(), actor),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/expire-stale")
    @PreAuthorize("@authz.hasPermission(authentication, 'SOFTWARE_LICENSE_MANAGE')")
    public ApiResponse<ReservationExpirationRunResponse> expireStale() {
        return ApiResponse.ok(
                "Stale reservations processed",
                new ReservationExpirationRunResponse(
                        reservationService.expireStaleReservations(), Instant.now()),
                CorrelationIdHolder.getCurrentCorrelationId());
    }
}

