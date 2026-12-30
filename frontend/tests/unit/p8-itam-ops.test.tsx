import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import * as authHook from "@/features/authentication/hooks/use-auth";
import { EmployeeSummaryOffboardingWorkspace } from "@/features/itam-ops/employee-summary-offboarding-workspace";
import { HardwareModelsWorkspace } from "@/features/itam-ops/hardware-models-workspace";
import { InventoryAlertsWorkspace } from "@/features/itam-ops/inventory-alerts-workspace";
import { LocationsWorkspace } from "@/features/itam-ops/locations-workspace";
import { OnboardingKitsWorkspace } from "@/features/itam-ops/onboarding-kits-workspace";
import { RecentActivityWorkspace } from "@/features/itam-ops/recent-activity-workspace";
import { assetServiceClient } from "@/services/asset-service";
import { itamOpsServiceClient } from "@/services/itam-ops-service";
import { maintenanceServiceClient } from "@/services/maintenance-service";
import { AppProviders } from "@/shared/providers/AppProviders";

function okPage<T>(content: T[]) {
  return {
    success: true,
    message: "OK",
    timestamp: "2026-12-21T00:00:00Z",
    correlationId: "corr-p8",
    data: {
      content,
      page: 0,
      size: 10,
      totalElements: content.length,
      totalPages: content.length > 0 ? 1 : 0,
      first: true,
      last: true,
    },
  };
}

function okSingle<T>(data: T) {
  return {
    success: true,
    message: "OK",
    timestamp: "2026-12-21T00:00:00Z",
    correlationId: "corr-p8",
    data,
  };
}

