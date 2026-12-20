package com.asseterp.asset.user.api.dto;

import com.asseterp.asset.department.domain.Department;
import com.asseterp.asset.employee.domain.Employee;
import com.asseterp.asset.user.domain.UserAccount;
import java.util.List;

public record UserDepartmentSummaryResponse(
        String keycloakUserId,
        Long userAccountId,
        Long employeeId,
        String employeeCode,
        String username,
        String fullName,
        String email,
        Long departmentId,
        String departmentCode,
        String departmentName,
        boolean departmentActive,
        String accountStatus,
        List<String> roles,
        long activeAssignedAssetCount,
        long pendingConfirmationAssetCount
) {
    public static UserDepartmentSummaryResponse from(
            UserAccount account,
            Employee employee,
            List<String> roles,
            long activeAssignedAssetCount,
            long pendingConfirmationAssetCount) {
        Department dept = account.getDepartment() != null
                ? account.getDepartment()
                : (employee != null ? employee.getDepartment() : null);
        return new UserDepartmentSummaryResponse(
                account.getKeycloakUserId(),
                account.getId(),
                employee != null ? employee.getId() : null,
                employee != null ? employee.getEmployeeCode() : null,
                account.getUsername(),
                account.getFullName() != null
                        ? account.getFullName()
                        : (employee != null ? employee.getFullName() : account.getUsername()),
                account.getEmail() != null
                        ? account.getEmail()
                        : (employee != null ? employee.getEmail() : null),
                dept != null ? dept.getId() : null,
                dept != null ? dept.getCode() : null,
                dept != null ? dept.getName() : null,
                dept != null && dept.isActive(),
                account.getStatus().name(),
                roles != null ? roles : List.of(),
                activeAssignedAssetCount,
                pendingConfirmationAssetCount);
    }
}

