import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextRequest } from "next/server";
import * as jwt from "next-auth/jwt";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getSystemInfo } from "@/app/api/admin/system-info/route";
import { PUT as putKeycloakUserRoles } from "@/app/api/admin/keycloak/users/[userId]/roles/route";
import { AuditOversightExplorer } from "@/features/admin-reference/audit-oversight";
import { ClassificationsWorkspace } from "@/features/admin-reference/classifications-workspace";
import { DepartmentsWorkspace } from "@/features/admin-reference/departments-workspace";
import { EmployeesWorkspace } from "@/features/admin-reference/employees-workspace";
import { RoleAssignmentsWorkspace } from "@/features/admin-reference/role-assignments-workspace";
import { RoleManagementWorkspace } from "@/features/admin-reference/role-management-workspace";
import { SystemInfoWorkspace } from "@/features/admin-reference/system-info-workspace";
import { CustodianRequestsWorkspace } from "@/features/custodian/custodian-requests-workspace";
import * as authHook from "@/features/authentication/hooks/use-auth";
import { assetServiceClient } from "@/services/asset-service";
import { maintenanceServiceClient } from "@/services/maintenance-service";
import { rbacServiceClient } from "@/services/rbac-service";
import { reportingServiceClient } from "@/services/reporting-service";
import { APPLICATION_ROLES } from "@/shared/constants/roles";
import { AppProviders } from "@/shared/providers/AppProviders";

function mockAdminAuth(refreshSession = vi.fn(async () => null)) {
  vi.spyOn(authHook, "useAuth").mockReturnValue({
    user: {
      id: "admin-sub-1",
      name: "System Admin",
      username: "sysadmin",
      email: "admin@asseterp.local",
      roles: ["SYSTEM_ADMIN"],
    },
    roles: ["SYSTEM_ADMIN"],
    status: "authenticated",
    isAuthenticated: true,
    isLoading: false,
    isSessionExpired: false,
    refreshSession,
    defaultDashboardRoute: "/admin",
  });
}

