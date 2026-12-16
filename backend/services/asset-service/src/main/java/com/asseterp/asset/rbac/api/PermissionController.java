package com.asseterp.asset.rbac.api;

import com.asseterp.asset.rbac.api.dto.PermissionResponse;
import com.asseterp.asset.rbac.application.RoleService;
import com.asseterp.asset.rbac.domain.PermissionActionType;
import com.asseterp.asset.rbac.domain.PermissionModule;
import com.asseterp.common.api.ApiResponse;
import com.asseterp.common.logging.CorrelationIdHolder;
import java.util.List;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/permissions")
public class PermissionController {

    private final RoleService roleService;

    public PermissionController(RoleService roleService) {
        this.roleService = roleService;
    }

    @GetMapping
    @PreAuthorize("@authz.hasPermission(authentication, 'PERMISSION_READ')")
    public ApiResponse<List<PermissionResponse>> list(
            @RequestParam(required = false) PermissionModule module,
            @RequestParam(required = false) PermissionActionType actionType) {
        return ApiResponse.ok(
                "Permissions retrieved",
                roleService.listPermissions(module, actionType),
                CorrelationIdHolder.getCurrentCorrelationId());
    }
}

