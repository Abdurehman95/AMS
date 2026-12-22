package com.asseterp.asset.model.api;

import com.asseterp.asset.model.api.dto.CreateHardwareModelRequest;
import com.asseterp.asset.model.api.dto.HardwareModelResponse;
import com.asseterp.asset.model.api.dto.UpdateHardwareModelRequest;
import com.asseterp.asset.model.application.HardwareModelService;
import com.asseterp.common.api.ApiResponse;
import com.asseterp.common.logging.CorrelationIdHolder;
import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.security.PermissionCodes;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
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
@RequestMapping("/api/v1/hardware-models")
public class HardwareModelController {

    private final HardwareModelService service;

    public HardwareModelController(HardwareModelService service) {
        this.service = service;
    }

    @GetMapping
    @PreAuthorize("@authz.hasPermission(authentication, '" + PermissionCodes.HARDWARE_MODEL_READ + "')")
    public ApiResponse<PageResponse<HardwareModelResponse>> list(
            @RequestParam(required = false) String query,
            @RequestParam(required = false) Long categoryId,
            @RequestParam(required = false) Boolean active,
            @PageableDefault(size = 20) Pageable pageable) {
        return ApiResponse.ok(service.search(query, categoryId, active, pageable),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/{id}")
    @PreAuthorize("@authz.hasPermission(authentication, '" + PermissionCodes.HARDWARE_MODEL_READ + "')")
    public ApiResponse<HardwareModelResponse> get(@PathVariable Long id) {
        return ApiResponse.ok(service.get(id), CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("@authz.hasPermission(authentication, '" + PermissionCodes.HARDWARE_MODEL_MANAGE + "')")
    public ApiResponse<HardwareModelResponse> create(@Valid @RequestBody CreateHardwareModelRequest request) {
        return ApiResponse.ok("Hardware model created", service.create(request),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PatchMapping("/{id}")
    @PreAuthorize("@authz.hasPermission(authentication, '" + PermissionCodes.HARDWARE_MODEL_MANAGE + "')")
    public ApiResponse<HardwareModelResponse> update(
            @PathVariable Long id,
            @Valid @RequestBody UpdateHardwareModelRequest request) {
        return ApiResponse.ok("Hardware model updated", service.update(id, request),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PatchMapping("/{id}/activation")
    @PreAuthorize("@authz.hasPermission(authentication, '" + PermissionCodes.HARDWARE_MODEL_MANAGE + "')")
    public ApiResponse<HardwareModelResponse> activate(@PathVariable Long id) {
        return ApiResponse.ok("Hardware model activated", service.setActive(id, true),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PatchMapping("/{id}/deactivation")
    @PreAuthorize("@authz.hasPermission(authentication, '" + PermissionCodes.HARDWARE_MODEL_MANAGE + "')")
    public ApiResponse<HardwareModelResponse> deactivate(@PathVariable Long id) {
        return ApiResponse.ok("Hardware model deactivated", service.setActive(id, false),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("@authz.hasPermission(authentication, '" + PermissionCodes.HARDWARE_MODEL_MANAGE + "')")
    public ApiResponse<Void> delete(@PathVariable Long id) {
        service.delete(id);
        return ApiResponse.ok("Hardware model deleted", null, CorrelationIdHolder.getCurrentCorrelationId());
    }
}
