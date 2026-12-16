import type { ApplicationRole } from "@/shared/constants/roles";

export const APPLICATION_PERMISSIONS = [
  "ASSET_READ",
  "DEPARTMENT_CATEGORY_MANAGE",
  "DEPARTMENT_CATEGORY_DEACTIVATE",
  "RECEIVING_CREATE",
  "RECEIVING_VERIFY",
  "ITEM_QUALIFY",
  "ASSET_REGISTER_UPDATE",
  "ASSIGNMENT_MANAGE",
  "CUSTODY_CONFIRM",
  "TRANSFER_SUBMIT",
  "TRANSFER_APPROVE",
  "TRANSFER_PROCESS",
  "TRANSFER_RECEIPT_CONFIRM",
  "DISPOSAL_MANAGE",
  "DISPOSAL_APPROVE",
  "CONDITION_UPDATE",
  "MAINTENANCE_CREATE",
  "MAINTENANCE_ASSIGN",
  "MAINTENANCE_WORK",
  "MAINTENANCE_SUBMIT_APPROVAL",
  "MAINTENANCE_APPROVE",
  "SPARE_PARTS_CREATE",
  "REPORTS_INVENTORY_VIEW",
  "REPORTS_MANAGEMENT_SUMMARY_VIEW",
  "AUDIT_LOGS_VIEW",
  "AUDIT_USER_TRAIL_VIEW",
] as const;

export type ApplicationPermission = (typeof APPLICATION_PERMISSIONS)[number];

/**
 * Authoritative role-to-permission matrix derived strictly from backend controller
 * `@PreAuthorize` annotations and `docs/frontend/authentication-and-roles.md`.
 */
export const ROLE_PERMISSIONS: Record<
  ApplicationRole,
  readonly ApplicationPermission[]
> = {
  SYSTEM_ADMIN: [
    "ASSET_READ",
    "DEPARTMENT_CATEGORY_MANAGE",
    "DEPARTMENT_CATEGORY_DEACTIVATE",
    "SPARE_PARTS_CREATE",
    "REPORTS_INVENTORY_VIEW",
    "REPORTS_MANAGEMENT_SUMMARY_VIEW",
    "AUDIT_LOGS_VIEW",
    "AUDIT_USER_TRAIL_VIEW",
  ],
  STORE_OFFICER: [
    "ASSET_READ",
    "RECEIVING_CREATE",
    "RECEIVING_VERIFY",
    "SPARE_PARTS_CREATE",
    "REPORTS_INVENTORY_VIEW",
  ],
  ASSET_OFFICER: [
    "ASSET_READ",
    "DEPARTMENT_CATEGORY_MANAGE",
    "RECEIVING_VERIFY",
    "ITEM_QUALIFY",
    "ASSET_REGISTER_UPDATE",
    "ASSIGNMENT_MANAGE",
    "TRANSFER_SUBMIT",
    "TRANSFER_PROCESS",
    "DISPOSAL_MANAGE",
    "CONDITION_UPDATE",
    "MAINTENANCE_CREATE",
    "MAINTENANCE_ASSIGN",
    "MAINTENANCE_SUBMIT_APPROVAL",
    "REPORTS_INVENTORY_VIEW",
    "AUDIT_LOGS_VIEW",
  ],
  DEPARTMENT_CUSTODIAN: [
    "ASSET_READ",
    "CUSTODY_CONFIRM",
    "TRANSFER_SUBMIT",
    "TRANSFER_RECEIPT_CONFIRM",
    "MAINTENANCE_CREATE",
  ],
  WORKSHOP_TECHNICIAN: [
    "ASSET_READ",
    "CONDITION_UPDATE",
    "MAINTENANCE_WORK",
    "MAINTENANCE_SUBMIT_APPROVAL",
    "SPARE_PARTS_CREATE",
  ],
  AUTHORIZED_MANAGER: [
    "ASSET_READ",
    "TRANSFER_APPROVE",
    "DISPOSAL_APPROVE",
    "MAINTENANCE_APPROVE",
    "REPORTS_INVENTORY_VIEW",
    "REPORTS_MANAGEMENT_SUMMARY_VIEW",
    "AUDIT_LOGS_VIEW",
    "AUDIT_USER_TRAIL_VIEW",
  ],
  AUDITOR: [
    "ASSET_READ",
    "REPORTS_INVENTORY_VIEW",
    "REPORTS_MANAGEMENT_SUMMARY_VIEW",
    "AUDIT_LOGS_VIEW",
    "AUDIT_USER_TRAIL_VIEW",
  ],
};

/**
 * Route-level RBAC matrix matching `shared/constants/navigation.ts` and backend permissions.
 */
export const PROTECTED_ROUTE_ROLES: ReadonlyArray<{
  prefix: string;
  allowedRoles: readonly ApplicationRole[];
}> = [
  {
    prefix: "/workspaces",
    allowedRoles: [
      "SYSTEM_ADMIN",
      "STORE_OFFICER",
      "ASSET_OFFICER",
      "DEPARTMENT_CUSTODIAN",
      "WORKSHOP_TECHNICIAN",
      "AUTHORIZED_MANAGER",
      "AUDITOR",
    ],
  },
  { prefix: "/admin", allowedRoles: ["SYSTEM_ADMIN"] },
  { prefix: "/store", allowedRoles: ["STORE_OFFICER", "SYSTEM_ADMIN"] },
  { prefix: "/assets", allowedRoles: ["ASSET_OFFICER", "SYSTEM_ADMIN"] },
  { prefix: "/custodian", allowedRoles: ["DEPARTMENT_CUSTODIAN"] },
  {
    prefix: "/maintenance",
    allowedRoles: ["WORKSHOP_TECHNICIAN", "ASSET_OFFICER", "SYSTEM_ADMIN"],
  },
  { prefix: "/manager", allowedRoles: ["AUTHORIZED_MANAGER", "SYSTEM_ADMIN"] },
  {
    prefix: "/auditor",
    allowedRoles: ["AUDITOR", "AUTHORIZED_MANAGER", "ASSET_OFFICER", "SYSTEM_ADMIN"],
  },
];

