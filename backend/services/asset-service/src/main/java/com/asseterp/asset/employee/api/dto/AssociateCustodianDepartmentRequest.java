package com.asseterp.asset.employee.api.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record AssociateCustodianDepartmentRequest(
        @NotNull Long departmentId,
        @Size(max = 30) String employeeCode,
        @Size(max = 150) String fullName,
        @Email @Size(max = 150) String email,
        @Size(max = 40) String phone,
        @Size(max = 100) String jobTitle,
        @Size(max = 500) String reason
) {
}

