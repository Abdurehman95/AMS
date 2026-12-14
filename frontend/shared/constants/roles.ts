export const APPLICATION_ROLES = [
  "SYSTEM_ADMIN",
  "STORE_OFFICER",
  "ASSET_OFFICER",
  "DEPARTMENT_CUSTODIAN",
  "WORKSHOP_TECHNICIAN",
  "AUTHORIZED_MANAGER",
  "AUDITOR",
] as const;

export type ApplicationRole = (typeof APPLICATION_ROLES)[number];

export const ROLE_DASHBOARD_ROUTES: Record<ApplicationRole, string> = {
  SYSTEM_ADMIN: "/admin",
  STORE_OFFICER: "/store",
  ASSET_OFFICER: "/assets",
  DEPARTMENT_CUSTODIAN: "/custodian",
  WORKSHOP_TECHNICIAN: "/maintenance",
  AUTHORIZED_MANAGER: "/manager",
  AUDITOR: "/auditor",
};

export const ROLE_LABELS: Record<ApplicationRole, string> = {
  SYSTEM_ADMIN: "System Administrator",
  STORE_OFFICER: "Store Officer",
  ASSET_OFFICER: "Fixed Asset Officer",
  DEPARTMENT_CUSTODIAN: "Department Custodian",
  WORKSHOP_TECHNICIAN: "Workshop Technician",
  AUTHORIZED_MANAGER: "Authorized Manager",
  AUDITOR: "Auditor",
};

