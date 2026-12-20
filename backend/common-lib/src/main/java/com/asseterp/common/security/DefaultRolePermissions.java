package com.asseterp.common.security;

import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.Map;
import java.util.Set;

/**
 * Baseline actor-to-permission mapping used as a fallback in slice tests or when the
 * central RBAC authority store is unavailable in isolated service tests.
 */
public final class DefaultRolePermissions {

    public static final Set<String> BROAD_READ_PERMISSIONS = Set.of(
            PermissionCodes.REPORTS_INVENTORY_VIEW,
            PermissionCodes.REPORTS_MANAGEMENT_SUMMARY_VIEW,
            PermissionCodes.ASSIGNMENT_READ,
            PermissionCodes.RECEIVING_READ,
            PermissionCodes.DISPOSAL_READ,
            PermissionCodes.SPARE_PARTS_READ,
            PermissionCodes.ROLE_READ,
            PermissionCodes.AUDIT_LOGS_VIEW,
            PermissionCodes.ASSET_REGISTER_UPDATE,
            PermissionCodes.MAINTENANCE_WORK,
            PermissionCodes.MAINTENANCE_ASSIGN,
            PermissionCodes.TRANSFER_APPROVE,
            PermissionCodes.DISPOSAL_APPROVE,
            PermissionCodes.MAINTENANCE_APPROVE,
            PermissionCodes.DEPARTMENT_CATEGORY_MANAGE,
            PermissionCodes.EMPLOYEE_MANAGE,
            PermissionCodes.SOFTWARE_READ
    );

