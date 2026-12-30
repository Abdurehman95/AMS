package com.asseterp.common.security;

/**
 * Canonical Asset-ERP backend permission identifiers mapped to controller operations.
 */
public final class PermissionCodes {

    public static final String ASSET_READ = "ASSET_READ";
    public static final String DEPARTMENT_CATEGORY_MANAGE = "DEPARTMENT_CATEGORY_MANAGE";
    public static final String DEPARTMENT_CATEGORY_DEACTIVATE = "DEPARTMENT_CATEGORY_DEACTIVATE";
    public static final String EMPLOYEE_MANAGE = "EMPLOYEE_MANAGE";
    public static final String EMPLOYEE_DEACTIVATE = "EMPLOYEE_DEACTIVATE";
    public static final String USER_ACCOUNT_MANAGE = "USER_ACCOUNT_MANAGE";
    public static final String ROLE_READ = "ROLE_READ";
    public static final String ROLE_CREATE = "ROLE_CREATE";
    public static final String ROLE_UPDATE = "ROLE_UPDATE";
    public static final String ROLE_DELETE = "ROLE_DELETE";
    public static final String ROLE_ASSIGN = "ROLE_ASSIGN";
    public static final String PERMISSION_READ = "PERMISSION_READ";

    public static final String RECEIVING_READ = "RECEIVING_READ";
    public static final String RECEIVING_CREATE = "RECEIVING_CREATE";
    public static final String RECEIVING_VERIFY = "RECEIVING_VERIFY";
    public static final String ITEM_QUALIFY = "ITEM_QUALIFY";
    public static final String ASSET_REGISTER_UPDATE = "ASSET_REGISTER_UPDATE";

    public static final String ASSIGNMENT_READ = "ASSIGNMENT_READ";
    public static final String ASSIGNMENT_MANAGE = "ASSIGNMENT_MANAGE";
    public static final String ASSIGNMENT_EXCEPTION_APPROVE = "ASSIGNMENT_EXCEPTION_APPROVE";
    public static final String CUSTODY_CONFIRM = "CUSTODY_CONFIRM";

    public static final String TRANSFER_READ = "TRANSFER_READ";
    public static final String TRANSFER_SUBMIT = "TRANSFER_SUBMIT";
    public static final String TRANSFER_APPROVE = "TRANSFER_APPROVE";
    public static final String TRANSFER_PROCESS = "TRANSFER_PROCESS";
    public static final String TRANSFER_RECEIPT_CONFIRM = "TRANSFER_RECEIPT_CONFIRM";

    public static final String DISPOSAL_READ = "DISPOSAL_READ";
    public static final String DISPOSAL_MANAGE = "DISPOSAL_MANAGE";
    public static final String DISPOSAL_APPROVE = "DISPOSAL_APPROVE";

    public static final String CONDITION_UPDATE = "CONDITION_UPDATE";
    public static final String MAINTENANCE_READ = "MAINTENANCE_READ";
    public static final String MAINTENANCE_CREATE = "MAINTENANCE_CREATE";
    public static final String MAINTENANCE_ASSIGN = "MAINTENANCE_ASSIGN";
    public static final String MAINTENANCE_WORK = "MAINTENANCE_WORK";
    public static final String MAINTENANCE_SUBMIT_APPROVAL = "MAINTENANCE_SUBMIT_APPROVAL";
    public static final String MAINTENANCE_APPROVE = "MAINTENANCE_APPROVE";
    public static final String SPARE_PARTS_READ = "SPARE_PARTS_READ";
    public static final String SPARE_PARTS_CREATE = "SPARE_PARTS_CREATE";

    public static final String REPORTS_INVENTORY_VIEW = "REPORTS_INVENTORY_VIEW";
    public static final String REPORTS_MANAGEMENT_SUMMARY_VIEW = "REPORTS_MANAGEMENT_SUMMARY_VIEW";
    public static final String AUDIT_LOGS_VIEW = "AUDIT_LOGS_VIEW";
    public static final String AUDIT_USER_TRAIL_VIEW = "AUDIT_USER_TRAIL_VIEW";

    public static final String ASSET_RETURN_REQUEST = "ASSET_RETURN_REQUEST";
    public static final String ASSET_RETURN_CONFIRM = "ASSET_RETURN_CONFIRM";
    public static final String SOFTWARE_READ = "SOFTWARE_READ";
    public static final String SOFTWARE_PRODUCT_MANAGE = "SOFTWARE_PRODUCT_MANAGE";
    public static final String SOFTWARE_LICENSE_MANAGE = "SOFTWARE_LICENSE_MANAGE";
    public static final String SOFTWARE_ALLOCATE = "SOFTWARE_ALLOCATE";
    public static final String SOFTWARE_INSTALL_MANAGE = "SOFTWARE_INSTALL_MANAGE";
    public static final String SOFTWARE_RENEWAL_MANAGE = "SOFTWARE_RENEWAL_MANAGE";
    public static final String SOFTWARE_RENEWAL_APPROVE = "SOFTWARE_RENEWAL_APPROVE";

    public static final String HARDWARE_MODEL_READ = "HARDWARE_MODEL_READ";
    public static final String HARDWARE_MODEL_MANAGE = "HARDWARE_MODEL_MANAGE";
    public static final String LOCATION_READ = "LOCATION_READ";
    public static final String LOCATION_MANAGE = "LOCATION_MANAGE";
    public static final String LOCATION_MOVE = "LOCATION_MOVE";
    public static final String INVENTORY_READ = "INVENTORY_READ";
    public static final String INVENTORY_MANAGE = "INVENTORY_MANAGE";
    public static final String INVENTORY_THRESHOLD_MANAGE = "INVENTORY_THRESHOLD_MANAGE";
    public static final String INVENTORY_ALERT_READ = "INVENTORY_ALERT_READ";
    public static final String KIT_READ = "KIT_READ";
    public static final String KIT_MANAGE = "KIT_MANAGE";
    public static final String KIT_ISSUE = "KIT_ISSUE";
    public static final String OFFBOARDING_READ = "OFFBOARDING_READ";
    public static final String OFFBOARDING_MANAGE = "OFFBOARDING_MANAGE";
    public static final String OFFBOARDING_EXCEPTION_APPROVE = "OFFBOARDING_EXCEPTION_APPROVE";
    public static final String ACTIVITY_READ = "ACTIVITY_READ";

    private PermissionCodes() {
    }
}

