import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

vi.mock("@/features/asset-checkin/camera-barcode-scanner", () => ({
  CameraBarcodeScanner: ({
    onDetected,
    onSwitchToManual,
  }: {
    onDetected: (tag: string) => void;
    onSwitchToManual?: () => void;
  }) => (
    <div data-testid="mock-camera-scanner">
      <button type="button" onClick={() => onDetected("AST-0025")}>
        Simulate Code 128 Decode
      </button>
      <button type="button" onClick={() => onSwitchToManual?.()}>
        Fallback Manual
      </button>
    </div>
  ),
}));

vi.mock("jsbarcode", () => ({
  default: vi.fn(),
}));

import * as authHook from "@/features/authentication/hooks/use-auth";
import { AssetCheckInWorkspace } from "@/features/asset-checkin/asset-check-in-workspace";
import { assetCheckInServiceClient } from "@/services/asset-checkin-service";
import { assetServiceClient } from "@/services/asset-service";
import { maintenanceServiceClient } from "@/services/maintenance-service";
import { AssetBarcodeLabel } from "@/shared/components/branding/asset-barcode-label";
import { AppProviders } from "@/shared/providers/AppProviders";

function okSingle<T>(data: T) {
  return {
    success: true,
    message: "OK",
    timestamp: "2026-12-31T00:00:00Z",
    correlationId: "corr-chk",
    data,
  };
}

