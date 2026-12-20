import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { AppProviders } from "@/shared/providers/AppProviders";
import * as authHook from "@/features/authentication/hooks/use-auth";
import { SoftwareWorkspace } from "@/features/software/software-workspace";
import { TechnicianInstallationsWorkspace } from "@/features/software/technician-installations-workspace";
import { ManagerRenewalsWorkspace } from "@/features/software/manager-renewals-workspace";
import { CustodianSoftwareWorkspace } from "@/features/custodian/custodian-software-workspace";
import { WORKSPACE_MODULES } from "@/features/workspace-launcher/workspace-modules";
import { assetServiceClient } from "@/services/asset-service";
import { softwareServiceClient } from "@/services/software-service";
import type { ApplicationRole } from "@/shared/constants/roles";

vi.mock("next/navigation", () => ({
  usePathname: () => "/assets/software",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

function mockUser(role: ApplicationRole, subject = "user-1") {
  vi.spyOn(authHook, "useAuth").mockReturnValue({
    user: {
      id: subject,
      name: `${role} User`,
      username: subject,
      email: `${subject}@itam.local`,
      roles: [role],
    },
    roles: [role],
    status: "authenticated",
    isAuthenticated: true,
    isLoading: false,
    isSessionExpired: false,
    expiresAt: Math.floor(Date.now() / 1000) + 3600,
    error: undefined,
    loginWithKeycloak: vi.fn(),
    logout: vi.fn(),
    refreshSession: vi.fn(async () => null),
    defaultDashboardRoute: "/workspaces",
  } as never);
}

function emptyPageResponse<T>() {
  return {
    success: true,
    message: "ok",
    timestamp: "2026-12-20T00:00:00Z",
    correlationId: "unit-corr",
    data: {
      content: [] as T[],
      page: 0,
      size: 10,
      totalElements: 0,
      totalPages: 0,
      first: true,
      last: true,
    },
  };
}

describe("ITAM Frontend Workspaces & RBAC Verification", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(softwareServiceClient, "getSummary").mockResolvedValue({
      success: true,
      message: "ok",
      timestamp: "2026-12-20T00:00:00Z",
      correlationId: "c1",
      data: {
        totalProducts: 2,
        activeProducts: 2,
        totalLicenses: 3,
        activeLicenses: 2,
        expiringSoonLicenses: 1,
        expiredLicenses: 0,
        perpetualLicenses: 1,
        totalPurchasedSeats: 25,
        totalAllocatedSeats: 10,
        totalAvailableSeats: 15,
        activeAllocations: 10,
        activeInstallations: 8,
        reviewRequiredInstallations: 2,
        pendingRenewals: 1,
        approvedRenewalsWaitingCompletion: 0,
        pendingAssetReturns: 1,
      },
    });
    vi.spyOn(softwareServiceClient, "listExpiringLicenses").mockResolvedValue({
      success: true,
      message: "ok",
      timestamp: "2026-12-20T00:00:00Z",
      correlationId: "c2",
      data: [
        {
          id: 1,
          licenseCode: "LIC-M365-01",
          softwareProductId: 1,
          productCode: "M365-E3",
          productName: "Microsoft 365 E3",
          publisher: "Microsoft",
          licenseName: "M365 E3 Suite",
          vendor: "Microsoft",
          licenseType: "SUBSCRIPTION",
          licensingModel: "NAMED_USER",
          purchasedQuantity: 25,
          allocatedQuantity: 10,
          availableQuantity: 15,
          purchaseDate: "2026-01-01",
          expirationDate: "2027-01-05",
          daysUntilExpiration: 16,
          purchaseCost: 4200,
          contractReference: "EA-2026",
          licenseKeyMasked: "****-****-K9Q2",
          receivedItemId: null,
          status: "ACTIVE",
          effectiveStatus: "EXPIRING_SOON",
          notes: null,
          version: 0,
          createdAt: "2026-12-01T00:00:00Z",
          updatedAt: null,
        },
      ],
    });
    vi.spyOn(softwareServiceClient, "listRenewals").mockResolvedValue({
      success: true,
      message: "ok",
      timestamp: "2026-12-20T00:00:00Z",
      correlationId: "c3",
      data: {
        content: [
          {
            id: 7,
            renewalCode: "REN-2027-01",
            softwareLicenseId: 1,
            licenseCode: "LIC-M365-01",
            licenseName: "M365 E3 Suite",
            softwareProductId: 1,
            productName: "Microsoft 365 E3",
            requestedBySubjectId: "officer-other",
            requestedAt: "2026-12-19T12:00:00Z",
            requestedQuantity: 30,
            proposedExpirationDate: "2028-01-05",
            estimatedCost: 4800,
            justification: "Add 5 seats for Engineering hires",
            previousQuantity: 25,
            previousExpirationDate: "2027-01-05",
            status: "PENDING_APPROVAL",
            decidedBySubjectId: null,
            decidedAt: null,
            decisionNotes: null,
            completedBySubjectId: null,
            completedAt: null,
            renewalContractReference: null,
            createdAt: "2026-12-19T12:00:00Z",
          },
        ],
        page: 0,
        size: 10,
        totalElements: 1,
        totalPages: 1,
        first: true,
        last: true,
      },
    });
    vi.spyOn(softwareServiceClient, "listProducts").mockResolvedValue(
      emptyPageResponse(),
    );
    vi.spyOn(softwareServiceClient, "listLicenses").mockResolvedValue(
      emptyPageResponse(),
    );
    vi.spyOn(softwareServiceClient, "listAllocations").mockResolvedValue(
      emptyPageResponse(),
    );
    vi.spyOn(softwareServiceClient, "listInstallations").mockResolvedValue(
      emptyPageResponse(),
    );
    vi.spyOn(softwareServiceClient, "listAssetReturns").mockResolvedValue(
      emptyPageResponse(),
    );
    vi.spyOn(assetServiceClient, "listCategories").mockResolvedValue(
      emptyPageResponse(),
    );
    vi.spyOn(assetServiceClient, "listReceivedItems").mockResolvedValue(
      emptyPageResponse(),
    );
    vi.spyOn(assetServiceClient, "listEmployees").mockResolvedValue(
      emptyPageResponse(),
    );
    vi.spyOn(assetServiceClient, "listAssets").mockResolvedValue(
      emptyPageResponse(),
    );
    vi.spyOn(assetServiceClient, "listMyAssignmentHistory").mockResolvedValue(
      emptyPageResponse(),
    );
  });

  it("exposes ITAM module launcher names across all seven roles", () => {
    expect(WORKSPACE_MODULES.map((m) => m.title)).toEqual([
      "System Administration",
      "IT Receiving",
      "IT Asset Management",
      "Department Custodian",
      "IT Support & Maintenance",
      "IT Approvals",
      "IT Audit & Oversight",
    ]);
  });

  it("renders Asset Officer SoftwareWorkspace with creation forms and expiring alert banner", async () => {
    mockUser("ASSET_OFFICER", "officer-1");
    render(
      <AppProviders>
        <SoftwareWorkspace mode="officer" />
      </AppProviders>,
    );

    await waitFor(() => {
      expect(
        screen.getByText(/Register Software License Entitlement/i),
      ).toBeInTheDocument();
      expect(
        screen.getByText(
          /1 software license\(s\) expired or expiring within 30 days/i,
        ),
      ).toBeInTheDocument();
    });
  });

  it("keeps Auditor SoftwareWorkspace strictly read-only with no create forms", async () => {
    mockUser("AUDITOR", "auditor-1");
    render(
      <AppProviders>
        <SoftwareWorkspace mode="auditor" />
      </AppProviders>,
    );

    await waitFor(() => {
      expect(screen.getAllByText("Software Licenses").length).toBeGreaterThan(
        0,
      );
    });
    expect(
      screen.queryByText(/Register Software License Entitlement/i),
    ).not.toBeInTheDocument();
    expect(screen.queryByText("Allocate Seat")).not.toBeInTheDocument();
  });

  it("allows Workshop Technician to log installations without license entitlement forms", async () => {
    mockUser("WORKSHOP_TECHNICIAN", "tech-1");
    render(
      <AppProviders>
        <TechnicianInstallationsWorkspace />
      </AppProviders>,
    );

    await waitFor(() => {
      expect(
        screen.getByText(/Record Software Installation on Hardware/i),
      ).toBeInTheDocument();
    });
    expect(
      screen.queryByText(/Register Software License Entitlement/i),
    ).not.toBeInTheDocument();
  });

  it("renders ManagerRenewalsWorkspace and shows pending renewal approval action", async () => {
    mockUser("AUTHORIZED_MANAGER", "mgr-1");
    render(
      <AppProviders>
        <ManagerRenewalsWorkspace />
      </AppProviders>,
    );

    await waitFor(() => {
      expect(screen.getByText("REN-2027-01")).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: /Approve/i })).toBeEnabled();
  });

  it("renders CustodianSoftwareWorkspace with asset return request empty guidance and tables", async () => {
    mockUser("DEPARTMENT_CUSTODIAN", "cust-1");
    render(
      <AppProviders>
        <CustodianSoftwareWorkspace />
      </AppProviders>,
    );

    await waitFor(() => {
      expect(
        screen.getByText(/Request Hardware Asset Return/i),
      ).toBeInTheDocument();
      expect(
        screen.getByText(/My Software License Allocations/i),
      ).toBeInTheDocument();
    });
  });
});
