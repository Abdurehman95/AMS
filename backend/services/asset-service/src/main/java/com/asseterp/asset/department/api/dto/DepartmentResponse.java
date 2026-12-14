package com.asseterp.asset.department.api.dto;

import com.asseterp.asset.department.domain.Department;
import java.time.Instant;

public record DepartmentResponse(
        Long id,
        String code,
        String name,
        String description,
        boolean active,
        long version,
        Instant createdAt,
        Instant updatedAt
) {
    public static DepartmentResponse from(Department department) {
        return new DepartmentResponse(
                department.getId(),
                department.getCode(),
                department.getName(),
                department.getDescription(),
                department.isActive(),
                department.getVersion(),
                department.getCreatedAt(),
                department.getUpdatedAt());
    }
}

