package com.asseterp.asset.rbac.api.dto;

import com.asseterp.asset.rbac.domain.ActorCategory;
import com.asseterp.asset.rbac.domain.Role;
import java.time.Instant;
import java.util.List;

public record RoleResponse(
        Long id,
        String name,
        String displayName,
        ActorCategory actorCategory,
        String description,
        boolean systemRole,
        boolean active,
        List<String> permissions,
        List<PermissionResponse> permissionDetails,
        long usersAssignedCount,
        Instant createdAt,
        Instant updatedAt
) {
    public static RoleResponse from(Role role, long usersAssignedCount) {
        List<PermissionResponse> details = role.getPermissions().stream()
                .map(PermissionResponse::from)
                .toList();
        List<String> codes = details.stream()
                .map(PermissionResponse::code)
                .toList();
        return new RoleResponse(
                role.getId(),
                role.getName(),
                role.getDisplayName(),
                role.getActorCategory(),
                role.getDescription(),
                role.isSystemRole(),
                role.isActive(),
                codes,
                details,
                usersAssignedCount,
                role.getCreatedAt(),
                role.getUpdatedAt());
    }
}

