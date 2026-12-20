import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DepartmentsWorkspace } from "@/features/admin-reference/departments-workspace";
import { UserAccountsWorkspace } from "@/features/admin-reference/user-accounts-workspace";
import { AssignmentsWorkspace } from "@/features/asset-assignment/assignments-workspace";
import { AssetRegisterTable } from "@/features/asset-management/components/asset-register-table";
import * as authHook from "@/features/authentication/hooks/use-auth";
import { CustodianDashboard } from "@/features/dashboards/custodian/custodian-dashboard";
import { assetServiceClient } from "@/services/asset-service";
import { maintenanceServiceClient } from "@/services/maintenance-service";
import { AppProviders } from "@/shared/providers/AppProviders";

function mockRoleAuth(
  role: "SYSTEM_ADMIN" | "ASSET_OFFICER" | "DEPARTMENT_CUSTODIAN",
  id = "user-1",
) {
  vi.spyOn(authHook, "useAuth").mockReturnValue({
    user: {
      id,
      name: `${role} User`,
      username: role.toLowerCase(),
      email: `${role.toLowerCase()}@asseterp.local`,
      roles: [role],
    },
    roles: [role],
    status: "authenticated",
    isAuthenticated: true,
    isLoading: false,
    isSessionExpired: false,
    refreshSession: vi.fn(async () => null),
    defaultDashboardRoute:
      role === "SYSTEM_ADMIN"
        ? "/workspaces"
        : role === "ASSET_OFFICER"
          ? "/assets"
          : "/custodian",
  });
}

function emptyPage<T>(content: T[] = []) {
  return {
    success: true,
    message: "ok",
    timestamp: "2026-12-20T00:00:00Z",
    correlationId: "cid",
    data: {
      content,
      page: 0,
      size: 10,
      totalElements: content.length,
      totalPages: 1,
      first: true,
      last: true,
    },
  };
}

