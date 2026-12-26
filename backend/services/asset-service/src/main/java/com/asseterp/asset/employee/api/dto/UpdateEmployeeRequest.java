package com.asseterp.asset.employee.api.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

@JsonIgnoreProperties(ignoreUnknown = false)
public record UpdateEmployeeRequest(
        @NotBlank @Size(max = 150) String fullName,
        @Email @Size(max = 150) String email,
        @Size(max = 40) String phone,
        @Size(max = 100) String jobTitle,
        Long departmentId,
        @Size(max = 100) String keycloakUserId
) {
}

