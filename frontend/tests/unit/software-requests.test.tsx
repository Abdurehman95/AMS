import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { SoftwareRequest } from "@/entities/software/model/software-request.types";
import * as authHook from "@/features/authentication/hooks/use-auth";
import { AssetOfficerSoftwareRequestsWorkspace } from "@/features/software/asset-officer-software-requests-workspace";
import { CustodianSoftwareRequestsWorkspace } from "@/features/software/custodian-software-requests-workspace";
import { SoftwareRequestTimeline } from "@/features/software/software-request-timeline";
import { TechnicianInstallationsWorkspace } from "@/features/software/technician-installations-workspace";
import { assetServiceClient } from "@/services/asset-service";
import { softwareServiceClient } from "@/services/software-service";
import { softwareRequestClient } from "@/services/software-service/software-requests";
import { AppProviders } from "@/shared/providers/AppProviders";

function okPage<T>(content: T[]) {
  return {
    success: true,
    message: "OK",
    timestamp: "2026-12-26T10:00:00Z",
    correlationId: "corr-swr",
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
    timestamp: "2026-12-26T10:00:00Z",
    correlationId: "corr-swr",
    data,
  };
}

function makeRequest(overrides: Partial<SoftwareRequest> = {}): SoftwareRequest {
  return {
    id: 1,
    requestNumber: "SWR-0001",
    softwareProductId: 10,
    productCode: "MS-OFF",
    productName: "Microsoft Office",
    publisher: "Microsoft",
    licenseRequired: true,
    assetId: 5,
    assetTag: "AST-0005",
    assetName: "Dell Latitude 5440",
    employeeId: 3,
    employeeCode: "EMP-0003",
    employeeName: "Custodian One",
    requesterSubjectId: "user-cust-1",
    departmentId: 2,
    departmentCode: "FIN",
    departmentName: "Finance",
    justification: "Need Excel for budget reporting",
    notes: null,
    status: "SUBMITTED",
    preliminaryLicenseStatus: null,
    preliminaryLicenseNote: null,
    reviewedBySubjectId: null,
    reviewedAt: null,
    rejectionReason: null,
    installationTaskStatus: null,
    assignedTechnicianSubjectId: null,
    assignedBySubjectId: null,
    assignedAt: null,
    installationStartedAt: null,
    installedAt: null,
    installedVersion: null,
    installationNotes: null,
    installationFailureReason: null,
    softwareInstallationId: null,
    licenseAllocationId: null,
    allocatedLicenseCode: null,
    activationRequired: false,
    activationStatus: null,
    activationNotes: null,
    activatedBySubjectId: null,
    activatedAt: null,
    complianceStatus: null,
    confirmedBySubjectId: null,
    confirmedAt: null,
    confirmationComments: null,
    problemReportedAt: null,
    problemReportReason: null,
    cancelledBySubjectId: null,
    cancelledAt: null,
    cancellationReason: null,
    submittedAt: "2026-12-26T08:00:00Z",
    version: 0,
    ...overrides,
  };
}

function mockAuth(role: "ASSET_OFFICER" | "DEPARTMENT_CUSTODIAN" | "WORKSHOP_TECHNICIAN" | "AUDITOR") {
  vi.spyOn(authHook, "useAuth").mockReturnValue({
    user: {
      id: `user-${role.toLowerCase()}`,
      name: role,
      username: role.toLowerCase(),
      email: null,
      roles: [role],
    },
    roles: [role],
    status: "authenticated",
    isLoading: false,
    isAuthenticated: true,
    isSessionExpired: false,
    refreshSession: vi.fn(),
    defaultDashboardRoute: "/workspaces",
  });
}

