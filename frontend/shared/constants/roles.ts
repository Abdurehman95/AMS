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

/**
 * Deterministic multi-role landing precedence when a Keycloak user holds multiple realm roles.
 * Never grants SYSTEM_ADMIN unless explicitly present in validated token claims.
 */
export const ROLE_LANDING_PRIORITY: readonly ApplicationRole[] = [
  "SYSTEM_ADMIN",
  "AUTHORIZED_MANAGER",
  "ASSET_OFFICER",
  "STORE_OFFICER",
  "WORKSHOP_TECHNICIAN",
  "DEPARTMENT_CUSTODIAN",
  "AUDITOR",
] as const;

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
