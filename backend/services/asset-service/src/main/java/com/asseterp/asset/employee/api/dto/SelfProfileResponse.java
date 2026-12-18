package com.asseterp.asset.employee.api.dto;

import com.asseterp.asset.employee.domain.Employee;
import com.asseterp.asset.user.domain.UserAccount;
import java.time.Instant;

public record SelfProfileResponse(
        String keycloakUserId,
        String username,
        String email,
        String fullName,
        String phone,
        boolean hasAvatar,
        Instant avatarUpdatedAt,
        EmployeeResponse employee
) {
    public static SelfProfileResponse from(UserAccount account, Employee employee) {
        String effectivePhone = employee != null && employee.getPhone() != null && !employee.getPhone().isBlank()
                ? employee.getPhone()
                : account.getPhone();
        return new SelfProfileResponse(
                account.getKeycloakUserId(),
                account.getUsername(),
                account.getEmail(),
                account.getFullName(),
                effectivePhone,
                account.getAvatarStorageKey() != null && !account.getAvatarStorageKey().isBlank(),
                account.getAvatarUpdatedAt(),
                employee != null ? EmployeeResponse.from(employee) : null);
    }
}

