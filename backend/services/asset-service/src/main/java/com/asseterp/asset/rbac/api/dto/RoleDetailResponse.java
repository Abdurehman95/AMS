package com.asseterp.asset.rbac.api.dto;

import com.asseterp.asset.rbac.domain.ActorCategory;
import com.asseterp.asset.rbac.domain.Role;
import java.time.Instant;
import java.util.List;

public record RoleDetailResponse(
        Long id,
        String name,
        String displayName,
        ActorCategory actorCategory,
        String description,
        boolean systemRole,
        boolean active,
        List<PermissionResponse> permissions,
        long usersAssignedCount,
        List<AssignedUserSummary> assignedUsers,
        Instant createdAt,
        Instant updatedAt
) {
    public static RoleDetailResponse from(Role role, List<AssignedUserSummary> assignedUsers) {
        return new RoleDetailResponse(
                role.getId(),
                role.getName(),
                role.getDisplayName(),
                role.getActorCategory(),
                role.getDescription(),
                role.isSystemRole(),
                role.isActive(),
                role.getPermissions().stream().map(PermissionResponse::from).toList(),
                assignedUsers.size(),
                assignedUsers,
                role.getCreatedAt(),
                role.getUpdatedAt());
    }
}

