package com.asseterp.asset.rbac.api.dto;

import com.asseterp.asset.rbac.domain.ActorCategory;
import com.asseterp.asset.rbac.domain.UserRoleAssignment;
import java.time.Instant;

public record UserRoleAssignmentResponse(
        Long id,
        String keycloakUserId,
        String username,
        Long roleId,
        String roleName,
        String roleDisplayName,
        ActorCategory actorCategory,
        String assignedBy,
        Instant assignedAt
) {
    public static UserRoleAssignmentResponse from(UserRoleAssignment assignment) {
        return new UserRoleAssignmentResponse(
                assignment.getId(),
                assignment.getKeycloakUserId(),
                assignment.getUsername(),
                assignment.getRole().getId(),
                assignment.getRole().getName(),
                assignment.getRole().getDisplayName(),
                assignment.getRole().getActorCategory(),
                assignment.getAssignedBy(),
                assignment.getAssignedAt());
    }
}