    public static final Map<String, Set<String>> ROLE_TO_PERMISSIONS = Map.of(
            CommonRoles.SYSTEM_ADMIN, Set.of(
                    PermissionCodes.ASSET_READ,
                    PermissionCodes.DEPARTMENT_CATEGORY_MANAGE,
                    PermissionCodes.DEPARTMENT_CATEGORY_DEACTIVATE,
                    PermissionCodes.EMPLOYEE_MANAGE,
                    PermissionCodes.EMPLOYEE_DEACTIVATE,
                    PermissionCodes.USER_ACCOUNT_MANAGE,
                    PermissionCodes.ROLE_READ,
                    PermissionCodes.ROLE_CREATE,
                    PermissionCodes.ROLE_UPDATE,
                    PermissionCodes.ROLE_DELETE,
                    PermissionCodes.ROLE_ASSIGN,
                    PermissionCodes.PERMISSION_READ,
                    PermissionCodes.RECEIVING_READ,
                    PermissionCodes.ASSIGNMENT_READ,
                    PermissionCodes.TRANSFER_READ,
                    PermissionCodes.DISPOSAL_READ,
                    PermissionCodes.MAINTENANCE_READ,
                    PermissionCodes.SPARE_PARTS_READ,
                    PermissionCodes.SPARE_PARTS_CREATE,
                    PermissionCodes.REPORTS_INVENTORY_VIEW,
                    PermissionCodes.REPORTS_MANAGEMENT_SUMMARY_VIEW,
                    PermissionCodes.AUDIT_LOGS_VIEW,
                    PermissionCodes.AUDIT_USER_TRAIL_VIEW,
                    PermissionCodes.SOFTWARE_READ
            ),
            CommonRoles.STORE_OFFICER, Set.of(
                    PermissionCodes.ASSET_READ,
                    PermissionCodes.RECEIVING_READ,
                    PermissionCodes.RECEIVING_CREATE,
                    PermissionCodes.RECEIVING_VERIFY,
                    PermissionCodes.SPARE_PARTS_READ,
                    PermissionCodes.SPARE_PARTS_CREATE,
                    PermissionCodes.REPORTS_INVENTORY_VIEW
            ),
            CommonRoles.ASSET_OFFICER, Set.of(
                    PermissionCodes.ASSET_READ,
                    PermissionCodes.DEPARTMENT_CATEGORY_MANAGE,
                    PermissionCodes.EMPLOYEE_MANAGE,
                    PermissionCodes.RECEIVING_READ,
                    PermissionCodes.RECEIVING_VERIFY,
                    PermissionCodes.ITEM_QUALIFY,
                    PermissionCodes.ASSET_REGISTER_UPDATE,
                    PermissionCodes.ASSIGNMENT_READ,
                    PermissionCodes.ASSIGNMENT_MANAGE,
                    PermissionCodes.TRANSFER_READ,
                    PermissionCodes.TRANSFER_SUBMIT,
                    PermissionCodes.TRANSFER_PROCESS,
                    PermissionCodes.DISPOSAL_READ,
                    PermissionCodes.DISPOSAL_MANAGE,
                    PermissionCodes.CONDITION_UPDATE,
                    PermissionCodes.MAINTENANCE_READ,
                    PermissionCodes.MAINTENANCE_CREATE,
                    PermissionCodes.MAINTENANCE_ASSIGN,
                    PermissionCodes.MAINTENANCE_SUBMIT_APPROVAL,
                    PermissionCodes.SPARE_PARTS_READ,
                    PermissionCodes.REPORTS_INVENTORY_VIEW,
                    PermissionCodes.AUDIT_LOGS_VIEW,
                    PermissionCodes.ASSET_RETURN_CONFIRM,
                    PermissionCodes.SOFTWARE_READ,
                    PermissionCodes.SOFTWARE_PRODUCT_MANAGE,
                    PermissionCodes.SOFTWARE_LICENSE_MANAGE,
                    PermissionCodes.SOFTWARE_ALLOCATE,
                    PermissionCodes.SOFTWARE_INSTALL_MANAGE,
                    PermissionCodes.SOFTWARE_RENEWAL_MANAGE
            ),
            CommonRoles.DEPARTMENT_CUSTODIAN, Set.of(
                    PermissionCodes.ASSET_READ,
                    PermissionCodes.CUSTODY_CONFIRM,
                    PermissionCodes.ASSET_RETURN_REQUEST,
                    PermissionCodes.TRANSFER_READ,
                    PermissionCodes.TRANSFER_SUBMIT,
                    PermissionCodes.TRANSFER_RECEIPT_CONFIRM,
                    PermissionCodes.MAINTENANCE_READ,
                    PermissionCodes.MAINTENANCE_CREATE,
                    PermissionCodes.SOFTWARE_READ
            ),
            CommonRoles.WORKSHOP_TECHNICIAN, Set.of(
                    PermissionCodes.ASSET_READ,
                    PermissionCodes.CONDITION_UPDATE,
                    PermissionCodes.MAINTENANCE_READ,
                    PermissionCodes.MAINTENANCE_WORK,
                    PermissionCodes.MAINTENANCE_SUBMIT_APPROVAL,
                    PermissionCodes.SPARE_PARTS_READ,
                    PermissionCodes.SPARE_PARTS_CREATE,
                    PermissionCodes.SOFTWARE_READ,
                    PermissionCodes.SOFTWARE_INSTALL_MANAGE
            ),
            CommonRoles.AUTHORIZED_MANAGER, Set.of(
                    PermissionCodes.ASSET_READ,
                    PermissionCodes.RECEIVING_READ,
                    PermissionCodes.ASSIGNMENT_READ,
                    PermissionCodes.TRANSFER_READ,
                    PermissionCodes.TRANSFER_APPROVE,
                    PermissionCodes.DISPOSAL_READ,
                    PermissionCodes.DISPOSAL_APPROVE,
                    PermissionCodes.MAINTENANCE_READ,
                    PermissionCodes.MAINTENANCE_APPROVE,
                    PermissionCodes.SOFTWARE_READ,
                    PermissionCodes.SOFTWARE_RENEWAL_APPROVE,
                    PermissionCodes.REPORTS_INVENTORY_VIEW,
                    PermissionCodes.REPORTS_MANAGEMENT_SUMMARY_VIEW,
                    PermissionCodes.AUDIT_LOGS_VIEW,
                    PermissionCodes.AUDIT_USER_TRAIL_VIEW
            ),
            CommonRoles.AUDITOR, Set.of(
                    PermissionCodes.ASSET_READ,
                    PermissionCodes.RECEIVING_READ,
                    PermissionCodes.ASSIGNMENT_READ,
                    PermissionCodes.TRANSFER_READ,
                    PermissionCodes.DISPOSAL_READ,
                    PermissionCodes.MAINTENANCE_READ,
                    PermissionCodes.SPARE_PARTS_READ,
                    PermissionCodes.SOFTWARE_READ,
                    PermissionCodes.ROLE_READ,
                    PermissionCodes.PERMISSION_READ,
                    PermissionCodes.REPORTS_INVENTORY_VIEW,
                    PermissionCodes.REPORTS_MANAGEMENT_SUMMARY_VIEW,
                    PermissionCodes.AUDIT_LOGS_VIEW,
                    PermissionCodes.AUDIT_USER_TRAIL_VIEW
            )
    );

    private DefaultRolePermissions() {
    }

    public static Set<String> permissionsForRoles(Collection<String> roleNames) {
        Set<String> resolved = new LinkedHashSet<>();
        if (roleNames == null) {
            return resolved;
        }
        for (String role : roleNames) {
            Set<String> perms = ROLE_TO_PERMISSIONS.get(role);
            if (perms != null) {
                resolved.addAll(perms);
            }
        }
        return resolved;
    }
}

