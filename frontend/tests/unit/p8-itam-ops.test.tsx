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
          defaultProcessor: "Intel Core i7",
          defaultRamSpec: "16GB",
          defaultStorageSpec: "512GB NVMe",
          defaultOperatingSystem: "Windows 11 Pro",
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
});