function okPage<T>(content: T[]) {
  return {
    success: true,
    message: "OK",
    timestamp: "2026-12-31T00:00:00Z",
    correlationId: "corr-chk",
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

const verifiedSample = {
  assetId: 25,
  assetTag: "AST-0025",
  assetName: "Dell Latitude 5440",
  hardwareModel: "Latitude 5440",
  serialNumber: "SN-0025",
  categoryId: 1,
  categoryName: "Laptop",
  currentAssetStatus: "ASSIGNED" as const,
  currentAssetCondition: "GOOD" as const,
  manufacturer: "Dell",
  description: "Corporate laptop",
  processor: "Intel i7",
  ramSpec: "16GB",
  storageSpec: "512GB NVMe",
  operatingSystem: "Windows 11 Pro",
  otherSpecs: null,
  location: "HQ Floor 3",
  acquisitionDate: "2026-01-10",
  acquisitionType: "PURCHASE",
  warrantyStartDate: "2026-01-10",
  warrantyExpiryDate: "2029-01-10",
  assignmentId: 90,
  assignedAt: "2026-12-01T10:00:00Z",
  departmentId: 2,
  departmentCode: "FIN",
  departmentName: "Finance",
  employeeSubjectId: "emp-25",
  employeeId: 15,
  employeeCode: "EMP-0015",
  employeeName: "Selam Tesfaye",
  activeDeviceLicenseCount: 0,
  issuedAccessories: [
    {
      inventoryItemId: 5,
      sku: "CHG-65W",
      name: "Laptop Charger",
      unitOfMeasure: "pcs",
      netQuantity: 1,
    },
  ],
  existingDraftReturnId: null,
  existingDraftReturnRef: null,
};

const receiptDraftRecord = {
  id: 7,
  returnReference: "RET-0007",
  status: "DRAFT_INSPECTION" as const,
  channel: "OFFICER_CHECK_IN",
  assetId: 25,
  assetTag: "AST-0025",
  assetName: "Dell Latitude 5440",
  hardwareModel: "Latitude 5440",
  serialNumber: "SN-0025",
  categoryName: "Laptop",
  currentAssetStatus: "ASSIGNED" as const,
  currentAssetCondition: "GOOD" as const,
  manufacturer: "Dell",
  location: "HQ Floor 3",
  acquisitionDate: "2026-01-10",
  acquisitionType: "PURCHASE",
  warrantyExpiryDate: "2029-01-10",
  assignmentId: 90,
  assignedAt: "2026-12-01T10:00:00Z",
  assignmentStatus: "ACTIVE",
  departmentId: 2,
  departmentCode: "FIN",
  departmentName: "Finance",
  employeeId: 15,
  employeeCode: "EMP-0015",
  employeeName: "Selam Tesfaye",
  employeeSubjectId: "emp-25",
  returnReason: "Replacement",
  returnReasonCode: "REPLACEMENT" as const,
  physicalReceiptConfirmed: true,
  physicalReceiptConfirmedAt: "2026-12-31T09:58:00Z",
  physicalReceiptConfirmedBySubjectId: "officer-1",
  tagMatchesDatabase: true,
  serialModelVerified: true,
  actualPresenterName: "Selam Tesfaye",
  actualPresenterSubjectId: "emp-25",
  thirdPartyReturn: false,
  discrepancyNotes: null,
  inspectionCondition: null,
  inspectionComments: null,
  inspectedBySubjectId: null,
  inspectedAt: null,
  acknowledgmentStatus: "PENDING" as const,
  acknowledgmentComments: null,
  acknowledgedBySubjectId: null,
  acknowledgedAt: null,
  unavailableReason: null,
  witnessInformation: null,
  confirmedBySubjectId: null,
  confirmedAt: null,
  confirmationNotes: null,
  readinessStatus: "PENDING",
  maintenanceRequestId: null,
  maintenanceRequestReference: null,
  maintenanceReferralStatus: "NONE" as const,
  maintenanceReferralError: null,
  activeDeviceLicenseCount: 0,
  accessories: [],
  attachments: [],
  readinessAssessment: null,
  physicalChecklist: [],
  functionalChecks: [],
};

const inspectedDraftRecord = {
  ...receiptDraftRecord,
  inspectionCondition: "GOOD" as const,
  inspectionComments: "Clean unit",
  inspectedBySubjectId: "officer-1",
  inspectedAt: "2026-12-31T10:00:00Z",
  physicalChecklist: [
    { itemKey: "screen", label: "Screen / Display", status: "OK" },
  ],
  functionalChecks: [
    { checkKey: "powers_on", label: "Powers On & Boots", result: "PASS" as const },
  ],
};

describe("Asset Check-In Workspace (7-Stage Flow)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(authHook, "useAuth").mockReturnValue({
      user: {
        id: "officer-1",
        name: "Officer",
        username: "officer1",
        email: null,
        roles: ["ASSET_OFFICER"],
        permissions: ["ASSET_RETURN_CONFIRM", "ASSET_READ"],
      },
      roles: ["ASSET_OFFICER"],
      status: "authenticated",
      isLoading: false,
      isAuthenticated: true,
      isSessionExpired: false,
      refreshSession: vi.fn(),
      defaultDashboardRoute: "/assets",
    });
    vi.spyOn(assetCheckInServiceClient, "listCheckIns").mockResolvedValue(
      okPage([]),
    );
    vi.spyOn(assetServiceClient, "listAssetDocuments").mockResolvedValue(
      okSingle([]),
    );
  });

  it("executes all 7 stages using manual lookup, receipt confirmation, inspection, acknowledgment, confirm, and receipt barcode label", async () => {
    const verifySpy = vi
      .spyOn(assetCheckInServiceClient, "verifyAssetTag")
      .mockResolvedValue(okSingle(verifiedSample));
    const receiptSpy = vi
      .spyOn(assetCheckInServiceClient, "saveReceipt")
      .mockResolvedValue(okSingle(receiptDraftRecord));
    const saveInspSpy = vi
      .spyOn(assetCheckInServiceClient, "saveInspection")
      .mockResolvedValue(okSingle(inspectedDraftRecord));
    const ackSpy = vi
      .spyOn(assetCheckInServiceClient, "saveAcknowledgment")
      .mockResolvedValue(
        okSingle({ ...inspectedDraftRecord, acknowledgmentStatus: "AGREED" }),
      );
    const confirmSpy = vi
      .spyOn(assetCheckInServiceClient, "confirmCheckIn")
      .mockResolvedValue(
        okSingle({
          ...inspectedDraftRecord,
          status: "CONFIRMED",
          currentAssetStatus: "UNAVAILABLE",
          acknowledgmentStatus: "AGREED",
          confirmedAt: "2026-12-31T10:15:00Z",
          confirmedBySubjectId: "officer-1",
        }),
      );

    render(
      <AppProviders>
        <AssetCheckInWorkspace />
      </AppProviders>,
    );

    // Stage 1: Identify Asset (Manual Entry)
    fireEvent.change(screen.getByPlaceholderText(/e\.g\. AST-0025/i), {
      target: { value: "AST-0025" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Verify Asset/i }));

    // Stage 2: Verify Asset real DB specs
    expect(await screen.findByText(/Intel i7/i)).toBeInTheDocument();
    expect(screen.getByText(/Selam Tesfaye/i)).toBeInTheDocument();
    expect(verifySpy).toHaveBeenCalledWith("AST-0025");

    fireEvent.click(
      screen.getByRole("button", { name: /Proceed to Physical Receipt/i }),
    );

    // Stage 3: Physical Receipt Confirmation
    fireEvent.click(screen.getByLabelText(/Asset is physically present/i));
    fireEvent.click(
      screen.getByLabelText(/Physical asset tag matches database/i),
    );
    fireEvent.click(screen.getByLabelText(/Serial number & model verified/i));
    fireEvent.click(
      screen.getByRole("button", {
        name: /Confirm Physical Receipt & Continue/i,
      }),
    );

    await waitFor(() => {
      expect(receiptSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          assetTag: "AST-0025",
          physicalReceiptConfirmed: true,
          tagMatchesDatabase: true,
          serialModelVerified: true,
          returnReasonCode: "REPLACEMENT",
          actualPresenterName: "Selam Tesfaye",
        }),
      );
    });

    // Stage 4: Physical & Functional Inspection
    expect(
      await screen.findByText(/Physical Inspection Checklist/i),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Save Inspection/i }));
    await waitFor(() => {
      expect(saveInspSpy).toHaveBeenCalled();
    });
    fireEvent.click(
      await screen.findByRole("button", { name: /Proceed to Acknowledgment/i }),
    );

    // Stage 5: Acknowledgment
    fireEvent.click(
      await screen.findByRole("button", {
        name: /Save Acknowledgment & Review/i,
      }),
    );
    await waitFor(() => {
      expect(ackSpy).toHaveBeenCalledWith(7, {
        status: "AGREED",
        comments: undefined,
        unavailableReason: undefined,
        witnessInformation: undefined,
      });
    });

    // Stage 6: Review & Confirm
    expect(
      await screen.findByText(/Final Review & Confirm Check-In/i),
    ).toBeInTheDocument();
    fireEvent.click(
      await screen.findByRole("button", { name: /Confirm Check-In/i }),
    );
    await waitFor(() => {
      expect(confirmSpy).toHaveBeenCalledWith(7, undefined);
    });

    // Stage 7: Receipt, Barcode Label & Readiness
    expect(
      await screen.findByText(/Return Receipt — RET-0007/i),
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(/Code 128 barcode for asset tag AST-0025/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Post-Return Readiness Assessment/i),
    ).toBeInTheDocument();
  });

  it("routes Camera Scan decode through the exact same shared lookup endpoint", async () => {
    const verifySpy = vi
      .spyOn(assetCheckInServiceClient, "verifyAssetTag")
      .mockResolvedValue(okSingle(verifiedSample));

    render(
      <AppProviders>
        <AssetCheckInWorkspace />
      </AppProviders>,
    );

    fireEvent.click(screen.getByRole("button", { name: /Camera Scan/i }));
    fireEvent.click(
      await screen.findByRole("button", { name: /Simulate Code 128 Decode/i }),
    );

    expect(await screen.findByText(/Intel i7/i)).toBeInTheDocument();
    expect(verifySpy).toHaveBeenCalledWith("AST-0025");
  });

  it("requires discrepancy notes for third-party returns on Stage 3", async () => {
    vi.spyOn(assetCheckInServiceClient, "verifyAssetTag").mockResolvedValue(
      okSingle(verifiedSample),
    );
    const receiptSpy = vi.spyOn(assetCheckInServiceClient, "saveReceipt");

    render(
      <AppProviders>
        <AssetCheckInWorkspace />
      </AppProviders>,
    );

    fireEvent.change(screen.getByPlaceholderText(/e\.g\. AST-0025/i), {
      target: { value: "AST-0025" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Verify Asset/i }));
    fireEvent.click(
      await screen.findByRole("button", {
        name: /Proceed to Physical Receipt/i,
      }),
    );

    fireEvent.click(screen.getByLabelText(/Asset is physically present/i));
    fireEvent.click(
      screen.getByLabelText(/Physical asset tag matches database/i),
    );
    fireEvent.click(screen.getByLabelText(/Serial number & model verified/i));
    fireEvent.click(screen.getByLabelText(/Returned by a third party/i));
    fireEvent.click(
      screen.getByRole("button", {
        name: /Confirm Physical Receipt & Continue/i,
      }),
    );

    expect(
      await screen.findByText(/Discrepancy notes required/i),
    ).toBeInTheDocument();
    expect(receiptSpy).not.toHaveBeenCalled();
  });

  it("shows verification error when asset tag is empty", async () => {
    render(
      <AppProviders>
        <AssetCheckInWorkspace />
      </AppProviders>,
    );

    fireEvent.click(screen.getByRole("button", { name: /Verify Asset/i }));
    expect(
      await screen.findByText(/Asset tag required/i),
    ).toBeInTheDocument();
  });

  it("renders AssetBarcodeLabel with PNG download button", () => {
    render(
      <AssetBarcodeLabel
        assetTag="AST-0099"
        assetName="HP EliteBook"
        serialNumber="SN-99"
      />,
    );
    expect(
      screen.getByLabelText(/Code 128 barcode for asset tag AST-0099/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Download PNG/i }),
    ).toBeInTheDocument();
  });

  it("lets Asset Officer confirm receipt of a repaired check-in asset from Stage 7", async () => {
    const referredRecord = {
      ...inspectedDraftRecord,
      id: 2,
      returnReference: "RET-0002",
      status: "CONFIRMED" as const,
      assetTag: "IT-8-2026",
      currentAssetStatus: "UNDER_MAINTENANCE" as const,
      currentAssetCondition: "DAMAGED" as const,
      inspectionCondition: "DAMAGED" as const,
      acknowledgmentStatus: "AGREED" as const,
      confirmedAt: "2026-12-31T15:34:00Z",
      confirmedBySubjectId: "officer-1",
      maintenanceRequestId: 6,
      maintenanceRequestReference: "MNT-0003",
      maintenanceReferralStatus: "REFERRED" as const,
    };

    vi.spyOn(assetCheckInServiceClient, "listCheckIns").mockResolvedValue(
      okPage([referredRecord]),
    );
    const getMaintSpy = vi
      .spyOn(maintenanceServiceClient, "getRequest")
      .mockResolvedValueOnce(
        okSingle({
          id: 6,
          requestReference: "MNT-0003",
          assetId: 7,
          assetTagSnapshot: "IT-8-2026",
          requestedBySubjectId: "officer-1",
          requestDate: "2026-12-31T15:47:00Z",
          problemDescription: "Damaged screen",
          priority: "HIGH",
          status: "READY_FOR_COLLECTION",
          majorMaintenance: false,
          assignedTechnicianSubjectId: "tech-1",
          assignedBySubjectId: "admin-1",
          assignedAt: "2026-12-31T15:59:00Z",
          repairSummary: "Screen replaced",
          completionNotes: null,
          resultingAssetCondition: "GOOD",
          collectionLocationId: 1,
          collectionLocationCode: "WH-1",
          collectionLocationName: "Workshop Desk",
          receiptConfirmedBySubjectId: null,
          receiptConfirmedAt: null,
          reopenedFromRequestId: null,
          totalMaterialCost: 0,
          completedAt: "2026-12-31T16:05:00Z",
          createdAt: "2026-12-31T15:47:00Z",
          updatedAt: "2026-12-31T16:05:00Z",
          version: 1,
        }),
      )
      .mockResolvedValueOnce(
        okSingle({
          id: 6,
          requestReference: "MNT-0003",
          assetId: 7,
          assetTagSnapshot: "IT-8-2026",
          requestedBySubjectId: "officer-1",
          requestDate: "2026-12-31T15:47:00Z",
          problemDescription: "Damaged screen",
          priority: "HIGH",
          status: "CLOSED",
          majorMaintenance: false,
          assignedTechnicianSubjectId: "tech-1",
          assignedBySubjectId: "admin-1",
          assignedAt: "2026-12-31T15:59:00Z",
          repairSummary: "Screen replaced",
          completionNotes: null,
          resultingAssetCondition: "GOOD",
          collectionLocationId: 1,
          collectionLocationCode: "WH-1",
          collectionLocationName: "Workshop Desk",
          receiptConfirmedBySubjectId: "officer-1",
          receiptConfirmedAt: "2026-12-31T16:10:00Z",
          reopenedFromRequestId: null,
          totalMaterialCost: 0,
          completedAt: "2026-12-31T16:05:00Z",
          createdAt: "2026-12-31T15:47:00Z",
          updatedAt: "2026-12-31T16:10:00Z",
          version: 2,
        }),
      );
    const confirmReceiptSpy = vi
      .spyOn(maintenanceServiceClient, "confirmReceipt")
      .mockResolvedValue(
        okSingle({
          id: 6,
          requestReference: "MNT-0003",
          assetId: 7,
          assetTagSnapshot: "IT-8-2026",
          requestedBySubjectId: "officer-1",
          requestDate: "2026-12-31T15:47:00Z",
          problemDescription: "Damaged screen",
          priority: "HIGH",
          status: "CLOSED",
          majorMaintenance: false,
          assignedTechnicianSubjectId: "tech-1",
          assignedBySubjectId: "admin-1",
          assignedAt: "2026-12-31T15:59:00Z",
          repairSummary: "Screen replaced",
          completionNotes: null,
          resultingAssetCondition: "GOOD",
          collectionLocationId: 1,
          collectionLocationCode: "WH-1",
          collectionLocationName: "Workshop Desk",
          receiptConfirmedBySubjectId: "officer-1",
          receiptConfirmedAt: "2026-12-31T16:10:00Z",
          reopenedFromRequestId: null,
          totalMaterialCost: 0,
          completedAt: "2026-12-31T16:05:00Z",
          createdAt: "2026-12-31T15:47:00Z",
          updatedAt: "2026-12-31T16:10:00Z",
          version: 2,
        }),
      );
    vi.spyOn(assetCheckInServiceClient, "getCheckIn").mockResolvedValue(
      okSingle({
        ...referredRecord,
        currentAssetStatus: "AVAILABLE" as const,
        currentAssetCondition: "GOOD" as const,
      }),
    );

    render(
      <AppProviders>
        <AssetCheckInWorkspace />
      </AppProviders>,
    );

    fireEvent.click(screen.getByRole("tab", { name: /Check-In History/i }));
    expect(
      await screen.findByText(/Return Condition \/ Ack/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/Live Condition:/i)).toBeInTheDocument();
    fireEvent.click(
      await screen.findByRole("button", { name: /Open Receipt \/ Status/i }),
    );

    expect(
      await screen.findByText(/Repair complete — ready for verification/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/Workshop Desk/i)).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: /Confirm Repaired Asset Receipt/i }),
    );

    await waitFor(() => {
      expect(confirmReceiptSpy).toHaveBeenCalledWith(6, { remarks: undefined });
      expect(getMaintSpy).toHaveBeenCalledWith(6);
    });
    expect(
      await screen.findByText(/Repair verified — IT-8-2026 is AVAILABLE/i),
    ).toBeInTheDocument();
  });
});
