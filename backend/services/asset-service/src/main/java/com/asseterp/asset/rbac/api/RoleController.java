package com.asseterp.asset.rbac.api;

import com.asseterp.asset.rbac.api.dto.CreateRoleRequest;
import com.asseterp.asset.rbac.api.dto.EffectiveAccessResponse;
import com.asseterp.asset.rbac.api.dto.RoleDetailResponse;
import com.asseterp.asset.rbac.api.dto.RoleResponse;
import com.asseterp.asset.rbac.api.dto.UpdateRoleRequest;
import com.asseterp.asset.rbac.application.DynamicPermissionEvaluator;
import com.asseterp.asset.rbac.application.RoleService;
import com.asseterp.asset.rbac.domain.ActorCategory;
import com.asseterp.common.api.ApiResponse;
import com.asseterp.common.logging.CorrelationIdHolder;
import com.asseterp.common.pagination.PageResponse;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/roles")
public class RoleController {

    private final RoleService roleService;
    private final DynamicPermissionEvaluator permissionEvaluator;

    public RoleController(RoleService roleService, DynamicPermissionEvaluator permissionEvaluator) {
        this.roleService = roleService;
        this.permissionEvaluator = permissionEvaluator;
    }

    @GetMapping("/my-access")
    @PreAuthorize("isAuthenticated()")
    public ApiResponse<EffectiveAccessResponse> myAccess(Authentication authentication) {
        return ApiResponse.ok(
                "Effective authorization claims resolved",
                permissionEvaluator.resolveAccess(authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping
    @PreAuthorize("@authz.hasPermission(authentication, 'ROLE_READ')")
    public ApiResponse<PageResponse<RoleResponse>> search(
            @RequestParam(required = false) String query,
            @RequestParam(required = false) ActorCategory actorCategory,
            @RequestParam(required = false) String permissionCode,
            @RequestParam(required = false) Boolean active,
            Pageable pageable) {
        return ApiResponse.ok(
                "Roles retrieved",
                roleService.searchRoles(query, actorCategory, permissionCode, active, pageable),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/{id}")
    @PreAuthorize("@authz.hasPermission(authentication, 'ROLE_READ')")
    public ApiResponse<RoleDetailResponse> get(@PathVariable Long id) {
        return ApiResponse.ok(
                "Role details retrieved",
                roleService.getRole(id),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("@authz.hasPermission(authentication, 'ROLE_CREATE')")
    public ApiResponse<RoleResponse> create(@Valid @RequestBody CreateRoleRequest request) {
        return ApiResponse.ok(
                "Role created",
                roleService.createRole(request),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PutMapping("/{id}")
    @PreAuthorize("@authz.hasPermission(authentication, 'ROLE_UPDATE')")
    public ApiResponse<RoleResponse> update(
            @PathVariable Long id,
            @Valid @RequestBody UpdateRoleRequest request) {
        return ApiResponse.ok(
                "Role updated",
                roleService.updateRole(id, request),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("@authz.hasPermission(authentication, 'ROLE_DELETE')")
    public void delete(@PathVariable Long id) {
        roleService.deleteRole(id);
    }
}

