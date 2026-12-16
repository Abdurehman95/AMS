package com.asseterp.asset.rbac.api.dto;

import com.asseterp.asset.rbac.domain.Permission;
import com.asseterp.asset.rbac.domain.PermissionActionType;
import com.asseterp.asset.rbac.domain.PermissionModule;

public record PermissionResponse(
        Long id,
        String code,
        String name,
        String description,
        PermissionModule module,
        PermissionActionType actionType,
        boolean critical,
        boolean readOnlySafe
) {
    public static PermissionResponse from(Permission permission) {
        return new PermissionResponse(
                permission.getId(),
                permission.getCode(),
                permission.getName(),
                permission.getDescription(),
                permission.getModule(),
                permission.getActionType(),
                permission.isCritical(),
                permission.isReadOnlySafe());
    }
}

