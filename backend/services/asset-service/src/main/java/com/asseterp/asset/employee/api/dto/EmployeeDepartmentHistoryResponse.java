package com.asseterp.asset.employee.api.dto;

import com.asseterp.asset.employee.domain.EmployeeDepartmentHistory;
import java.time.Instant;

public record EmployeeDepartmentHistoryResponse(
        Long id,
        Long employeeId,
        Long departmentId,
        String departmentCode,
        String departmentName,
        Instant assignedAt,
        Instant endedAt,
        boolean active,
        String changedBy,
        String changeReason
) {
    public static EmployeeDepartmentHistoryResponse from(EmployeeDepartmentHistory entry) {
        return new EmployeeDepartmentHistoryResponse(
                entry.getId(),
                entry.getEmployee().getId(),
                entry.getDepartment().getId(),
                entry.getDepartment().getCode(),
                entry.getDepartment().getName(),
                entry.getAssignedAt(),
                entry.getEndedAt(),
                entry.isActive(),
                entry.getChangedBy(),
                entry.getChangeReason());
    }
}

