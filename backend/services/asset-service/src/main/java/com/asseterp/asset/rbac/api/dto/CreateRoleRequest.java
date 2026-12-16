package com.asseterp.asset.rbac.api.dto;

import com.asseterp.asset.rbac.domain.ActorCategory;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;

public record CreateRoleRequest(
        @NotBlank(message = "Role name is required.")
        @Size(min = 2, max = 80, message = "Role name must be between 2 and 80 characters.")
        @Pattern(
                regexp = "^[A-Za-z][A-Za-z0-9_\\- ]*$",
                message = "Role name must start with a letter and contain only letters, digits, underscores, hyphens, or spaces.")
        String name,

        @Size(max = 120, message = "Display name must not exceed 120 characters.")
        String displayName,

        @NotNull(message = "Actor category is required.")
        ActorCategory actorCategory,

        @Size(max = 500, message = "Description must not exceed 500 characters.")
        String description,

        Boolean active,

        @NotNull(message = "Permission grants list is required.")
        List<String> permissionCodes
) {
}

