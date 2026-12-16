package com.asseterp.asset.employee.api.dto;

import com.asseterp.asset.department.domain.Department;
import com.asseterp.asset.employee.domain.Employee;
import java.time.Instant;

public record EmployeeResponse(
        Long id,
        String employeeCode,
        String fullName,
        String email,
        String phone,
        String jobTitle,
        Long departmentId,
        String departmentCode,
        String departmentName,
        String keycloakUserId,
        boolean active,
        long version,
        Instant createdAt,
        Instant updatedAt
) {
    public static EmployeeResponse from(Employee employee) {
        Department department = employee.getDepartment();
        return new EmployeeResponse(
                employee.getId(),
                employee.getEmployeeCode(),
                employee.getFullName(),
                employee.getEmail(),
                employee.getPhone(),
                employee.getJobTitle(),
                department != null ? department.getId() : null,
                department != null ? department.getCode() : null,
                department != null ? department.getName() : null,
                employee.getKeycloakUserId(),
                employee.isActive(),
                employee.getVersion(),
                employee.getCreatedAt(),
                employee.getUpdatedAt());
    }
}