describe("Software Request Workflow UI", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(softwareServiceClient, "listProducts").mockResolvedValue(okPage([]));
    vi.spyOn(softwareServiceClient, "listLicenses").mockResolvedValue(okPage([]));
    vi.spyOn(softwareServiceClient, "listInstallations").mockResolvedValue(okPage([]));
    vi.spyOn(assetServiceClient, "listAssets").mockResolvedValue(okPage([]));
    vi.spyOn(assetServiceClient, "listMyAssignmentHistory").mockResolvedValue(okPage([]));
    vi.spyOn(softwareRequestClient, "getHistory").mockResolvedValue(okSingle([]));
  });

  it("renders SoftwareRequestTimeline with skipped N/A stages for unlicensed software", () => {
    render(
      <SoftwareRequestTimeline
        req={makeRequest({
          licenseRequired: false,
          activationRequired: false,
          installationTaskStatus: "INSTALLED",
          complianceStatus: "COMPLIANT",
          status: "AWAITING_EMPLOYEE_CONFIRMATION",
        })}
      />,
    );
    expect(screen.getByText("Submitted")).toBeInTheDocument();
    expect(screen.getByText("Installed")).toBeInTheDocument();
    expect(screen.getByText("Licensed (N/A)")).toBeInTheDocument();
    expect(screen.getByText("Activated (N/A)")).toBeInTheDocument();
    expect(screen.getByText("Compliant")).toBeInTheDocument();
    expect(screen.getByText("Confirmed")).toBeInTheDocument();
  });

  it("allows Asset Officer to approve a SUBMITTED request and reserve a seat without allocating a license", async () => {
    mockAuth("ASSET_OFFICER");
    const submitted = makeRequest({ status: "SUBMITTED" });
    const approved = makeRequest({
      status: "APPROVED_FOR_INSTALLATION",
      preliminaryLicenseStatus: "AVAILABLE",
      preliminaryLicenseNote: "Seat reserved via RES-0001",
      licenseReservationId: 7,
      reservationCode: "RES-0001",
      reservationStatus: "RESERVED",
      reservationExpiresAt: "2099-01-01T00:00:00Z",
      reservedLicenseCode: "LIC-0001",
      reviewedAt: "2026-12-26T09:00:00Z",
    });

    vi.spyOn(softwareRequestClient, "search").mockResolvedValue(okPage([submitted]));
    const reviewSpy = vi
      .spyOn(softwareRequestClient, "review")
      .mockResolvedValue(okSingle(approved));
    const allocateSpy = vi.spyOn(softwareRequestClient, "allocateLicense");

    render(
      <AppProviders>
        <AssetOfficerSoftwareRequestsWorkspace />
      </AppProviders>,
    );

    const reviewBtn = await screen.findByRole("button", { name: /^Review$/i });
    fireEvent.click(reviewBtn);

    const approveBtn = await screen.findByRole("button", {
      name: /^Approve & Reserve$/i,
    });
    fireEvent.click(approveBtn);

    await waitFor(() => {
      expect(reviewSpy).toHaveBeenCalledWith(1, {
        approved: true,
        remarks: undefined,
      });
    });
    expect(allocateSpy).not.toHaveBeenCalled();
  });

  it("hides review and allocate actions from AUDITOR in read-only mode", async () => {
    mockAuth("AUDITOR");
    vi.spyOn(softwareRequestClient, "search").mockResolvedValue(
      okPage([makeRequest({ status: "INSTALLED_PENDING_LICENSE" })]),
    );

    render(
      <AppProviders>
        <AssetOfficerSoftwareRequestsWorkspace />
      </AppProviders>,
    );

    const btn = await screen.findByRole("button", { name: /^Inspect$/i });
    fireEvent.click(btn);

    await screen.findByText(/Audit History/i);
    expect(
      screen.queryByRole("button", { name: /^Approve$/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Allocate License After Installation/i),
    ).not.toBeInTheDocument();
  });

  it("allows Custodian to confirm software is working", async () => {
    mockAuth("DEPARTMENT_CUSTODIAN");
    const awaiting = makeRequest({
      requesterSubjectId: "user-department_custodian",
      status: "AWAITING_EMPLOYEE_CONFIRMATION",
      installationTaskStatus: "INSTALLED",
      licenseAllocationId: 9,
      allocatedLicenseCode: "LIC-0001",
      complianceStatus: "COMPLIANT",
    });
    vi.spyOn(softwareRequestClient, "search").mockResolvedValue(okPage([awaiting]));
    const confirmSpy = vi
      .spyOn(softwareRequestClient, "confirmWorking")
      .mockResolvedValue(okSingle({ ...awaiting, status: "COMPLETED" }));

    render(
      <AppProviders>
        <CustodianSoftwareRequestsWorkspace />
      </AppProviders>,
    );

    const inspectBtn = await screen.findByRole("button", {
      name: /^Confirm$/i,
    });
    fireEvent.click(inspectBtn);

    const confirmBtn = await screen.findByRole("button", {
      name: /Confirm Working/i,
    });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(confirmSpy).toHaveBeenCalledWith(1, undefined);
    });
  });

  it("shows assigned Software Request tasks with active reservation to Workshop Technician and starts installation", async () => {
    mockAuth("WORKSHOP_TECHNICIAN");
    const task = makeRequest({
      status: "APPROVED_FOR_INSTALLATION",
      installationTaskStatus: "ASSIGNED",
      assignedTechnicianSubjectId: "user-workshop_technician",
      licenseReservationId: 7,
      reservationCode: "RES-0001",
      reservationStatus: "RESERVED",
      reservationExpiresAt: "2099-01-01T00:00:00Z",
      reservedLicenseCode: "LIC-0001",
    });
    vi.spyOn(softwareRequestClient, "search").mockResolvedValue(okPage([task]));
    const startSpy = vi
      .spyOn(softwareRequestClient, "startInstallation")
      .mockResolvedValue(
        okSingle({
          ...task,
          status: "INSTALLATION_IN_PROGRESS",
          installationTaskStatus: "IN_PROGRESS",
        }),
      );

    render(
      <AppProviders>
        <TechnicianInstallationsWorkspace />
      </AppProviders>,
    );

    expect(
      await screen.findByText(/Assigned Software Request Tasks/i),
    ).toBeInTheDocument();
    const startBtn = await screen.findByRole("button", { name: /^Start$/i });
    expect(startBtn).not.toBeDisabled();
    fireEvent.click(startBtn);

    await waitFor(() => {
      expect(startSpy).toHaveBeenCalledWith(1);
    });
  });

  it("blocks Workshop Technician from starting installation when licensed request lacks an active reservation", async () => {
    mockAuth("WORKSHOP_TECHNICIAN");
    const task = makeRequest({
      status: "APPROVED_FOR_INSTALLATION",
      installationTaskStatus: "ASSIGNED",
      assignedTechnicianSubjectId: "user-workshop_technician",
      reservationStatus: null,
    });
    vi.spyOn(softwareRequestClient, "search").mockResolvedValue(okPage([task]));
    const startSpy = vi.spyOn(softwareRequestClient, "startInstallation");

    render(
      <AppProviders>
        <TechnicianInstallationsWorkspace />
      </AppProviders>,
    );

    const startBtn = await screen.findByRole("button", { name: /^Start$/i });
    expect(startBtn).toBeDisabled();
    fireEvent.click(startBtn);
    expect(startSpy).not.toHaveBeenCalled();
  });
});
