package com.asseterp.asset.location.api;

import com.asseterp.asset.location.api.dto.LocationDtos.AssetLocationHistoryResponse;
import com.asseterp.asset.location.api.dto.LocationDtos.CreateLocationRequest;
import com.asseterp.asset.location.api.dto.LocationDtos.LocationResponse;
import com.asseterp.asset.location.api.dto.LocationDtos.MoveAssetLocationRequest;
import com.asseterp.asset.location.api.dto.LocationDtos.UpdateLocationRequest;
import com.asseterp.asset.location.application.LocationService;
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
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class LocationController {

    private final LocationService service;

    public LocationController(LocationService service) {
        this.service = service;
    }

    @GetMapping("/api/v1/locations")
    @PreAuthorize("@authz.hasPermission(authentication, '" + PermissionCodes.LOCATION_READ + "')")
    public ApiResponse<PageResponse<LocationResponse>> list(
            @RequestParam(required = false) String query,
            @RequestParam(required = false) Boolean active,
            @PageableDefault(size = 20) Pageable pageable) {
        return ApiResponse.ok(service.search(query, active, pageable),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/api/v1/locations/{id}")
    @PreAuthorize("@authz.hasPermission(authentication, '" + PermissionCodes.LOCATION_READ + "')")
    public ApiResponse<LocationResponse> get(@PathVariable Long id) {
        return ApiResponse.ok(service.get(id), CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/api/v1/locations")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("@authz.hasPermission(authentication, '" + PermissionCodes.LOCATION_MANAGE + "')")
    public ApiResponse<LocationResponse> create(@Valid @RequestBody CreateLocationRequest request) {
        return ApiResponse.ok("Location created", service.create(request),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PatchMapping("/api/v1/locations/{id}")
    @PreAuthorize("@authz.hasPermission(authentication, '" + PermissionCodes.LOCATION_MANAGE + "')")
    public ApiResponse<LocationResponse> update(
            @PathVariable Long id,
            @Valid @RequestBody UpdateLocationRequest request) {
        return ApiResponse.ok("Location updated", service.update(id, request),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PatchMapping("/api/v1/locations/{id}/activation")
    @PreAuthorize("@authz.hasPermission(authentication, '" + PermissionCodes.LOCATION_MANAGE + "')")
    public ApiResponse<LocationResponse> activate(@PathVariable Long id) {
        return ApiResponse.ok("Location activated", service.setActive(id, true),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PatchMapping("/api/v1/locations/{id}/deactivation")
    @PreAuthorize("@authz.hasPermission(authentication, '" + PermissionCodes.LOCATION_MANAGE + "')")
    public ApiResponse<LocationResponse> deactivate(@PathVariable Long id) {
        return ApiResponse.ok("Location deactivated", service.setActive(id, false),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @DeleteMapping("/api/v1/locations/{id}")
    @PreAuthorize("@authz.hasPermission(authentication, '" + PermissionCodes.LOCATION_MANAGE + "')")
    public ApiResponse<Void> delete(@PathVariable Long id) {
        service.delete(id);
        return ApiResponse.ok("Location deleted", null, CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/api/v1/assets/{assetId}/location-movements")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("@authz.hasPermission(authentication, '" + PermissionCodes.LOCATION_MOVE + "')")
    public ApiResponse<AssetLocationHistoryResponse> moveAsset(
            @PathVariable Long assetId,
            @Valid @RequestBody MoveAssetLocationRequest request,
            Authentication authentication) {
        return ApiResponse.ok("Asset location movement recorded",
                service.moveAsset(assetId, request, authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/api/v1/assets/{assetId}/location-movements")
    @PreAuthorize("@authz.hasPermission(authentication, '" + PermissionCodes.LOCATION_READ + "')")
    public ApiResponse<PageResponse<AssetLocationHistoryResponse>> listAssetMovements(
            @PathVariable Long assetId,
            @PageableDefault(size = 20) Pageable pageable) {
        return ApiResponse.ok(service.getAssetLocationHistory(assetId, pageable),
                CorrelationIdHolder.getCurrentCorrelationId());
    }
}
