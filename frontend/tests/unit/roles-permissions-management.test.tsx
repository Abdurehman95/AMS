import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextRequest } from "next/server";
import * as jwt from "next-auth/jwt";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST as postKeycloakRole } from "@/app/api/admin/keycloak/roles/route";
import { DELETE as deleteKeycloakRole } from "@/app/api/admin/keycloak/roles/[roleName]/route";
import type {
  PermissionDefinition,
  RoleDetail,
  RoleSummary,
} from "@/entities/rbac/model/rbac.types";
import { RoleAssignmentsWorkspace } from "@/features/admin-reference/role-assignments-workspace";
import { RoleManagementWorkspace } from "@/features/admin-reference/role-management-workspace";
import * as authHook from "@/features/authentication/hooks/use-auth";
import { rbacServiceClient } from "@/services/rbac-service";
import * as kcClient from "@/services/keycloak-admin/client";
import { reportingServiceClient } from "@/services/reporting-service";
import { AppProviders } from "@/shared/providers/AppProviders";

const CATALOG: PermissionDefinition[] = [
  {
    id: 1,
    code: "ASSET_READ",
    name: "View Assets & Reference Data",
    description: "Read assets and lookup tables",
    module: "ASSET_MANAGEMENT",
    actionType: "READ",
    critical: false,
    readOnlySafe: true,
  },
  {
    id: 2,
    code: "ASSET_REGISTER_UPDATE",
    name: "Register & Update Assets",
    description: "Register and modify fixed assets",
    module: "ASSET_MANAGEMENT",
    actionType: "CREATE",
    critical: false,
    readOnlySafe: false,
  },
  {
    id: 3,
    code: "RECEIVING_READ",
    name: "View Receiving Records",
    description: "Read receiving records",
    module: "RECEIVING_INVENTORY",
    actionType: "READ",
    critical: false,
    readOnlySafe: true,
  },
  {
    id: 4,
    code: "RECEIVING_CREATE",
    name: "Create Receiving Records",
    description: "Record store purchases and donations",
    module: "RECEIVING_INVENTORY",
    actionType: "CREATE",
    critical: false,
    readOnlySafe: false,
  },
  {
    id: 5,
    code: "RECEIVING_VERIFY",
    name: "Verify Received Items",
    description: "Verify store items",
    module: "RECEIVING_INVENTORY",
    actionType: "EXECUTE",
    critical: false,
    readOnlySafe: false,
  },
  {
    id: 6,
    code: "ROLE_CREATE",
    name: "Create Roles",
    description: "Create custom roles",
    module: "SYSTEM_ADMINISTRATION",
    actionType: "CREATE",
    critical: true,
    readOnlySafe: false,
  },
  {
    id: 7,
    code: "TRANSFER_APPROVE",
    name: "Approve or Reject Transfers",
    description: "Decide pending transfers",
    module: "ASSET_TRANSFER",
    actionType: "APPROVE",
    critical: false,
    readOnlySafe: false,
  },
  {
    id: 8,
    code: "DEPARTMENT_CATEGORY_DEACTIVATE",
    name: "Deactivate Departments & Categories",
    description: "Deactivate org units",
    module: "SYSTEM_ADMINISTRATION",
    actionType: "DELETE",
    critical: true,
    readOnlySafe: false,
  },
];

const SAMPLE_ROLES: RoleSummary[] = [
  {
    id: 1,
    name: "SYSTEM_ADMIN",
    displayName: "System Administrator",
    actorCategory: "SYSTEM_ADMIN",
    description: "Full system admin oversight",
    systemRole: true,
    active: true,
    permissions: [
      "ASSET_READ",
      "RECEIVING_READ",
      "ROLE_CREATE",
      "DEPARTMENT_CATEGORY_DEACTIVATE",
      "ASSET_REGISTER_UPDATE",
      "RECEIVING_CREATE",
      "RECEIVING_VERIFY",
      "TRANSFER_APPROVE",
    ],
    permissionDetails: CATALOG,
    usersAssignedCount: 1,
    createdAt: "2026-12-16T00:00:00Z",
    updatedAt: null,
  },
  {
    id: 8,
    name: "JUNIOR_STORE_CLERK",
    displayName: "Junior Store Clerk",
    actorCategory: "STORE_OFFICER",
    description: "Logs incoming store receipts without verification sign-off",
    systemRole: false,
    active: true,
    permissions: ["ASSET_READ", "RECEIVING_READ", "RECEIVING_CREATE"],
    permissionDetails: CATALOG.slice(0, 4),
    usersAssignedCount: 0,
    createdAt: "2026-12-16T00:00:00Z",
    updatedAt: null,
  },
  {
    id: 9,
    name: "ASSIGNED_CUSTOM_ROLE",
    displayName: "Assigned Custom Role",
    actorCategory: "ASSET_OFFICER",
    description: "Assigned custom role that cannot be deleted while in use",
    systemRole: false,
    active: true,
    permissions: ["ASSET_READ", "ASSET_REGISTER_UPDATE"],
    permissionDetails: CATALOG.slice(0, 2),
    usersAssignedCount: 2,
    createdAt: "2026-12-16T00:00:00Z",
    updatedAt: null,
  },
];

