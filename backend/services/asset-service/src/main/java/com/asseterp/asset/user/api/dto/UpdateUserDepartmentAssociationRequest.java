package com.asseterp.asset.user.api.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Size;
import java.util.List;

public record UpdateUserDepartmentAssociationRequest(
        Long departmentId,
        @Size(max = 100) String username,
        @Size(max = 150) String fullName,
        @Email @Size(max = 150) String email,
        Boolean enabled,
        List<String> roleNames,
        @Size(max = 500) String reason
) {
}