describe("P8 ITAM Snipe-IT-inspired Capabilities UI", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(assetServiceClient, "listCategories").mockResolvedValue(
      okPage([
        {
          id: 1,
          code: "IT-HW",
          name: "IT Workstations",
          description: null,
          categoryType: "HARDWARE",
          active: true,
          version: 0,
          createdAt: "2026-12-01T00:00:00Z",
          updatedAt: "2026-12-01T00:00:00Z",
        },
      ]),
    );
    vi.spyOn(assetServiceClient, "listDepartments").mockResolvedValue(okPage([]));
    vi.spyOn(assetServiceClient, "listCustodians").mockResolvedValue(okPage([]));
    vi.spyOn(assetServiceClient, "listAssets").mockResolvedValue(okPage([]));
  });

  it("renders HardwareModelsWorkspace for SYSTEM_ADMIN and read-only for AUDITOR", async () => {
    vi.spyOn(authHook, "useAuth").mockReturnValue({
      user: {
        id: "admin-1",
        name: "Admin",
        username: "admin",
        email: null,
        roles: ["SYSTEM_ADMIN"],
      },
      roles: ["SYSTEM_ADMIN"],
      status: "authenticated",
      isLoading: false,
      isAuthenticated: true,
      isSessionExpired: false,
      refreshSession: vi.fn(),
      defaultDashboardRoute: "/workspaces",
    });
    vi.spyOn(itamOpsServiceClient, "listHardwareModels").mockResolvedValue(
      okPage([
        {
          id: 1,
          modelCode: "MOD-LAT5440",
          modelName: "Dell Latitude 5440",
          manufacturer: "Dell",
          categoryId: 1,
          categoryCode: "IT-HW",
          categoryName: "IT Workstations",
          productNumber: "LAT-5440",
          defaultWarrantyMonths: 36,
          description: null,
          active: true,
          linkedAssetCount: 3,
          createdAt: "2026-12-01T00:00:00Z",
          updatedAt: null,
        },
      ]),
    );

    const { rerender } = render(
      <AppProviders>
        <HardwareModelsWorkspace />
      </AppProviders>,
    );

    expect(
      await screen.findByText("Dell Latitude 5440"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Register Reusable Hardware Model"),
    ).toBeInTheDocument();

    rerender(
      <AppProviders>
        <HardwareModelsWorkspace readOnly />
      </AppProviders>,
    );
    await waitFor(() => {
      expect(
        screen.queryByText("Register Reusable Hardware Model"),
      ).not.toBeInTheDocument();
    });
  });

  it("renders LocationsWorkspace and InventoryAlertsWorkspace with low-stock status badges", async () => {
    vi.spyOn(authHook, "useAuth").mockReturnValue({
      user: {
        id: "officer-1",
        name: "Asset Officer",
        username: "officer",
        email: null,
        roles: ["ASSET_OFFICER"],
      },
      roles: ["ASSET_OFFICER"],
      status: "authenticated",
      isLoading: false,
      isAuthenticated: true,
      isSessionExpired: false,
      refreshSession: vi.fn(),
      defaultDashboardRoute: "/assets",
    });

    vi.spyOn(itamOpsServiceClient, "listLocations").mockResolvedValue(
      okPage([
        {
          id: 1,
          code: "LOC-LAB1",
          name: "Computer Lab 1",
          parentLocationId: null,
          parentLocationName: null,
          address: "Building B",
          description: null,
          active: true,
          assetCount: 4,
          createdAt: "2026-12-01T00:00:00Z",
          updatedAt: null,
        },
      ]),
    );
    vi.spyOn(itamOpsServiceClient, "listInventoryItems").mockResolvedValue(
      okPage([
        {
          id: 1,
          sku: "ACC-MOUSE-01",
          name: "Wireless Mouse",
          itemType: "ACCESSORY",
          categoryId: null,
          categoryName: null,
          locationId: 1,
          locationName: "Computer Lab 1",
          description: null,
          unitOfMeasure: "UNIT",
          availableQuantity: 8,
          reservedQuantity: 0,
          damagedQuantity: 0,
          minimumQuantity: 10,
          lowStock: true,
          active: true,
          createdAt: "2026-12-01T00:00:00Z",
          updatedAt: null,
        },
      ]),
    );
    vi.spyOn(itamOpsServiceClient, "listInventoryAlerts").mockResolvedValue(
      okPage([
        {
          id: 1,
          inventoryItemId: 1,
          sku: "ACC-MOUSE-01",
          itemName: "Wireless Mouse",
          itemType: "ACCESSORY",
          alertStatus: "OPEN",
          availableQuantity: 8,
          minimumQuantity: 10,
          message: "Wireless Mouse is below minimum threshold.",
          triggeredAt: "2026-12-21T00:00:00Z",
          resolvedAt: null,
          resolvedBySubjectId: null,
        },
      ]),
    );

    render(
      <AppProviders>
        <LocationsWorkspace />
        <InventoryAlertsWorkspace />
      </AppProviders>,
    );

    expect(await screen.findByText("Computer Lab 1")).toBeInTheDocument();
    expect(await screen.findByText("Wireless Mouse")).toBeInTheDocument();
    expect(screen.getByText("LOW STOCK")).toBeInTheDocument();
  });

  it("sends idempotencyKey and shows inline error without closing dialog on 409 insufficient stock", async () => {
    const { ApiClientError } = await import("@/services/api-client");
    vi.spyOn(authHook, "useAuth").mockReturnValue({
      user: {
        id: "store-1",
        name: "Store Officer",
        username: "store",
        email: null,
        roles: ["STORE_OFFICER"],
      },
      roles: ["STORE_OFFICER"],
      status: "authenticated",
      isLoading: false,
      isAuthenticated: true,
      isSessionExpired: false,
      refreshSession: vi.fn(),
      defaultDashboardRoute: "/store",
    });
    vi.spyOn(itamOpsServiceClient, "listLocations").mockResolvedValue(okPage([]));
    const listItemsSpy = vi
      .spyOn(itamOpsServiceClient, "listInventoryItems")
      .mockResolvedValue(
        okPage([
          {
            id: 7,
            sku: "INV-0007",
            name: "HDMI Cable",
            itemType: "ACCESSORY",
            categoryId: null,
            categoryName: null,
            locationId: null,
            locationName: null,
            description: null,
            unitOfMeasure: "UNIT",
            availableQuantity: 10,
            reservedQuantity: 0,
            damagedQuantity: 0,
            minimumQuantity: 2,
            lowStock: false,
            active: true,
            createdAt: "2026-12-01T00:00:00Z",
            updatedAt: null,
          },
        ]),
      );
    vi.spyOn(itamOpsServiceClient, "listInventoryAlerts").mockResolvedValue(okPage([]));
    const txSpy = vi
      .spyOn(itamOpsServiceClient, "recordInventoryTransaction")
      .mockRejectedValue(
        new ApiClientError({
          status: 409,
          title: "Conflict",
          detail: "Insufficient available stock. The requested quantity cannot be issued.",
          errorCode: "INSUFFICIENT_STOCK",
        }),
      );

    render(
      <AppProviders>
        <InventoryAlertsWorkspace />
      </AppProviders>,
    );

    const txBtn = await screen.findByRole("button", { name: /Stock Tx/i });
    fireEvent.click(txBtn);

    const callsBefore = listItemsSpy.mock.calls.length;
    fireEvent.click(screen.getByRole("button", { name: /Confirm Transaction/i }));

    expect(
      (
        await screen.findAllByText(
          "Insufficient available stock. The requested quantity cannot be issued.",
        )
      ).length,
    ).toBeGreaterThanOrEqual(2);
    expect(txSpy).toHaveBeenCalledWith(
      7,
      expect.objectContaining({
        idempotencyKey: expect.any(String),
        quantity: 1,
      }),
    );
    await waitFor(() => {
      expect(listItemsSpy.mock.calls.length).toBeGreaterThan(callsBefore);
    });
    // Dialog must stay open after rejection so the user never mistakes failure for success
    expect(screen.getByText("Record Stock Transaction")).toBeInTheDocument();
  });

  it("renders Custodian Asset Summary, Onboarding Kits, and Recent Operational + Maintenance Activity", async () => {
    vi.spyOn(authHook, "useAuth").mockReturnValue({
      user: {
        id: "cust-1",
        name: "Custodian One",
        username: "cust1",
        email: "cust1@itam.local",
        roles: ["DEPARTMENT_CUSTODIAN"],
      },
      roles: ["DEPARTMENT_CUSTODIAN"],
      status: "authenticated",
      isLoading: false,
      isAuthenticated: true,
      isSessionExpired: false,
      refreshSession: vi.fn(),
      defaultDashboardRoute: "/custodian",
    });

    vi.spyOn(itamOpsServiceClient, "getMyAssetSummary").mockResolvedValue(
      okSingle({
        keycloakUserId: "cust-1",
        employeeId: 10,
        employeeCode: "EMP-10",
        fullName: "Custodian One",
        email: "cust1@itam.local",
        departmentId: 1,
        departmentCode: "ENG",
        departmentName: "Engineering",
        active: true,
        activeHardwareAssignments: [],
        activeLicenseAllocations: [],
        assignedAccessories: [
          {
            inventoryItemId: 1,
            sku: "ACC-MOUSE-01",
            name: "Wireless Mouse",
            unitOfMeasure: "UNIT",
            netQuantity: 1,
            lastIssuedAt: "2026-12-20T00:00:00Z",
          },
        ],
        historicalAssignments: [],
        releasedLicenseAllocations: [],
        recentActivity: [],
      }),
    );
    vi.spyOn(
      itamOpsServiceClient,
      "listOffboardingChecklists",
    ).mockResolvedValue(okPage([]));
    vi.spyOn(itamOpsServiceClient, "listOnboardingKitIssues").mockResolvedValue(
      okPage([]),
    );
    vi.spyOn(itamOpsServiceClient, "listOperationalActivity").mockResolvedValue(
      okPage([
        {
          id: 1,
          eventId: "ev-1",
          eventType: "ISSUE_ONBOARDING_KIT",
          actorSubjectId: "officer-1",
          scope: "CUSTODIAN",
          entityType: "ONBOARDING_KIT_ISSUE",
          entityId: "1",
          resourceReference: "KIT-DEV-01",
          targetSubjectId: "cust-1",
          summary: "Issued kit Standard Developer Kit",
          outcome: "ISSUED",
          occurredAt: "2026-12-21T00:00:00Z",
        },
      ]),
    );
    vi.spyOn(maintenanceServiceClient, "listActivity").mockResolvedValue(
      okPage([
        {
          id: 2,
          eventId: "ev-m-1",
          eventType: "CREATE_MAINTENANCE_REQUEST",
          actorSubjectId: "cust-1",
          entityType: "MAINTENANCE_REQUEST",
          entityId: "5",
          requestReference: "MNT-0005",
          assetId: 1,
          summary: "Maintenance requested for ITAM-001",
          outcome: "SUCCESS",
          occurredAt: "2026-12-21T00:00:00Z",
        },
      ]),
    );

    render(
      <AppProviders>
        <EmployeeSummaryOffboardingWorkspace mode="custodian" />
        <OnboardingKitsWorkspace custodianOnly />
        <RecentActivityWorkspace includeMaintenance />
      </AppProviders>,
    );

    expect(await screen.findByText("Custodian One")).toBeInTheDocument();
    expect(screen.getByText("Wireless Mouse")).toBeInTheDocument();
    expect(screen.getByText("My Issued Onboarding Kits")).toBeInTheDocument();
    expect(
      await screen.findByText("Issued kit Standard Developer Kit"),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("tab", { name: /Workshop Maintenance Activity/i }),
    );
    expect(
      await screen.findByText("Maintenance requested for ITAM-001"),
    ).toBeInTheDocument();
  });

  it("populates searchable active hardware models in Onboarding Kits, excludes inactive ones, switches to inventory, and saves hardwareModelId", async () => {
    vi.spyOn(authHook, "useAuth").mockReturnValue({
      user: {
        id: "officer-1",
        name: "Asset Officer",
        username: "officer",
        email: null,
        roles: ["ASSET_OFFICER"],
      },
      roles: ["ASSET_OFFICER"],
      status: "authenticated",
      isLoading: false,
      isAuthenticated: true,
      isSessionExpired: false,
      refreshSession: vi.fn(),
      defaultDashboardRoute: "/assets",
    });

    const listModelsSpy = vi
      .spyOn(itamOpsServiceClient, "listHardwareModels")
      .mockResolvedValue(
        okPage([
          {
            id: 11,
            modelCode: "MOD-LAT5440",
            modelName: "Latitude 5440",
            manufacturer: "Dell",
            categoryId: 1,
            categoryCode: "LAPTOP",
            categoryName: "Laptop",
            productNumber: null,
            defaultWarrantyMonths: 36,
            description: null,
            active: true,
            linkedAssetCount: 2,
            createdAt: "2026-12-01T00:00:00Z",
            updatedAt: null,
          },
          {
            id: 12,
            modelCode: "MOD-OPT7010",
            modelName: "OptiPlex 7010",
            manufacturer: "Dell",
            categoryId: 2,
            categoryCode: "DESKTOP",
            categoryName: "Desktop",
            productNumber: null,
            defaultWarrantyMonths: 36,
            description: null,
            active: true,
            linkedAssetCount: 0,
            createdAt: "2026-12-01T00:00:00Z",
            updatedAt: null,
          },
          {
            id: 13,
            modelCode: "MOD-OLD",
            modelName: "Old Retired Laptop",
            manufacturer: "Legacy",
            categoryId: 1,
            categoryCode: "LAPTOP",
            categoryName: "Laptop",
            productNumber: null,
            defaultWarrantyMonths: null,
            description: null,
            active: false,
            linkedAssetCount: 0,
            createdAt: "2026-12-01T00:00:00Z",
            updatedAt: null,
          },
        ]),
      );

    vi.spyOn(itamOpsServiceClient, "listInventoryItems").mockResolvedValue(
      okPage([
        {
          id: 99,
          sku: "ACC-MOUSE-01",
          name: "Wireless Mouse",
          itemType: "ACCESSORY",
          categoryId: null,
          categoryName: null,
          locationId: null,
          locationName: null,
          description: null,
          unitOfMeasure: "UNIT",
          availableQuantity: 5,
          reservedQuantity: 0,
          damagedQuantity: 0,
          minimumQuantity: 2,
          lowStock: false,
          active: true,
          createdAt: "2026-12-01T00:00:00Z",
          updatedAt: null,
        },
      ]),
    );
    vi.spyOn(itamOpsServiceClient, "listOnboardingKits").mockResolvedValue(
      okPage([]),
    );
    vi.spyOn(itamOpsServiceClient, "listOnboardingKitIssues").mockResolvedValue(
      okPage([]),
    );
    const createKitSpy = vi
      .spyOn(itamOpsServiceClient, "createOnboardingKit")
      .mockResolvedValue(
        okSingle({
          id: 50,
          code: "KIT-STD-01",
          name: "Standard Kit",
          description: null,
          active: true,
          items: [],
          createdAt: "2026-12-01T00:00:00Z",
          updatedAt: null,
        }),
      );

    render(
      <AppProviders>
        <OnboardingKitsWorkspace />
      </AppProviders>,
    );

    await waitFor(() => {
      expect(listModelsSpy).toHaveBeenCalledWith({
        page: 0,
        size: 100,
        active: true,
      });
    });

    const hwTrigger = await screen.findByRole("combobox", {
      name: "Hardware Model",
    });
    await waitFor(() => expect(hwTrigger).not.toBeDisabled());
    fireEvent.click(hwTrigger);

    expect(
      await screen.findByRole("option", {
        name: /Dell Latitude 5440 \(MOD-LAT5440\)/,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("option", {
        name: /Dell OptiPlex 7010 \(MOD-OPT7010\)/,
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("option", { name: /Old Retired Laptop/i }),
    ).not.toBeInTheDocument();

    // Filter via search box
    fireEvent.change(
      screen.getByRole("textbox", { name: "Search hardware models" }),
      { target: { value: "5440" } },
    );
    expect(
      screen.queryByRole("option", { name: /OptiPlex 7010/i }),
    ).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("option", {
        name: /Dell Latitude 5440 \(MOD-LAT5440\)/,
      }),
    );
    expect(hwTrigger).toHaveTextContent("Dell Latitude 5440 (MOD-LAT5440)");

    // Add second row (inventory item) and save
    fireEvent.click(screen.getByRole("button", { name: /Add Item/i }));
    const invTrigger = await screen.findByRole("combobox", {
      name: "Inventory Item",
    });
    await waitFor(() => expect(invTrigger).not.toBeDisabled());
    fireEvent.click(invTrigger);
    fireEvent.click(
      await screen.findByRole("option", { name: "Wireless Mouse (5 avail)" }),
    );

    fireEvent.change(screen.getByPlaceholderText("e.g. KIT-DEV-01"), {
      target: { value: "kit-std-01" },
    });
    fireEvent.change(screen.getByPlaceholderText("e.g. Developer Kit"), {
      target: { value: "Standard Kit" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Create Kit Template" }),
    );

    await waitFor(() => {
      expect(createKitSpy).toHaveBeenCalledWith({
        code: "KIT-STD-01",
        name: "Standard Kit",
        description: undefined,
        items: [
          { itemType: "HARDWARE_MODEL", hardwareModelId: 11, quantity: 1 },
          { itemType: "INVENTORY_ITEM", inventoryItemId: 99, quantity: 1 },
        ],
      });
    });
  });

  it("shows empty state and error retry recovery for HardwareModelPicker", async () => {
    vi.spyOn(authHook, "useAuth").mockReturnValue({
      user: {
        id: "officer-1",
        name: "Asset Officer",
        username: "officer",
        email: null,
        roles: ["ASSET_OFFICER"],
      },
      roles: ["ASSET_OFFICER"],
      status: "authenticated",
      isLoading: false,
      isAuthenticated: true,
      isSessionExpired: false,
      refreshSession: vi.fn(),
      defaultDashboardRoute: "/assets",
    });
    vi.spyOn(itamOpsServiceClient, "listInventoryItems").mockResolvedValue(
      okPage([]),
    );
    vi.spyOn(itamOpsServiceClient, "listOnboardingKits").mockResolvedValue(
      okPage([]),
    );
    vi.spyOn(itamOpsServiceClient, "listOnboardingKitIssues").mockResolvedValue(
      okPage([]),
    );
    const listModelsSpy = vi
      .spyOn(itamOpsServiceClient, "listHardwareModels")
      .mockRejectedValue(new Error("Network down"));

    render(
      <AppProviders>
        <OnboardingKitsWorkspace />
      </AppProviders>,
    );

    const retryBtn = await screen.findByRole(
      "button",
      { name: /Retry/i },
      { timeout: 5000 },
    );
    const callsBefore = listModelsSpy.mock.calls.length;
    listModelsSpy.mockResolvedValue(okPage([]));
    fireEvent.click(retryBtn);
    await waitFor(() =>
      expect(listModelsSpy.mock.calls.length).toBeGreaterThan(callsBefore),
    );
    expect(
      await screen.findByText(/No active hardware models found/i),
    ).toBeInTheDocument();
  });
});
