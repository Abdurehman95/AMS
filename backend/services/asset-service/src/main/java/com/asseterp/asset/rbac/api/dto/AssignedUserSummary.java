package com.asseterp.asset.rbac.api.dto;

import com.asseterp.asset.rbac.domain.UserRoleAssignment;
import java.time.Instant;

public record AssignedUserSummary(
        String keycloakUserId,
        String username,
        String assignedBy,
        Instant assignedAt
) {
    public static AssignedUserSummary from(UserRoleAssignment assignment) {
        return new AssignedUserSummary(
                assignment.getKeycloakUserId(),
                assignment.getUsername(),
                assignment.getAssignedBy(),
                assignment.getAssignedAt());
    }
}

