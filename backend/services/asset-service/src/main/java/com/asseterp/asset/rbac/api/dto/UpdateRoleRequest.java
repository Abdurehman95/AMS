package com.asseterp.asset.rbac.api.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;

public record UpdateRoleRequest(
        @Size(max = 120, message = "Display name must not exceed 120 characters.")
        String displayName,

        @Size(max = 500, message = "Description must not exceed 500 characters.")
        String description,

        Boolean active,

        @NotNull(message = "Permission grants list is required.")
        List<String> permissionCodes
) {
}