describe("P0 System Administration Workspace", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("creates and updates departments via assetServiceClient", async () => {
    mockAdminAuth();
    vi.spyOn(assetServiceClient, "listDepartments").mockResolvedValue({
      success: true,
      message: "ok",
      timestamp: "2026-12-15T00:00:00Z",
      correlationId: "cid-1",
      data: {
        content: [
          {
            id: 1,
            code: "ICT",
            name: "Information Technology",
            description: "Core infrastructure",
            active: true,
            version: 1,
            createdAt: "2026-01-01T00:00:00Z",
            updatedAt: "2026-01-01T00:00:00Z",
          },
        ],
        page: 0,
        size: 15,
        totalElements: 1,
        totalPages: 1,
        first: true,
        last: true,
      },
    });
    const createDeptSpy = vi
      .spyOn(assetServiceClient, "createDepartment")
      .mockResolvedValue({
        success: true,
        message: "Created",
        timestamp: "2026-12-15T00:00:00Z",
        correlationId: "cid-2",
        data: {
          id: 2,
          code: "HR",
          name: "Human Resources",
          description: "People Ops",
          active: true,
          version: 1,
          createdAt: "2026-12-15T00:00:00Z",
          updatedAt: "2026-12-15T00:00:00Z",
        },
      });

    render(
      <AppProviders>
        <DepartmentsWorkspace />
      </AppProviders>,
    );

    expect(await screen.findByText("Information Technology")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Department Code/i), {
      target: { value: "hr" },
    });
    fireEvent.change(screen.getByLabelText(/Department Name/i), {
      target: { value: "Human Resources" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /Register Department/i }),
    );

    await waitFor(() => {
      expect(createDeptSpy).toHaveBeenCalledWith({
        code: "HR",
        name: "Human Resources",
        description: undefined,
      });
    });
  });

  it("lists and edits employees without rendering a separate Register Employee form", async () => {
    mockAdminAuth();
    vi.spyOn(assetServiceClient, "listDepartments").mockResolvedValue({
      success: true,
      message: "ok",
      timestamp: "2026-12-15T00:00:00Z",
      correlationId: "cid-1",
      data: {
        content: [
          {
            id: 1,
            code: "ERRT445",
            name: "Engineering Ops",
            description: null,
            active: true,
            version: 1,
            createdAt: "2026-12-15T00:00:00Z",
            updatedAt: "2026-12-15T00:00:00Z",
          },
        ],
        page: 0,
        size: 100,
        totalElements: 1,
        totalPages: 1,
        first: true,
        last: true,
      },
    });
    vi.spyOn(assetServiceClient, "listAssignments").mockResolvedValue({
      success: true,
      message: "ok",
      timestamp: "2026-12-15T00:00:00Z",
      correlationId: "cid-1",
      data: {
        content: [],
        page: 0,
        size: 100,
        totalElements: 0,
        totalPages: 0,
        first: true,
        last: true,
      },
    });
    vi.spyOn(assetServiceClient, "listEmployees").mockResolvedValue({
      success: true,
      message: "ok",
      timestamp: "2026-12-15T00:00:00Z",
      correlationId: "cid-1",
      data: {
        content: [
          {
            id: 10,
            employeeCode: "EMP-001",
            fullName: "Abdurehman Seid",
            email: "abdurehmanseid856@gmail.com",
            phone: null,
            jobTitle: "System Administrator",
            departmentId: 1,
            departmentCode: "ERRT445",
            departmentName: "Engineering Ops",
            keycloakUserId: "admin-sub-1",
            active: true,
            version: 1,
            createdAt: "2026-12-15T00:00:00Z",
            updatedAt: "2026-12-15T00:00:00Z",
          },
        ],
        page: 0,
        size: 15,
        totalElements: 1,
        totalPages: 1,
        first: true,
        last: true,
      },
    });
    const updateEmpSpy = vi
      .spyOn(assetServiceClient, "updateEmployee")
      .mockResolvedValue({
        success: true,
        message: "Updated",
        timestamp: "2026-12-15T00:00:00Z",
        correlationId: "cid-2",
        data: {
          id: 10,
          employeeCode: "EMP-001",
          fullName: "Abdurehman Seid Updated",
          email: "abdurehmanseid856@gmail.com",
          phone: null,
          jobTitle: "System Administrator",
          departmentId: 1,
          departmentCode: "ERRT445",
          departmentName: "Engineering Ops",
          keycloakUserId: "admin-sub-1",
          active: true,
          version: 2,
          createdAt: "2026-12-15T00:00:00Z",
          updatedAt: "2026-12-15T00:00:00Z",
        },
      });

    render(
      <AppProviders>
        <EmployeesWorkspace />
      </AppProviders>,
    );

    expect(await screen.findByText("Abdurehman Seid")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Register Employee/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Add via User Accounts/i }),
    ).toHaveAttribute("href", "/admin/users");

    fireEvent.click(screen.getByRole("button", { name: /^Edit$/i }));
    fireEvent.change(screen.getByLabelText(/Full Name/i), {
      target: { value: "Abdurehman Seid Updated" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /Update Employee/i }),
    );

    await waitFor(() => {
      expect(updateEmpSpy).toHaveBeenCalledWith(10, {
        fullName: "Abdurehman Seid Updated",
        email: "abdurehmanseid856@gmail.com",
        phone: undefined,
        jobTitle: "System Administrator",
        departmentId: 1,
        keycloakUserId: "admin-sub-1",
      });
    });
  });

  it("creates asset classifications via assetServiceClient", async () => {
    mockAdminAuth();
    vi.spyOn(assetServiceClient, "listCategories").mockResolvedValue({
      success: true,
      message: "ok",
      timestamp: "2026-12-15T00:00:00Z",
      correlationId: "cid-1",
      data: {
        content: [],
        page: 0,
        size: 15,
        totalElements: 0,
        totalPages: 0,
        first: true,
        last: true,
      },
    });
    const createCatSpy = vi
      .spyOn(assetServiceClient, "createCategory")
      .mockResolvedValue({
        success: true,
        message: "Created",
        timestamp: "2026-12-15T00:00:00Z",
        correlationId: "cid-2",
        data: {
          id: 10,
          code: "VEH",
          name: "Vehicles",
          description: null,
          active: true,
          version: 1,
          createdAt: "2026-12-15T00:00:00Z",
          updatedAt: "2026-12-15T00:00:00Z",
        },
      });

    render(
      <AppProviders>
        <ClassificationsWorkspace />
      </AppProviders>,
    );

    fireEvent.change(screen.getByLabelText(/Classification Code/i), {
      target: { value: "veh" },
    });
    fireEvent.change(screen.getByLabelText(/Classification Name/i), {
      target: { value: "Vehicles" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /Create Classification/i }),
    );

    await waitFor(() => {
      expect(createCatSpy).toHaveBeenCalledWith({
        code: "VEH",
        name: "Vehicles",
        description: undefined,
        categoryType: "HARDWARE",
      });
    });
  });

  it("displays all seven Asset-ERP realm roles and supports session refresh on role assignments", async () => {
    const refreshMock = vi.fn(async () => null);
    mockAdminAuth(refreshMock);
    vi.spyOn(rbacServiceClient, "listPermissions").mockResolvedValue([]);
    vi.spyOn(rbacServiceClient, "searchRoles").mockResolvedValue({
      content: APPLICATION_ROLES.map((role, idx) => ({
        id: idx + 1,
        name: role,
        displayName: role,
        actorCategory: role,
        description: `${role} baseline role`,
        systemRole: true,
        active: true,
        permissions: ["ASSET_READ"],
        permissionDetails: [],
        usersAssignedCount: 0,
        createdAt: "2026-12-16T00:00:00Z",
        updatedAt: null,
      })),
      page: 0,
      size: 15,
      totalElements: 7,
      totalPages: 1,
      first: true,
      last: true,
    });
    vi.spyOn(reportingServiceClient, "getUserAuditActivity").mockResolvedValue({
      success: true,
      message: "ok",
      timestamp: "2026-12-15T00:00:00Z",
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

    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ users: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    render(
      <AppProviders>
        <RoleManagementWorkspace />
        <RoleAssignmentsWorkspace />
      </AppProviders>,
    );

    expect(await screen.findByText("STORE_OFFICER baseline role")).toBeInTheDocument();
    for (const role of APPLICATION_ROLES) {
      expect(screen.getAllByText(new RegExp(role)).length).toBeGreaterThan(0);
    }

    fireEvent.click(
      screen.getByRole("button", { name: /Refresh Session/i }),
    );
    await waitFor(() => {
      expect(refreshMock).toHaveBeenCalledTimes(1);
    });
  });

  it("renders read-only Audit Logs with event detail inspection and zero mutation buttons", async () => {
    mockAdminAuth();
    vi.spyOn(reportingServiceClient, "listAuditLogs").mockResolvedValue({
      success: true,
      message: "ok",
      timestamp: "2026-12-15T00:00:00Z",
      correlationId: "cid-1",
      data: {
        content: [
          {
            id: 99,
            eventId: "evt-99",
            serviceName: "asset-service",
            entityType: "DEPARTMENT",
            entityId: "1",
            action: "CREATE_DEPARTMENT",
            performedBySubjectId: "admin-sub-1",
            eventTimestamp: "2026-12-15T01:00:00Z",
            correlationId: "corr-99",
            result: "SUCCESS",
            details: { code: "ICT" },
          },
        ],
        page: 0,
        size: 20,
        totalElements: 1,
        totalPages: 1,
        first: true,
        last: true,
      },
    });

    render(
      <AppProviders>
        <AuditOversightExplorer />
      </AppProviders>,
    );

    const inspectBtn = await screen.findByRole("button", { name: "Inspect" });
    fireEvent.click(inspectBtn);

    expect(
      await screen.findByText(/Audit Event #99 · CREATE_DEPARTMENT/),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /delete|edit|modify/i }),
    ).not.toBeInTheDocument();
  });

  it("enforces authentication and SYSTEM_ADMIN authorization on /api/admin/system-info and renders service health cards", async () => {
    // 1. 401 when unauthenticated
    vi.spyOn(jwt, "getToken").mockResolvedValueOnce(null);
    const unauthRes = await getSystemInfo(
      new NextRequest("http://localhost:3000/api/admin/system-info"),
    );
    expect(unauthRes.status).toBe(401);

    // 2. 403 when missing SYSTEM_ADMIN
    vi.spyOn(jwt, "getToken").mockResolvedValueOnce({
      sub: "store-1",
      roles: ["STORE_OFFICER"],
      accessToken: "mock-store-token",
      expiresAt: Math.floor(Date.now() / 1000) + 3600,
    } as never);
    const forbiddenRes = await getSystemInfo(
      new NextRequest("http://localhost:3000/api/admin/system-info"),
    );
    expect(forbiddenRes.status).toBe(403);

    // 3. Render SystemInfoWorkspace health cards
    mockAdminAuth();
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          applicationName: "Assetra Web Platform",
          frontendVersion: "0.1.0",
          keycloakRealm: "asset-erp",
          checkedAt: "2026-12-15T12:00:00Z",
          services: [
            {
              id: "api-gateway",
              name: "API Gateway",
              status: "UP",
              statusCode: 200,
              responseTimeMs: 12,
              version: "1.0.0",
              databaseStatus: null,
              detail: "Actuator reports status=UP.",
            },
            {
              id: "asset-service",
              name: "Asset Service",
              status: "UNAVAILABLE",
              statusCode: null,
              responseTimeMs: 3000,
              version: null,
              databaseStatus: null,
              detail: "Health endpoint unreachable or timed out.",
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    render(
      <AppProviders>
        <SystemInfoWorkspace />
      </AppProviders>,
    );

    expect(await screen.findByText("API Gateway")).toBeInTheDocument();
    expect(screen.getByText("Asset Service")).toBeInTheDocument();
    expect(screen.getByText("1 / 2 Healthy")).toBeInTheDocument();
  });

  it("assigns and removes actor roles via /api/admin/keycloak/users/[userId]/roles and enforces SYSTEM_ADMIN auth", async () => {
    vi.spyOn(jwt, "getToken").mockResolvedValueOnce(null);
    const unauthRolesRes = await putKeycloakUserRoles(
      new NextRequest("http://localhost:3000/api/admin/keycloak/users/u-2/roles", {
        method: "PUT",
        headers: { origin: "http://localhost:3000" },
        body: JSON.stringify({ roles: ["STORE_OFFICER"] }),
      }),
      { params: Promise.resolve({ userId: "u-2" }) },
    );
    expect(unauthRolesRes.status).toBe(401);

    vi.spyOn(jwt, "getToken").mockResolvedValueOnce({
      sub: "cust-1",
      roles: ["DEPARTMENT_CUSTODIAN"],
      accessToken: "mock-cust-token",
      expiresAt: Math.floor(Date.now() / 1000) + 3600,
    } as never);
    const forbiddenRolesRes = await putKeycloakUserRoles(
      new NextRequest("http://localhost:3000/api/admin/keycloak/users/u-2/roles", {
        method: "PUT",
        headers: { origin: "http://localhost:3000" },
        body: JSON.stringify({ roles: ["STORE_OFFICER"] }),
      }),
      { params: Promise.resolve({ userId: "u-2" }) },
    );
    expect(forbiddenRolesRes.status).toBe(403);

    mockAdminAuth();
    vi.spyOn(reportingServiceClient, "getUserAuditActivity").mockResolvedValue({
      success: true,
      message: "ok",
      timestamp: "2026-12-15T00:00:00Z",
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

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.endsWith("/roles") && init?.method === "PUT") {
        return new Response(
          JSON.stringify({
            user: {
              id: "u-2",
              username: "store.actor",
              firstName: "Store",
              lastName: "Actor",
              email: "store@asseterp.com",
              enabled: true,
              createdTimestamp: 1797255030616,
              roles: ["STORE_OFFICER", "DEPARTMENT_CUSTODIAN"],
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response(
        JSON.stringify({
          users: [
            {
              id: "u-2",
              username: "store.actor",
              firstName: "Store",
              lastName: "Actor",
              email: "store@asseterp.com",
              enabled: true,
              createdTimestamp: 1797255030616,
              roles: ["STORE_OFFICER"],
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    });

    render(
      <AppProviders>
        <RoleAssignmentsWorkspace initialUserId="u-2" />
      </AppProviders>,
    );

    const custodianCheckbox = await screen.findByRole("checkbox", {
      name: /DEPARTMENT_CUSTODIAN/i,
    });
    expect(custodianCheckbox).toHaveAttribute("aria-checked", "false");
    fireEvent.click(custodianCheckbox);
    expect(custodianCheckbox).toHaveAttribute("aria-checked", "true");

    fireEvent.click(
      screen.getByRole("button", { name: /Save Role Assignments/i }),
    );

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        "/api/admin/keycloak/users/u-2/roles",
        expect.objectContaining({
          method: "PUT",
          body: JSON.stringify({
            roles: ["STORE_OFFICER", "DEPARTMENT_CUSTODIAN"],
          }),
        }),
      );
    });
  });

  it("submits maintenance issues for eligible custody assets and excludes PENDING_DISPOSAL assets", async () => {
    vi.spyOn(authHook, "useAuth").mockReturnValue({
      user: {
        id: "cust-sub-1",
        name: "Custodian User",
        username: "custodian1",
        email: "cust1@asseterp.local",
        roles: ["DEPARTMENT_CUSTODIAN"],
      },
      roles: ["DEPARTMENT_CUSTODIAN"],
      status: "authenticated",
      isAuthenticated: true,
      isLoading: false,
      isSessionExpired: false,
      refreshSession: vi.fn(async () => null),
      defaultDashboardRoute: "/custodian",
    });

    vi.spyOn(assetServiceClient, "listAssets").mockResolvedValue({
      success: true,
      message: "ok",
      timestamp: "2026-12-15T00:00:00Z",
      correlationId: "cid-1",
      data: {
        content: [
          {
            id: 50,
            assetTag: "AST-ELIGIBLE-50",
            name: "Eligible Printer",
            description: null,
            categoryId: 1,
            categoryCode: "IT",
            categoryName: "IT Equipment",
            receivedItemId: 1,
            serialNumber: "SN-50",
            model: "LaserJet",
            manufacturer: "HP",
            acquisitionDate: "2026-12-01",
            acquisitionCost: 500,
            currencyCode: "USD",
            status: "ASSIGNED",
            currentCondition: "POOR",
            location: "Room 101",
            notes: null,
            currentDepartmentId: 1,
            currentDepartmentCode: "ERRT445",
            currentCustodianSubjectId: "cust-sub-1",
            version: 1,
            createdAt: "2026-12-01T00:00:00Z",
            updatedAt: "2026-12-01T00:00:00Z",
          },
          {
            id: 51,
            assetTag: "AST-DISPOSAL-51",
            name: "Pending Disposal Monitor",
            description: null,
            categoryId: 1,
            categoryCode: "IT",
            categoryName: "IT Equipment",
            receivedItemId: 2,
            serialNumber: "SN-51",
            model: "OldLCD",
            manufacturer: "Dell",
            acquisitionDate: "2026-12-01",
            acquisitionCost: 100,
            currencyCode: "USD",
            status: "PENDING_DISPOSAL",
            currentCondition: "DAMAGED",
            location: "Store",
            notes: null,
            currentDepartmentId: 1,
            currentDepartmentCode: "ERRT445",
            currentCustodianSubjectId: "cust-sub-1",
            version: 1,
            createdAt: "2026-12-01T00:00:00Z",
            updatedAt: "2026-12-01T00:00:00Z",
          },
        ],
        page: 0,
        size: 60,
        totalElements: 2,
        totalPages: 1,
        first: true,
        last: true,
      },
    });
    vi.spyOn(assetServiceClient, "listMyPendingAssignments").mockResolvedValue({
      success: true,
      message: "ok",
      timestamp: "2026-12-15T00:00:00Z",
      correlationId: "cid-1",
      data: [],
    });
    vi.spyOn(assetServiceClient, "listDepartments").mockResolvedValue({
      success: true,
      message: "ok",
      timestamp: "2026-12-15T00:00:00Z",
      correlationId: "cid-1",
      data: {
        content: [],
        page: 0,
        size: 100,
        totalElements: 0,
        totalPages: 0,
        first: true,
        last: true,
      },
    });
    vi.spyOn(assetServiceClient, "listTransfers").mockResolvedValue({
      success: true,
      message: "ok",
      timestamp: "2026-12-15T00:00:00Z",
      correlationId: "cid-1",
      data: {
        content: [],
        page: 0,
        size: 30,
        totalElements: 0,
        totalPages: 0,
        first: true,
        last: true,
      },
    });
    vi.spyOn(maintenanceServiceClient, "listRequests").mockResolvedValue({
      success: true,
      message: "ok",
      timestamp: "2026-12-15T00:00:00Z",
      correlationId: "cid-1",
      data: {
        content: [],
        page: 0,
        size: 50,
        totalElements: 0,
        totalPages: 0,
        first: true,
        last: true,
      },
    });
    const createReqSpy = vi
      .spyOn(maintenanceServiceClient, "createRequest")
      .mockResolvedValue({
        success: true,
        message: "Created",
        timestamp: "2026-12-15T00:00:00Z",
        correlationId: "cid-2",
        data: {
          id: 901,
          requestReference: "MNT-TEST0901",
          assetId: 50,
          assetTagSnapshot: "AST-ELIGIBLE-50",
          requestedBySubjectId: "cust-sub-1",
          requestDate: "2026-12-15T12:00:00Z",
          problemDescription: "Fuser roller jams on every page",
          priority: "MEDIUM",
          majorMaintenance: false,
          status: "REQUESTED",
          assignedTechnicianSubjectId: null,
          completedAt: null,
          completionNotes: null,
          totalMaterialCost: 0,
          version: 1,
          createdAt: "2026-12-15T12:00:00Z",
        },
      });

    render(
      <AppProviders>
        <CustodianRequestsWorkspace initialAssetId="51" />
      </AppProviders>,
    );

    expect(
      await screen.findByText(/Asset AST-DISPOSAL-51 cannot open a new issue/i),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Problem Description/i), {
      target: { value: "Fuser roller jams on every page" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /Submit Request/i }),
    );

    await waitFor(() => {
      expect(createReqSpy).toHaveBeenCalledWith({
        assetId: 50,
        problemDescription: "Fuser roller jams on every page",
        priority: "MEDIUM",
        majorMaintenance: false,
      });
    });
  });
});