describe("User Account, Department, and Custodian Management Integration", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("displays department custodian summary and activates inactive departments", async () => {
    mockRoleAuth("SYSTEM_ADMIN", "admin-sub");
    vi.spyOn(assetServiceClient, "listDepartments").mockResolvedValue(
      emptyPage([
        {
          id: 10,
          code: "CS",
          name: "Computer Science",
          description: "CS Dept",
          active: true,
          version: 0,
          createdAt: "2026-12-01T00:00:00Z",
          updatedAt: "2026-12-01T00:00:00Z",
        },
        {
          id: 11,
          code: "ARCH",
          name: "Architecture",
          description: "Archived",
          active: false,
          version: 1,
          createdAt: "2026-12-01T00:00:00Z",
          updatedAt: "2026-12-01T00:00:00Z",
        },
      ]),
    );
    vi.spyOn(assetServiceClient, "listAssignments").mockResolvedValue(emptyPage([]));
    const summarySpy = vi
      .spyOn(assetServiceClient, "getDepartmentSummary")
      .mockResolvedValue({
        success: true,
        message: "ok",
        timestamp: "2026-12-20T00:00:00Z",
        correlationId: "cid",
        data: {
          department: {
            id: 10,
            code: "CS",
            name: "Computer Science",
            description: "CS Dept",
            active: true,
            version: 0,
            createdAt: "2026-12-01T00:00:00Z",
            updatedAt: "2026-12-01T00:00:00Z",
          },
          activeCustodianCount: 3,
          totalEmployeeCount: 3,
          activeAssignedAssetCount: 10,
          pendingConfirmationAssetCount: 0,
          totalAssignmentHistoryCount: 10,
          custodians: [
            {
              employeeId: 1,
              employeeCode: "EMP-ABE",
              fullName: "Abebe Bekele",
              email: "abebe@univ.edu",
              phone: null,
              jobTitle: "Department Custodian",
              keycloakUserId: "abebe-sub",
              departmentId: 10,
              departmentCode: "CS",
              departmentName: "Computer Science",
              departmentActive: true,
              active: true,
              accountStatus: "ACTIVE",
              roles: ["DEPARTMENT_CUSTODIAN"],
              activeAssignedAssetCount: 5,
              pendingConfirmationAssetCount: 0,
            },
          ],
        },
      });
    const activateSpy = vi
      .spyOn(assetServiceClient, "activateDepartment")
      .mockResolvedValue({
        success: true,
        message: "activated",
        timestamp: "2026-12-20T00:00:00Z",
        correlationId: "cid",
        data: {
          id: 11,
          code: "ARCH",
          name: "Architecture",
          description: "Archived",
          active: true,
          version: 2,
          createdAt: "2026-12-01T00:00:00Z",
          updatedAt: "2026-12-20T00:00:00Z",
        },
      });

    render(
      <AppProviders>
        <DepartmentsWorkspace />
      </AppProviders>,
    );

    expect(await screen.findByText("Computer Science")).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: /Details/i })[0]);

    await waitFor(() => expect(summarySpy).toHaveBeenCalledWith(10));
    expect(await screen.findByText("Abebe Bekele")).toBeInTheDocument();
    expect(screen.getByText("Active Custodians")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^Activate$/i }));
    const confirmBtn = await screen.findByRole("button", { name: /^Activate$/i });
    fireEvent.click(confirmBtn);
    await waitFor(() => expect(activateSpy).toHaveBeenCalledWith(11));
  });

  it("enforces department selection on custodian creation and renders User Accounts table with department & role data", async () => {
    mockRoleAuth("SYSTEM_ADMIN", "admin-sub");
    vi.spyOn(assetServiceClient, "listDepartments").mockResolvedValue(
      emptyPage([
        {
          id: 10,
          code: "CS",
          name: "Computer Science",
          description: "CS Dept",
          active: true,
          version: 0,
          createdAt: "2026-12-01T00:00:00Z",
          updatedAt: "2026-12-01T00:00:00Z",
        },
        {
          id: 12,
          code: "OLD",
          name: "Inactive Unit",
          description: "Old",
          active: false,
          version: 1,
          createdAt: "2026-12-01T00:00:00Z",
          updatedAt: "2026-12-01T00:00:00Z",
        },
      ]),
    );
    vi.spyOn(assetServiceClient, "listUserDirectory").mockResolvedValue({
      success: true,
      message: "ok",
      timestamp: "2026-12-20T00:00:00Z",
      correlationId: "cid",
      data: [
        {
          keycloakUserId: "hana-sub",
          userAccountId: 1,
          employeeId: 1,
          employeeCode: "USR-HANA",
          username: "hana",
          fullName: "Hana Tadesse",
          email: "hana@univ.edu",
          departmentId: 10,
          departmentCode: "CS",
          departmentName: "Computer Science",
          departmentActive: true,
          accountStatus: "ACTIVE",
          roles: ["DEPARTMENT_CUSTODIAN"],
          activeAssignedAssetCount: 3,
          pendingConfirmationAssetCount: 0,
        },
      ],
    });
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          users: [
            {
              id: "hana-sub",
              username: "hana",
              firstName: "Hana",
              lastName: "Tadesse",
              email: "hana@univ.edu",
              enabled: true,
              createdTimestamp: null,
              roles: ["DEPARTMENT_CUSTODIAN"],
            },
          ],
        }),
      } as Response);

    const assocSpy = vi
      .spyOn(assetServiceClient, "updateUserDepartmentAssociation")
      .mockResolvedValue({
        success: true,
        message: "ok",
        timestamp: "2026-12-20T00:00:00Z",
        correlationId: "cid",
        data: {
          keycloakUserId: "abebe-sub",
          userAccountId: 2,
          employeeId: 2,
          employeeCode: "USR-ABEBE",
          username: "abebe",
          fullName: "Abebe Bekele",
          email: "abebe@univ.edu",
          departmentId: 10,
          departmentCode: "CS",
          departmentName: "Computer Science",
          departmentActive: true,
          accountStatus: "ACTIVE",
          roles: ["DEPARTMENT_CUSTODIAN"],
          activeAssignedAssetCount: 0,
          pendingConfirmationAssetCount: 0,
        },
      });

    render(
      <AppProviders>
        <UserAccountsWorkspace />
      </AppProviders>,
    );

    expect(await screen.findByText("Hana Tadesse")).toBeInTheDocument();
    expect(screen.getByText("USR-HANA")).toBeInTheDocument();
    expect(screen.getByText("CS — Computer Science")).toBeInTheDocument();

    // Creating a DEPARTMENT_CUSTODIAN without selecting a department blocks submission
    fireEvent.change(screen.getByLabelText(/Username/i), {
      target: { value: "abebe" },
    });
    fireEvent.change(screen.getByLabelText(/Initial Password/i), {
      target: { value: "Secret123!" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /Create User Account/i }),
    );
    expect(
      await screen.findByText(
        /Selecting an active department is required when assigning the DEPARTMENT_CUSTODIAN role/i,
      ),
    ).toBeInTheDocument();
    expect(assocSpy).not.toHaveBeenCalled();

    // Switching role to non-custodian (STORE_OFFICER) allows user creation without department
    fireEvent.click(
      screen.getByRole("button", { name: "DEPARTMENT_CUSTODIAN" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "STORE_OFFICER" }));

    fetchSpy.mockResolvedValueOnce({
      ok: true,
      status: 201,
      json: async () => ({
        user: {
          id: "store-sub",
          username: "abebe",
          firstName: "Abebe",
          lastName: null,
          email: null,
          enabled: true,
          createdTimestamp: null,
          roles: ["STORE_OFFICER"],
        },
      }),
    } as Response);

    fireEvent.click(
      screen.getByRole("button", { name: /Create User Account/i }),
    );
    await waitFor(() =>
      expect(assocSpy).toHaveBeenCalledWith(
        "store-sub",
        expect.objectContaining({
          departmentId: null,
          roleNames: ["STORE_OFFICER"],
        }),
      ),
    );

    // Edit user panel opens for Hana
    fireEvent.click(screen.getByRole("button", { name: /^Edit$/i }));
    expect(
      await screen.findByText(/Edit User Account · @hana/i),
    ).toBeInTheDocument();
  });

  it("loads department-filtered custodians on AssignmentsWorkspace and scopes custodian assets", async () => {
    mockRoleAuth("ASSET_OFFICER", "officer-1");
    vi.spyOn(assetServiceClient, "listAssignments").mockResolvedValue(emptyPage([]));
    vi.spyOn(assetServiceClient, "listAssets").mockResolvedValue(
      emptyPage([
        {
          id: 101,
          assetTag: "AST-CS-01",
          name: "CS Desktop",
          description: null,
          categoryId: 1,
          categoryCode: "IT",
          categoryName: "IT",
          receivedItemId: 1,
          serialNumber: null,
          model: null,
          manufacturer: null,
          acquisitionDate: null,
          acquisitionCost: null,
          currencyCode: "USD",
          status: "AVAILABLE",
          currentCondition: "NEW",
          location: null,
          notes: null,
          currentDepartmentId: null,
          currentDepartmentCode: null,
          currentCustodianSubjectId: null,
          version: 0,
          createdAt: "2026-12-01T00:00:00Z",
          updatedAt: "2026-12-01T00:00:00Z",
        },
      ]),
    );
    vi.spyOn(assetServiceClient, "listReceivedItems").mockResolvedValue(emptyPage([]));
    vi.spyOn(assetServiceClient, "listDepartments").mockResolvedValue(
      emptyPage([
        {
          id: 10,
          code: "CS",
          name: "Computer Science",
          description: null,
          active: true,
          version: 0,
          createdAt: "2026-12-01T00:00:00Z",
          updatedAt: "2026-12-01T00:00:00Z",
        },
      ]),
    );
    vi.spyOn(assetServiceClient, "listCustodians").mockResolvedValue(emptyPage([]));
    vi.spyOn(assetServiceClient, "listDepartmentCustodians").mockResolvedValue({
      success: true,
      message: "ok",
      timestamp: "2026-12-20T00:00:00Z",
      correlationId: "cid",
      data: [],
    });

    render(
      <AppProviders>
        <AssignmentsWorkspace />
      </AppProviders>,
    );

    expect(
      await screen.findByText(/Assign Asset to Department Custodian/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /Select an active department first to load its eligible custodians/i,
      ),
    ).toBeInTheDocument();
  });

  it("enforces custodian-scoped queries on CustodianDashboard and department filter on AssetRegisterTable", async () => {
    mockRoleAuth("DEPARTMENT_CUSTODIAN", "abebe-sub");
    const listAssetsSpy = vi
      .spyOn(assetServiceClient, "listAssets")
      .mockResolvedValue(emptyPage([]));
    vi.spyOn(assetServiceClient, "listCategories").mockResolvedValue(emptyPage([]));
    vi.spyOn(assetServiceClient, "listDepartments").mockResolvedValue(emptyPage([]));
    vi.spyOn(assetServiceClient, "listMyPendingAssignments").mockResolvedValue({
      success: true,
      message: "ok",
      timestamp: "2026-12-20T00:00:00Z",
      correlationId: "cid",
      data: [],
    });
    const historySpy = vi
      .spyOn(assetServiceClient, "listMyAssignmentHistory")
      .mockResolvedValue(emptyPage([]));
    vi.spyOn(assetServiceClient, "listTransfers").mockResolvedValue(emptyPage([]));
    vi.spyOn(maintenanceServiceClient, "listRequests").mockResolvedValue(emptyPage([]));

    render(
      <AppProviders>
        <CustodianDashboard custodianSubjectId="abebe-sub" />
        <AssetRegisterTable
          title="My Assets"
          description="Custodian scoped"
          detailBaseHref="/custodian/assets"
          custodianScoped
        />
      </AppProviders>,
    );

    await waitFor(() => {
      expect(listAssetsSpy).toHaveBeenCalledWith(
        expect.objectContaining({ custodianSubjectId: "abebe-sub" }),
      );
      expect(historySpy).toHaveBeenCalled();
    });
    expect(
      await screen.findByText("My Asset Assignment History"),
    ).toBeInTheDocument();
  });
});
