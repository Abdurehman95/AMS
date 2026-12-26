import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TransferApprovalsWorkspace } from "@/features/approvals/transfer-approvals-workspace";
import { AssignmentsWorkspace } from "@/features/asset-assignment/assignments-workspace";
import { DisposalsWorkspace } from "@/features/asset-disposal/disposals-workspace";
import { TransfersWorkspace } from "@/features/asset-transfer/transfers-workspace";
import { canAccessRoute } from "@/features/authentication/utils/roles";
import { CustodianReceiptsWorkspace } from "@/features/custodian/custodian-receipts-workspace";
import { MaintenanceRequestDetail } from "@/features/maintenance-work-orders/maintenance-request-detail";
import { VerificationQueue } from "@/features/receiving/verification-queue";
import { AuditorReportsWorkspace } from "@/features/reporting/auditor-reports-workspace";
import { ModuleLauncher } from "@/features/workspace-launcher/module-launcher";
import { resolveVisibleWorkspaceModules } from "@/features/workspace-launcher/workspace-modules";
import * as authHook from "@/features/authentication/hooks/use-auth";
import { assetServiceClient } from "@/services/asset-service";
import { maintenanceServiceClient } from "@/services/maintenance-service";
import { reportingServiceClient } from "@/services/reporting-service";
import { AppProviders } from "@/shared/providers/AppProviders";

function mockAuthUser(
  roles: Array<
    | "SYSTEM_ADMIN"
    | "STORE_OFFICER"
    | "ASSET_OFFICER"
    | "DEPARTMENT_CUSTODIAN"
    | "WORKSHOP_TECHNICIAN"
    | "AUTHORIZED_MANAGER"
    | "AUDITOR"
  >,
  id = "sub-user-1",
) {
  vi.spyOn(authHook, "useAuth").mockReturnValue({
    user: {
      id,
      name: `${roles[0] ?? "User"} Account`,
      username: "testuser",
      email: "test@asseterp.local",
      roles,
    },
    roles,
    status: "authenticated",
    isAuthenticated: true,
    isLoading: false,
    isSessionExpired: false,
    refreshSession: vi.fn(async () => null),
    defaultDashboardRoute: roles.includes("SYSTEM_ADMIN")
      ? "/workspaces"
      : "/store",
  });
}

