package com.asseterp.asset.employee.api.dto;

import com.asseterp.asset.department.domain.Department;
import com.asseterp.asset.employee.domain.Employee;
import com.asseterp.asset.user.domain.UserAccount;
import java.util.List;

public record CustodianSummaryResponse(
        Long employeeId,
        String employeeCode,
        String fullName,
        String email,
        String phone,
        String jobTitle,
        String keycloakUserId,
        Long departmentId,
        String departmentCode,
        String departmentName,
        boolean departmentActive,
        boolean active,
        String accountStatus,
        List<String> roles,
        long activeAssignedAssetCount,
        long pendingConfirmationAssetCount
) {
    public static CustodianSummaryResponse from(
            Employee employee,
            UserAccount account,
            List<String> roles,
            long activeAssignedAssetCount,
            long pendingConfirmationAssetCount) {
        Department department = employee.getDepartment();
        String accountStatus = account != null ? account.getStatus().name() : "ACTIVE";
        boolean accountActive = account == null || !"INACTIVE".equals(accountStatus);
        return new CustodianSummaryResponse(
                employee.getId(),
                employee.getEmployeeCode(),
                employee.getFullName(),
                employee.getEmail(),
                employee.getPhone(),
                employee.getJobTitle(),
                employee.getKeycloakUserId(),
                department != null ? department.getId() : null,
                department != null ? department.getCode() : null,
                department != null ? department.getName() : null,
                department != null && department.isActive(),
                employee.isActive() && accountActive,
                accountStatus,
                roles != null ? roles : List.of(),
                activeAssignedAssetCount,
                pendingConfirmationAssetCount);
    }
}

