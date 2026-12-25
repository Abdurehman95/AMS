import { describe, expect, it } from "vitest";
import { resolveAuthError } from "@/features/authentication/utils/errors";
import { sanitizeRedirectPath } from "@/features/authentication/utils/redirect";
import {
  canAccessRoute,
  extractRealmRolesFromClaims,
  extractRealmRolesFromJwt,
  getDefaultDashboardRoute,
  hasAnyRole,
  hasPermission,
  hasRole,
} from "@/features/authentication/utils/roles";
import {
  APPLICATION_ROLES,
  ROLE_DASHBOARD_ROUTES,
} from "@/shared/constants/roles";

function encodeFakeUnsignedJwt(payload: Record<string, unknown>): string {
  const header = Buffer.from(JSON.stringify({ alg: "none" })).toString(
    "base64url",
  );
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${header}.${body}.sig`;
}

describe("Keycloak role extraction, RBAC matrix, and security guards", () => {
  it("extracts valid Asset-ERP realm roles from Keycloak realm_access.roles", () => {
    const jwt = encodeFakeUnsignedJwt({
      sub: "user-123",
      preferred_username: "officer1",
      realm_access: {
        roles: [
          "offline_access",
          "uma_authorization",
          "INTERNAL_SERVICE",
          "ASSET_OFFICER",
          "ROLE_AUDITOR",
          "ASSET_OFFICER",
          "unknown-role",
        ],
      },
    });

    const roles = extractRealmRolesFromJwt(jwt);
    expect(roles).toEqual(["ASSET_OFFICER", "AUDITOR"]);
  });

  it("never grants default or admin privileges on missing or malformed claims", () => {
    expect(extractRealmRolesFromClaims(null)).toEqual([]);
    expect(extractRealmRolesFromClaims({})).toEqual([]);
    expect(
      extractRealmRolesFromClaims({ realm_access: { roles: ["INTERNAL_SERVICE"] } }),
    ).toEqual([]);
    expect(extractRealmRolesFromJwt("not-a-jwt")).toEqual([]);
    expect(getDefaultDashboardRoute([])).toBeNull();
  });

  it("maps SYSTEM_ADMIN directly to /workspaces module launcher and other roles to their dashboards", () => {
    expect(getDefaultDashboardRoute(["SYSTEM_ADMIN"])).toBe("/workspaces");
    for (const role of APPLICATION_ROLES) {
      expect(getDefaultDashboardRoute([role])).toBe(
        role === "SYSTEM_ADMIN" ? "/workspaces" : ROLE_DASHBOARD_ROUTES[role],
      );
    }

    expect(
      getDefaultDashboardRoute(["AUDITOR", "ASSET_OFFICER", "AUTHORIZED_MANAGER"]),
    ).toBe("/manager");
  });

  it("enforces protected route authorization across all seven roles", () => {
    expect(canAccessRoute(["SYSTEM_ADMIN"], "/admin")).toBe(true);
    expect(canAccessRoute(["SYSTEM_ADMIN"], "/custodian")).toBe(false);

    expect(canAccessRoute(["STORE_OFFICER"], "/store")).toBe(true);
    expect(canAccessRoute(["STORE_OFFICER"], "/admin")).toBe(false);

    expect(canAccessRoute(["ASSET_OFFICER"], "/assets")).toBe(true);
    expect(canAccessRoute(["ASSET_OFFICER"], "/maintenance")).toBe(true);
    expect(canAccessRoute(["ASSET_OFFICER"], "/auditor")).toBe(true);
    expect(canAccessRoute(["ASSET_OFFICER"], "/manager")).toBe(false);

    expect(canAccessRoute(["DEPARTMENT_CUSTODIAN"], "/custodian")).toBe(true);
    expect(canAccessRoute(["DEPARTMENT_CUSTODIAN"], "/assets")).toBe(false);

    expect(canAccessRoute(["WORKSHOP_TECHNICIAN"], "/maintenance")).toBe(true);
    expect(canAccessRoute(["WORKSHOP_TECHNICIAN"], "/store")).toBe(false);

    expect(canAccessRoute(["AUTHORIZED_MANAGER"], "/manager")).toBe(true);
    expect(canAccessRoute(["AUTHORIZED_MANAGER"], "/auditor")).toBe(true);
    expect(canAccessRoute(["AUTHORIZED_MANAGER"], "/admin")).toBe(false);

    expect(canAccessRoute(["AUDITOR"], "/auditor")).toBe(true);
    expect(canAccessRoute(["AUDITOR"], "/manager")).toBe(false);
    expect(canAccessRoute([], "/assets")).toBe(false);
  });

  it("evaluates role and permission helpers strictly", () => {
    expect(hasRole(["ASSET_OFFICER"], "ASSET_OFFICER")).toBe(true);
    expect(hasRole(["ASSET_OFFICER"], "SYSTEM_ADMIN")).toBe(false);
    expect(
      hasAnyRole(["WORKSHOP_TECHNICIAN"], ["AUTHORIZED_MANAGER", "WORKSHOP_TECHNICIAN"]),
    ).toBe(true);
    expect(hasPermission(["AUTHORIZED_MANAGER"], "DISPOSAL_APPROVE")).toBe(true);
    expect(hasPermission(["ASSET_OFFICER"], "DISPOSAL_APPROVE")).toBe(false);
    expect(hasPermission(["DEPARTMENT_CUSTODIAN"], "CUSTODY_CONFIRM")).toBe(true);

    // SYSTEM_ADMIN exclusively owns department, employee, and category management
    expect(hasPermission(["SYSTEM_ADMIN"], "DEPARTMENT_CATEGORY_MANAGE")).toBe(true);
    expect(hasPermission(["SYSTEM_ADMIN"], "DEPARTMENT_CATEGORY_DEACTIVATE")).toBe(true);
    expect(hasPermission(["SYSTEM_ADMIN"], "EMPLOYEE_MANAGE")).toBe(true);
    expect(hasPermission(["SYSTEM_ADMIN"], "EMPLOYEE_DEACTIVATE")).toBe(true);

    expect(hasPermission(["ASSET_OFFICER"], "DEPARTMENT_CATEGORY_MANAGE")).toBe(false);
    expect(hasPermission(["ASSET_OFFICER"], "DEPARTMENT_CATEGORY_DEACTIVATE")).toBe(false);
    expect(hasPermission(["ASSET_OFFICER"], "EMPLOYEE_MANAGE")).toBe(false);
    expect(hasPermission(["ASSET_OFFICER"], "EMPLOYEE_DEACTIVATE")).toBe(false);

    // ASSET_OFFICER retains asset lifecycle operations
    expect(hasPermission(["ASSET_OFFICER"], "ASSET_REGISTER_UPDATE")).toBe(true);
    expect(hasPermission(["ASSET_OFFICER"], "ASSIGNMENT_MANAGE")).toBe(true);

    // Routine software installation belongs exclusively to WORKSHOP_TECHNICIAN
    expect(hasPermission(["WORKSHOP_TECHNICIAN"], "SOFTWARE_INSTALL_MANAGE")).toBe(true);
    expect(hasPermission(["ASSET_OFFICER"], "SOFTWARE_INSTALL_MANAGE")).toBe(false);
    expect(hasPermission(["ASSET_OFFICER"], "SOFTWARE_LICENSE_MANAGE")).toBe(true);
    expect(hasPermission(["ASSET_OFFICER"], "SOFTWARE_ALLOCATE")).toBe(true);
  });

  it("blocks open redirect destinations and auth callback loops", () => {
    expect(sanitizeRedirectPath("/assets?page=2")).toBe("/assets?page=2");
    expect(sanitizeRedirectPath("https://evil.example/steal", "/login")).toBe(
      "/login",
    );
    expect(sanitizeRedirectPath("//evil.example/steal", "/")).toBe("/");
    expect(sanitizeRedirectPath("/\\evil.example", "/")).toBe("/");
    expect(sanitizeRedirectPath("javascript:alert(1)", "/")).toBe("/");
    expect(sanitizeRedirectPath("/api/auth/callback/keycloak", "/")).toBe("/");
    expect(sanitizeRedirectPath("/login?error=AccessDenied", "/")).toBe("/");
  });

  it("maps OIDC and session error codes cleanly without leaking secrets", () => {
    const enErr = resolveAuthError("SessionExpired", "en");
    expect(enErr?.code).toBe("SessionExpired");
    expect(enErr?.title).toBe("Session expired");

    const amErr = resolveAuthError("AccessDenied", "am");
    expect(amErr?.code).toBe("AccessDenied");
    expect(amErr?.title).toBe("መግቢያው ተሰርዟል ወይም ተከልክሏል");

    const callbackErr = resolveAuthError("OAuthCallbackError", "en");
    expect(callbackErr?.code).toBe("OAuthCallbackError");
  });
});