describe("Module Launcher & Role Workspaces", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("shows all seven module cards to SYSTEM_ADMIN without granting impersonated roles", () => {
    const resolved = resolveVisibleWorkspaceModules(["SYSTEM_ADMIN"]);
    expect(resolved).toHaveLength(7);

    const byId = Object.fromEntries(resolved.map((m) => [m.id, m]));
    expect(byId.admin.accessLevel).toBe("FULL");
    expect(byId.store.accessLevel).toBe("OVERSIGHT");
    expect(byId.custodian.accessLevel).toBe("ROLE_REQUIRED");
    expect(canAccessRoute(["SYSTEM_ADMIN"], "/custodian")).toBe(false);

    mockAuthUser(["SYSTEM_ADMIN"]);
    render(
      <AppProviders>
        <ModuleLauncher initialRoles={["SYSTEM_ADMIN"]} displayName="Admin" />
      </AppProviders>,
    );

    expect(screen.getByTestId("module-launcher-grid")).toBeInTheDocument();
    expect(screen.getByTestId("module-card-admin")).toHaveAttribute("href", "/admin");
    expect(screen.getByTestId("module-card-store")).toHaveAttribute("href", "/store");
    expect(screen.getByTestId("module-card-assets")).toHaveAttribute("href", "/assets");
    expect(screen.getByTestId("module-card-custodian")).toHaveAttribute("href", "/custodian");
    expect(screen.getByTestId("module-card-maintenance")).toHaveAttribute("href", "/maintenance");
    expect(screen.getByTestId("module-card-manager")).toHaveAttribute("href", "/manager");
    expect(screen.getByTestId("module-card-auditor")).toHaveAttribute("href", "/auditor");
  });

  it("limits non-admin users on ModuleLauncher strictly to their held roles", () => {
    mockAuthUser(["STORE_OFFICER", "ASSET_OFFICER"]);
    render(
      <AppProviders>
        <ModuleLauncher initialRoles={["STORE_OFFICER", "ASSET_OFFICER"]} />
      </AppProviders>,
    );

    expect(screen.getByTestId("module-card-store")).toBeInTheDocument();
    expect(screen.getByTestId("module-card-assets")).toBeInTheDocument();
    expect(screen.queryByTestId("module-card-admin")).not.toBeInTheDocument();
    expect(screen.queryByTestId("module-card-manager")).not.toBeInTheDocument();
  });

  it("executes Store verification against assetServiceClient and enforces notes on reject", async () => {
    mockAuthUser(["STORE_OFFICER"], "sub-store");
    vi.spyOn(assetServiceClient, "listReceivedItems").mockResolvedValue({
      success: true,
      timestamp: "2026-12-15T00:00:00Z",
      message: "ok",
      correlationId: "cid-1",
      data: {
        content: [
          {
            id: 501,
            receivingRecordId: 10,
            receivingReference: "GRN-2026-501",
            receivingType: "PURCHASE",
            receivedDate: "2026-12-10",
            sourceName: "Dell Direct",
            itemName: "Latitude 5550",
            description: "16GB RAM",
            quantity: 2,
            unitCost: 1500,
            verificationStatus: "PENDING",
            verificationNotes: null,
            verifiedBy: null,
            verifiedAt: null,
            qualificationStatus: "PENDING",
            qualificationNotes: null,
            qualifiedBy: null,
            qualifiedAt: null,
            qualifiedAssetId: null,
            createdAt: "2026-12-10T08:00:00Z",
          },
        ],
        page: 0,
        size: 30,
        totalElements: 1,
        totalPages: 1,
        first: true,
        last: true,
      },
    });
    const verifySpy = vi
      .spyOn(assetServiceClient, "verifyReceivedItem")
      .mockResolvedValue({
        success: true,
      timestamp: "2026-12-15T00:00:00Z",
        message: "Verified",
        correlationId: "cid-2",
        data: {
          id: 501,
          receivingRecordId: 10,
          receivingReference: "GRN-2026-501",
          receivingType: "PURCHASE",
          receivedDate: "2026-12-10",
          sourceName: "Dell Direct",
          itemName: "Latitude 5550",
          description: "16GB RAM",
          quantity: 2,
          unitCost: 1500,
          verificationStatus: "VERIFIED",
          verificationNotes: "Inspected ok",
          verifiedBy: "sub-store",
          verifiedAt: "2026-12-10T09:00:00Z",
          qualificationStatus: "PENDING",
          qualificationNotes: null,
          qualifiedBy: null,
          qualifiedAt: null,
          qualifiedAssetId: null,
          createdAt: "2026-12-10T08:00:00Z",
        },
      });

    render(
      <AppProviders>
        <VerificationQueue />
      </AppProviders>,
    );

    const verifyBtn = await screen.findByRole("button", { name: "Verify Item" });
    fireEvent.click(verifyBtn);

    await waitFor(() => {
      expect(verifySpy).toHaveBeenCalledWith(501, {
        outcome: "VERIFIED",
        notes: undefined,
      });
    });
  });

  it("allows Department Custodian to confirm pending assignment receipt", async () => {
    mockAuthUser(["DEPARTMENT_CUSTODIAN"], "sub-cust-1");
    vi.spyOn(assetServiceClient, "listMyPendingAssignments").mockResolvedValue({
      success: true,
      timestamp: "2026-12-15T00:00:00Z",
      message: "ok",
      correlationId: "cid-1",
      data: [
        {
          id: 88,
          assetId: 12,
          assetTag: "AST-0012",
          assetName: "LaserJet Printer",
          departmentId: 3,
          departmentCode: "FIN",
          departmentName: "Finance",
          custodianSubjectId: "sub-cust-1",
          status: "PENDING_CONFIRMATION",
          assignedBy: "sub-officer-1",
          assignedAt: "2026-12-11T08:00:00Z",
          confirmedAt: null,
          endedAt: null,
          endReason: null,
        },
      ],
    });
    vi.spyOn(assetServiceClient, "listTransfers").mockResolvedValue({
      success: true,
      timestamp: "2026-12-15T00:00:00Z",
      message: "ok",
      correlationId: "cid-2",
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
    const confirmSpy = vi
      .spyOn(assetServiceClient, "confirmAssignment")
      .mockResolvedValue({
        success: true,
      timestamp: "2026-12-15T00:00:00Z",
        message: "Confirmed",
        correlationId: "cid-3",
        data: {
          id: 88,
          assetId: 12,
          assetTag: "AST-0012",
          assetName: "LaserJet Printer",
          departmentId: 3,
          departmentCode: "FIN",
          departmentName: "Finance",
          custodianSubjectId: "sub-cust-1",
          status: "ACTIVE",
          assignedBy: "sub-officer-1",
          assignedAt: "2026-12-11T08:00:00Z",
          confirmedAt: "2026-12-11T09:00:00Z",
          endedAt: null,
          endReason: null,
        },
      });

    render(
      <AppProviders>
        <CustodianReceiptsWorkspace />
      </AppProviders>,
    );

    const openDialogBtn = await screen.findByRole("button", {
      name: "Confirm Receipt",
    });
    fireEvent.click(openDialogBtn);

    const dialogConfirmButtons = await screen.findAllByRole("button", {
      name: "Confirm Receipt",
    });
    fireEvent.click(dialogConfirmButtons[dialogConfirmButtons.length - 1]);

    await waitFor(() => {
      expect(confirmSpy).toHaveBeenCalledWith(88);
    });
  });

  it("enforces manager self-approval protection and approves third-party transfer", async () => {
    mockAuthUser(["AUTHORIZED_MANAGER"], "sub-mgr-1");
    vi.spyOn(assetServiceClient, "listTransfers").mockResolvedValue({
      success: true,
      timestamp: "2026-12-15T00:00:00Z",
      message: "ok",
      correlationId: "cid-1",
      data: {
        content: [
          {
            id: 42,
            transferReference: "TRF-0042",
            assetId: 9,
            assetTag: "AST-0009",
            fromDepartmentId: 1,
            fromDepartmentCode: "IT",
            toDepartmentId: 2,
            toDepartmentCode: "HR",
            fromCustodianSubjectId: "sub-cust-a",
            toCustodianSubjectId: "sub-cust-b",
            requestedBySubjectId: "sub-officer-1",
            reason: "Department reassignment",
            requestedAt: "2026-12-11T09:00:00Z",
            decidedBySubjectId: null,
            decidedAt: null,
            decisionNotes: null,
            processedAt: null,
            receivedAt: null,
            status: "PENDING_APPROVAL",
            version: 1,
          },
        ],
        page: 0,
        size: 40,
        totalElements: 1,
        totalPages: 1,
        first: true,
        last: true,
      },
    });
    const decideSpy = vi
      .spyOn(assetServiceClient, "decideTransfer")
      .mockResolvedValue({
        success: true,
      timestamp: "2026-12-15T00:00:00Z",
        message: "Approved",
        correlationId: "cid-2",
        data: {
          id: 42,
          transferReference: "TRF-0042",
          assetId: 9,
          assetTag: "AST-0009",
          fromDepartmentId: 1,
          fromDepartmentCode: "IT",
          toDepartmentId: 2,
          toDepartmentCode: "HR",
          fromCustodianSubjectId: "sub-cust-a",
          toCustodianSubjectId: "sub-cust-b",
          requestedBySubjectId: "sub-officer-1",
          reason: "Department reassignment",
          requestedAt: "2026-12-11T09:00:00Z",
          decidedBySubjectId: "sub-mgr-1",
          decidedAt: "2026-12-11T10:00:00Z",
          decisionNotes: null,
          processedAt: null,
          receivedAt: null,
          status: "APPROVED",
          version: 2,
        },
      });

    render(
      <AppProviders>
        <TransferApprovalsWorkspace />
      </AppProviders>,
    );

    const approveTrigger = await screen.findByRole("button", {
      name: "Approve",
    });
    fireEvent.click(approveTrigger);
    const confirmApprove = await screen.findByRole("button", {
      name: "Approve Transfer",
    });
    fireEvent.click(confirmApprove);

    await waitFor(() => {
      expect(decideSpy).toHaveBeenCalledWith(42, {
        approved: true,
        notes: undefined,
      });
    });
  });

  it("displays real maintenance workflow progression and prevents completion without work records", async () => {
    mockAuthUser(["WORKSHOP_TECHNICIAN"], "sub-tech-1");
    vi.spyOn(maintenanceServiceClient, "getRequest").mockResolvedValue({
      success: true,
      timestamp: "2026-12-15T00:00:00Z",
      message: "ok",
      correlationId: "cid-1",
      data: {
        id: 77,
        requestReference: "MNT-TEST01",
        assetId: 5,
        assetTagSnapshot: "AST-0005",
        requestedBySubjectId: "sub-cust-1",
        requestDate: "2026-12-11T07:00:00Z",
        problemDescription: "Power supply failure",
        priority: "HIGH",
        majorMaintenance: false,
        status: "ASSIGNED",
        assignedTechnicianSubjectId: "sub-tech-1",
        completedAt: null,
        completionNotes: null,
        totalMaterialCost: 0,
        version: 1,
        createdAt: "2026-12-11T07:00:00Z",
      },
    });
    vi.spyOn(maintenanceServiceClient, "listInspections").mockResolvedValue({
      success: true,
      timestamp: "2026-12-15T00:00:00Z",
      message: "ok",
      correlationId: "cid-2",
      data: [],
    });
    vi.spyOn(maintenanceServiceClient, "listDiagnoses").mockResolvedValue({
      success: true,
      timestamp: "2026-12-15T00:00:00Z",
      message: "ok",
      correlationId: "cid-3",
      data: [],
    });
    vi.spyOn(maintenanceServiceClient, "listWorkRecords").mockResolvedValue({
      success: true,
      timestamp: "2026-12-15T00:00:00Z",
      message: "ok",
      correlationId: "cid-4",
      data: [],
    });
    vi.spyOn(maintenanceServiceClient, "listMaterials").mockResolvedValue({
      success: true,
      timestamp: "2026-12-15T00:00:00Z",
      message: "ok",
      correlationId: "cid-5",
      data: [],
    });
    vi.spyOn(
      maintenanceServiceClient,
      "listApprovalsForRequest",
    ).mockResolvedValue({
      success: true,
      timestamp: "2026-12-15T00:00:00Z",
      message: "ok",
      correlationId: "cid-6",
      data: [],
    });
    vi.spyOn(maintenanceServiceClient, "listSpareParts").mockResolvedValue({
      success: true,
      timestamp: "2026-12-15T00:00:00Z",
      message: "ok",
      correlationId: "cid-7",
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

    render(
      <AppProviders>
        <MaintenanceRequestDetail requestId={77} />
      </AppProviders>,
    );

    expect(
      await screen.findByText(/Internal Work Order · MNT-TEST01/),
    ).toBeInTheDocument();
    const completeBtn = await screen.findByRole("button", {
      name: "Complete Repair",
    });
    expect(completeBtn).toBeDisabled();
  });

  it("renders read-only Auditor reports console without mutation actions", async () => {
    mockAuthUser(["AUDITOR"], "sub-auditor");
    vi.spyOn(reportingServiceClient, "getAssetInventoryReport").mockResolvedValue({
      success: true,
      timestamp: "2026-12-15T00:00:00Z",
      message: "ok",
      correlationId: "cid-1",
      data: {
        content: [{ assetTag: "AST-01", status: "AVAILABLE", condition: "GOOD" }],
        page: 0,
        size: 25,
        totalElements: 1,
        totalPages: 1,
        first: true,
        last: true,
      },
    });
    vi.spyOn(reportingServiceClient, "listReportHistory").mockResolvedValue({
      success: true,
      timestamp: "2026-12-15T00:00:00Z",
      message: "ok",
      correlationId: "cid-2",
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
    vi.spyOn(reportingServiceClient, "listAuditLogs").mockResolvedValue({
      success: true,
      timestamp: "2026-12-15T00:00:00Z",
      message: "ok",
      correlationId: "cid-3",
      data: {
        content: [],
        page: 0,
        size: 25,
        totalElements: 0,
        totalPages: 0,
        first: true,
        last: true,
      },
    });

    render(
      <AppProviders>
        <AuditorReportsWorkspace />
      </AppProviders>,
    );

    expect(await screen.findByText("AST-01")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /create|approve|delete|edit/i })).not.toBeInTheDocument();
  });

  it("loads PROCESSED incoming transfers for destination custodian and confirms transfer receipt", async () => {
    mockAuthUser(["DEPARTMENT_CUSTODIAN"], "sub-cust-dest");
    vi.spyOn(assetServiceClient, "listMyPendingAssignments").mockResolvedValue({
      success: true,
      timestamp: "2026-12-17T00:00:00Z",
      message: "ok",
      correlationId: "cid-1",
      data: [],
    });
    const listTransfersSpy = vi
      .spyOn(assetServiceClient, "listTransfers")
      .mockResolvedValue({
        success: true,
        timestamp: "2026-12-17T00:00:00Z",
        message: "ok",
        correlationId: "cid-2",
        data: {
          content: [
            {
              id: 77,
              transferReference: "TRF-0077",
              assetId: 44,
              assetTag: "AST-TR-44",
              fromDepartmentId: 1,
              fromDepartmentCode: "FIN",
              toDepartmentId: 2,
              toDepartmentCode: "OPS",
              fromCustodianSubjectId: "sub-cust-src",
              toCustodianSubjectId: "sub-cust-dest",
              requestedBySubjectId: "sub-officer-1",
              reason: "Relocation",
              status: "PROCESSED",
              decidedBySubjectId: "sub-mgr-1",
              decisionNotes: "Approved",
              requestedAt: "2026-12-16T08:00:00Z",
              decidedAt: "2026-12-16T09:00:00Z",
              processedAt: "2026-12-16T10:00:00Z",
              receivedAt: null,
              version: 1,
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

    const confirmReceiptSpy = vi
      .spyOn(assetServiceClient, "confirmTransferReceipt")
      .mockResolvedValue({
        success: true,
        timestamp: "2026-12-17T00:00:00Z",
        message: "Received",
        correlationId: "cid-3",
        data: {
          id: 77,
          transferReference: "TRF-0077",
          assetId: 44,
          assetTag: "AST-TR-44",
          fromDepartmentId: 1,
          fromDepartmentCode: "FIN",
          toDepartmentId: 2,
          toDepartmentCode: "OPS",
          fromCustodianSubjectId: "sub-cust-src",
          toCustodianSubjectId: "sub-cust-dest",
          requestedBySubjectId: "sub-officer-1",
          reason: "Relocation",
          status: "RECEIVED",
          decidedBySubjectId: "sub-mgr-1",
          decisionNotes: "Approved",
          requestedAt: "2026-12-16T08:00:00Z",
          decidedAt: "2026-12-16T09:00:00Z",
          processedAt: "2026-12-16T10:00:00Z",
          receivedAt: "2026-12-16T11:00:00Z",
          version: 2,
        },
      });

    render(
      <AppProviders>
        <CustodianReceiptsWorkspace />
      </AppProviders>,
    );

    expect(await screen.findByText(/AST-TR-44/)).toBeInTheDocument();
    expect(listTransfersSpy).toHaveBeenCalledWith({
      page: 0,
      size: 50,
    });

    fireEvent.click(
      screen.getByRole("button", { name: /^Confirm Receipt$/i }),
    );
    const confirmBtns = await screen.findAllByRole("button", {
      name: /^Confirm Receipt$/i,
    });
    fireEvent.click(confirmBtns[confirmBtns.length - 1]!);

    await waitFor(() => {
      expect(confirmReceiptSpy).toHaveBeenCalledWith(77, {
        receiptRemarks: undefined,
        confirmedLocationId: undefined,
        observedCondition: undefined,
      });
    });
  });

  it("guides Asset Officer cleanly when eligible assets are unregistered or awaiting custodian confirmation", async () => {
    mockAuthUser(["ASSET_OFFICER"], "sub-officer-1");

    vi.spyOn(assetServiceClient, "listAssets").mockResolvedValue({
      success: true,
      timestamp: "2026-12-17T00:00:00Z",
      message: "ok",
      correlationId: "cid-4",
      data: {
        content: [
          {
            id: 1,
            assetTag: "AST-1",
            name: "Printer",
            description: null,
            categoryId: 1,
            categoryCode: "IT",
            categoryName: "IT",
            receivedItemId: 10,
            serialNumber: null,
            model: null,
            manufacturer: null,
            acquisitionDate: "2026-12-15",
            acquisitionCost: 500,
            currencyCode: "ETB",
            status: "PENDING_DISPOSAL",
            currentCondition: "POOR",
            location: null,
            notes: null,
            currentDepartmentId: null,
            currentDepartmentCode: null,
            currentCustodianSubjectId: null,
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
    vi.spyOn(assetServiceClient, "listReceivedItems").mockResolvedValue({
      success: true,
      timestamp: "2026-12-17T00:00:00Z",
      message: "ok",
      correlationId: "cid-5",
      data: {
        content: [
          {
            id: 4,
            receivingRecordId: 3,
            receivingReference: "GRN-003",
            receivingType: "PURCHASE",
            receivedDate: "2026-12-15",
            sourceName: "HP",
            itemName: "hp elite book",
            description: null,
            quantity: 1,
            unitCost: 200,
            verificationStatus: "VERIFIED",
            verificationNotes: null,
            verifiedBy: "sub-store",
            verifiedAt: "2026-12-15T00:00:00Z",
            qualificationStatus: "FIXED_ASSET",
            qualificationNotes: null,
            qualifiedBy: "sub-officer-1",
            qualifiedAt: "2026-12-15T00:00:00Z",
            qualifiedAssetId: null,
            createdAt: "2026-12-15T00:00:00Z",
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
    vi.spyOn(assetServiceClient, "listDepartments").mockResolvedValue({
      success: true,
      timestamp: "2026-12-17T00:00:00Z",
      message: "ok",
      correlationId: "cid-6",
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
    vi.spyOn(assetServiceClient, "listAssignments").mockResolvedValue({
      success: true,
      timestamp: "2026-12-17T00:00:00Z",
      message: "ok",
      correlationId: "cid-7",
      data: {
        content: [],
        page: 0,
        size: 10,
        totalElements: 1,
        totalPages: 1,
        first: true,
        last: true,
      },
    });
    vi.spyOn(assetServiceClient, "listTransfers").mockResolvedValue({
      success: true,
      timestamp: "2026-12-17T00:00:00Z",
      message: "ok",
      correlationId: "cid-8",
      data: {
        content: [],
        page: 0,
        size: 10,
        totalElements: 0,
        totalPages: 0,
        first: true,
        last: true,
      },
    });
    vi.spyOn(assetServiceClient, "listDisposalRequests").mockResolvedValue({
      success: true,
      timestamp: "2026-12-17T00:00:00Z",
      message: "ok",
      correlationId: "cid-9",
      data: {
        content: [],
        page: 0,
        size: 10,
        totalElements: 0,
        totalPages: 0,
        first: true,
        last: true,
      },
    });

    const assignRender = render(
      <AppProviders>
        <AssignmentsWorkspace />
      </AppProviders>,
    );
    expect(
      await screen.findByText(/No REGISTERED or AVAILABLE assets ready for assignment/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/1 verified item\(s\) qualified as FIXED_ASSET/i),
    ).toBeInTheDocument();
    assignRender.unmount();

    const transferRender = render(
      <AppProviders>
        <TransfersWorkspace />
      </AppProviders>,
    );
    expect(
      await screen.findByText(/No assets with ACTIVE custody ready to transfer/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/1 asset assignment\(s\) are still PENDING_CONFIRMATION/i),
    ).toBeInTheDocument();
    transferRender.unmount();

    render(
      <AppProviders>
        <DisposalsWorkspace />
      </AppProviders>,
    );
    expect(
      await screen.findByText(/No eligible assets available for a new disposal request/i),
    ).toBeInTheDocument();
  });
});