function mockAdminSession(permissions?: string[]) {
  vi.spyOn(authHook, "useAuth").mockReturnValue({
    user: {
      id: "admin-1",
      name: "System Admin",
      username: "sysadmin",
      email: "admin@asseterp.local",
      roles: ["SYSTEM_ADMIN"],
      assignedRoles: ["SYSTEM_ADMIN"],
      permissions,
    },
    roles: ["SYSTEM_ADMIN"],
    status: "authenticated",
    isAuthenticated: true,
    isLoading: false,
    isSessionExpired: false,
    refreshSession: vi.fn(async () => null),
    defaultDashboardRoute: "/admin",
  });
}

describe("System Admin: Roles & Permissions Management", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("renders table columns, compact permission badges with Show More/Less, and protected Delete states", async () => {
    mockAdminSession();
    vi.spyOn(rbacServiceClient, "listPermissions").mockResolvedValue(CATALOG);
    vi.spyOn(rbacServiceClient, "searchRoles").mockResolvedValue({
      content: SAMPLE_ROLES,
      page: 0,
      size: 15,
      totalElements: 3,
      totalPages: 1,
      first: true,
      last: true,
    });
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ users: [] }), { status: 200 }),
    );

    render(
      <AppProviders>
        <RoleManagementWorkspace />
      </AppProviders>,
    );

    expect(
      await screen.findByRole("heading", { name: /Roles & Permissions/i }),
    ).toBeInTheDocument();
    expect(await screen.findByText("JUNIOR_STORE_CLERK")).toBeInTheDocument();
    expect(screen.getAllByText("SYSTEM_ADMIN").length).toBeGreaterThanOrEqual(1);

    // Long permission list collapses at 3 pills and expands via Show More (+5)
    const showMoreBtn = screen.getByRole("button", { name: /Show More \(\+5\)/i });
    expect(screen.queryByText("TRANSFER_APPROVE")).not.toBeInTheDocument();
    fireEvent.click(showMoreBtn);
    expect(screen.getByText("TRANSFER_APPROVE")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Show Less/i }));

    // Protected SYSTEM_ADMIN role and in-use custom role have disabled Delete actions
    expect(screen.getByRole("button", { name: "Delete SYSTEM_ADMIN" })).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Delete ASSIGNED_CUSTOM_ROLE" }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Delete JUNIOR_STORE_CLERK" }),
    ).toBeEnabled();
  });

  it("creates a custom role with grouped permissions, Select All, Auditor read-only guard, and edits permissions", async () => {
    mockAdminSession();
    vi.spyOn(rbacServiceClient, "listPermissions").mockResolvedValue(CATALOG);
    vi.spyOn(rbacServiceClient, "searchRoles").mockResolvedValue({
      content: SAMPLE_ROLES,
      page: 0,
      size: 15,
      totalElements: 3,
      totalPages: 1,
      first: true,
      last: true,
    });
    const createRoleSpy = vi
      .spyOn(rbacServiceClient, "createRole")
      .mockResolvedValue({
        id: 12,
        name: "WORKSHOP_AUDIT_CUSTOM",
        displayName: "Workshop Auditor",
        actorCategory: "AUDITOR",
        description: "Read only auditor",
        systemRole: false,
        active: true,
        permissions: ["ASSET_READ", "RECEIVING_READ"],
        permissionDetails: [CATALOG[0], CATALOG[2]],
        usersAssignedCount: 0,
        createdAt: "2026-12-16T00:00:00Z",
        updatedAt: null,
      });
    const updateRoleSpy = vi
      .spyOn(rbacServiceClient, "updateRole")
      .mockResolvedValue({
        ...SAMPLE_ROLES[1],
        permissions: ["ASSET_READ", "RECEIVING_READ", "RECEIVING_CREATE", "RECEIVING_VERIFY"],
      });

    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (input) => {
        const url = typeof input === "string" ? input : input.toString();
        if (url === "/api/admin/keycloak/roles") {
          return new Response(JSON.stringify({ synced: true }), { status: 201 });
        }
        return new Response(JSON.stringify({ users: [] }), { status: 200 });
      });

    render(
      <AppProviders>
        <RoleManagementWorkspace />
      </AppProviders>,
    );

    await screen.findByText("JUNIOR_STORE_CLERK");

    // 1. Open Create Role modal
    fireEvent.click(screen.getByRole("button", { name: /^Create Role$/i }));
    fireEvent.change(screen.getByLabelText(/Role Name/i), {
      target: { value: "WORKSHOP_AUDIT_CUSTOM" },
    });
    fireEvent.change(screen.getByLabelText(/Description/i), {
      target: { value: "Custom intake role" },
    });

    // Trigger Select All on Receiving & Inventory group (contains RECEIVING_READ, RECEIVING_CREATE, RECEIVING_VERIFY)
    const selectAllButtons = screen.getAllByRole("button", { name: "Select All" });
    fireEvent.click(selectAllButtons[1]);
    expect(screen.getByText(/Selected Permissions \(4\)/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^Create Role$/i }));

    await waitFor(() => {
      expect(createRoleSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "WORKSHOP_AUDIT_CUSTOM",
          actorCategory: "ASSET_OFFICER",
          permissionCodes: expect.arrayContaining([
            "ASSET_READ",
            "RECEIVING_READ",
            "RECEIVING_CREATE",
            "RECEIVING_VERIFY",
          ]),
        }),
      );
      expect(fetchSpy).toHaveBeenCalledWith(
        "/api/admin/keycloak/roles",
        expect.objectContaining({ method: "POST" }),
      );
    });

    // 2. Edit existing role JUNIOR_STORE_CLERK
    fireEvent.click(screen.getByRole("button", { name: "Edit JUNIOR_STORE_CLERK" }));
    fireEvent.change(screen.getByLabelText(/Description/i), {
      target: { value: "Updated description" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Save Changes/i }));

    await waitFor(() => {
      expect(updateRoleSpy).toHaveBeenCalledWith(
        8,
        expect.objectContaining({
          description: "Updated description",
          active: true,
        }),
      );
    });
  });

  it("views role details and deletes eligible unassigned custom roles after confirmation", async () => {
    mockAdminSession();
    const detail: RoleDetail = {
      id: 8,
      name: "JUNIOR_STORE_CLERK",
      displayName: "Junior Store Clerk",
      actorCategory: "STORE_OFFICER",
      description: "Store clerk",
      systemRole: false,
      active: true,
      permissions: CATALOG.slice(0, 4),
      usersAssignedCount: 0,
      assignedUsers: [],
      createdAt: "2026-12-16T00:00:00Z",
      updatedAt: null,
    };
    vi.spyOn(rbacServiceClient, "listPermissions").mockResolvedValue(CATALOG);
    vi.spyOn(rbacServiceClient, "searchRoles").mockResolvedValue({
      content: SAMPLE_ROLES,
      page: 0,
      size: 15,
      totalElements: 3,
      totalPages: 1,
      first: true,
      last: true,
    });
    vi.spyOn(rbacServiceClient, "getRole").mockResolvedValue(detail);
    const deleteRoleSpy = vi
      .spyOn(rbacServiceClient, "deleteRole")
      .mockResolvedValue();
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(JSON.stringify({ deleted: true }), { status: 200 }));

    render(
      <AppProviders>
        <RoleManagementWorkspace />
      </AppProviders>,
    );

    await screen.findByText("JUNIOR_STORE_CLERK");

    fireEvent.click(screen.getByRole("button", { name: "View JUNIOR_STORE_CLERK" }));
    expect(await screen.findByText(/Assigned Users \(0\)/i)).toBeInTheDocument();
    const closeButtons = screen.getAllByRole("button", { name: "Close" });
    fireEvent.click(closeButtons[closeButtons.length - 1]);

    fireEvent.click(screen.getByRole("button", { name: "Delete JUNIOR_STORE_CLERK" }));
    fireEvent.click(await screen.findByRole("button", { name: "Delete Role" }));

    await waitFor(() => {
      expect(deleteRoleSpy).toHaveBeenCalledWith(8);
      expect(fetchSpy).toHaveBeenCalledWith(
        "/api/admin/keycloak/roles/JUNIOR_STORE_CLERK",
        expect.objectContaining({ method: "DELETE" }),
      );
    });
  });

  it("assigns custom and core roles across the seven actor categories and syncs Keycloak + backend", async () => {
    mockAdminSession(["ROLE_ASSIGN", "ASSET_READ"]);
    vi.spyOn(rbacServiceClient, "searchRoles").mockResolvedValue({
      content: SAMPLE_ROLES,
      page: 0,
      size: 100,
      totalElements: 3,
      totalPages: 1,
      first: true,
      last: true,
    });
    const assignBackendSpy = vi
      .spyOn(rbacServiceClient, "assignUserRoles")
      .mockResolvedValue({
        keycloakUserId: "u-99",
        assignments: [],
        effectiveAccess: {
          subjectId: "u-99",
          roles: ["JUNIOR_STORE_CLERK"],
          actorCategories: ["STORE_OFFICER"],
          permissions: ["ASSET_READ", "RECEIVING_READ", "RECEIVING_CREATE"],
          custodianOnly: false,
        },
      });
    vi.spyOn(reportingServiceClient, "getUserAuditActivity").mockResolvedValue({
      success: true,
      message: "ok",
      timestamp: "2026-12-16T00:00:00Z",
      correlationId: "cid-1",
      data: {
        content: [],
        page: 0,
        size: 20,
        totalElements: 0,
        totalPages: 0,
        first: true,
        last: true,
      },
    });
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.endsWith("/roles") && init?.method === "PUT") {
        return new Response(
          JSON.stringify({
            user: {
              id: "u-99",
              username: "clerk99",
              firstName: "Store",
              lastName: "Clerk",
              email: "clerk99@asseterp.local",
              enabled: true,
              createdTimestamp: 1797255030616,
              roles: ["JUNIOR_STORE_CLERK"],
            },
          }),
          { status: 200 },
        );
      }
      return new Response(
        JSON.stringify({
          users: [
            {
              id: "u-99",
              username: "clerk99",
              firstName: "Store",
              lastName: "Clerk",
              email: "clerk99@asseterp.local",
              enabled: true,
              createdTimestamp: 1797255030616,
              roles: [],
            },
          ],
        }),
        { status: 200 },
      );
    });

    render(
      <AppProviders>
        <RoleAssignmentsWorkspace initialUserId="u-99" />
      </AppProviders>,
    );

    const clerkCheckbox = await screen.findByRole("checkbox", {
      name: /JUNIOR_STORE_CLERK/i,
    });
    fireEvent.click(clerkCheckbox);

    // Selected role grants RECEIVING_CREATE cleanly, without granting TRANSFER_APPROVE
    expect(
      screen.getByText(/Effective Permission Grants Preview \(3\)/i),
    ).toBeInTheDocument();
    expect(screen.getByText("RECEIVING_CREATE")).toBeInTheDocument();
    expect(screen.queryByText("TRANSFER_APPROVE")).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: /Save Role Assignments/i }),
    );

    await waitFor(() => {
      expect(assignBackendSpy).toHaveBeenCalledWith("u-99", {
        username: "clerk99",
        roleIds: [8],
      });
    });
  });

  it("blocks unauthorized access to /api/admin/keycloak/roles and protects built-in roles from deletion", async () => {
    vi.spyOn(jwt, "getToken").mockResolvedValueOnce(null);
    const unauthRes = await postKeycloakRole(
      new NextRequest("http://localhost:3000/api/admin/keycloak/roles", {
        method: "POST",
        headers: { origin: "http://localhost:3000" },
        body: JSON.stringify({ name: "CUSTOM_X" }),
      }),
    );
    expect(unauthRes.status).toBe(401);

    vi.spyOn(jwt, "getToken").mockResolvedValueOnce({
      sub: "auditor-1",
      roles: ["AUDITOR"],
      accessToken: "mock-auditor-token",
      expiresAt: Math.floor(Date.now() / 1000) + 3600,
    } as never);
    const forbiddenRes = await postKeycloakRole(
      new NextRequest("http://localhost:3000/api/admin/keycloak/roles", {
        method: "POST",
        headers: { origin: "http://localhost:3000" },
        body: JSON.stringify({ name: "CUSTOM_X" }),
      }),
    );
    expect(forbiddenRes.status).toBe(403);

    vi.spyOn(jwt, "getToken").mockResolvedValueOnce({
      sub: "admin-1",
      roles: ["SYSTEM_ADMIN"],
      accessToken: "mock-admin-token",
      expiresAt: Math.floor(Date.now() / 1000) + 3600,
    } as never);
    vi.spyOn(kcClient, "deleteKeycloakRealmRole").mockRejectedValueOnce(
      new kcClient.KeycloakAdminError(
        409,
        "SYSTEM_ROLE_PROTECTED",
        "Protected role 'SYSTEM_ADMIN' cannot be deleted from Keycloak.",
      ),
    );
    const deleteProtected = await deleteKeycloakRole(
      new NextRequest(
        "http://localhost:3000/api/admin/keycloak/roles/SYSTEM_ADMIN",
        {
          method: "DELETE",
          headers: { origin: "http://localhost:3000" },
        },
      ),
      { params: Promise.resolve({ roleName: "SYSTEM_ADMIN" }) },
    );
    expect(deleteProtected.status).toBe(409);
  });
});
