import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AssetDetailView } from "@/features/asset-management/components/asset-detail-view";
import { RegistrationWorkspace } from "@/features/asset-registration/registration-workspace";
import * as authHook from "@/features/authentication/hooks/use-auth";
import { assetServiceClient } from "@/services/asset-service";
import { itamOpsServiceClient } from "@/services/itam-ops-service";
import { maintenanceServiceClient } from "@/services/maintenance-service";
import { AppProviders } from "@/shared/providers/AppProviders";

function okPage<T>(content: T[]) {
  return {
    success: true,
    message: "OK",
    timestamp: "2026-12-23T00:00:00Z",
    correlationId: "corr-hw",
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
    timestamp: "2026-12-23T00:00:00Z",
    correlationId: "corr-hw",
    data,
  };
}

const laptopModel = {
  id: 21,
  modelCode: "MOD-LAT5440",
  modelName: "Latitude 5440",
  manufacturer: "Dell",
  categoryId: 1,
  categoryCode: "LAPTOP",
  categoryName: "Laptop",
  productNumber: "LAT-5440",
  defaultWarrantyMonths: 36,
  description: "Enterprise laptop",
  active: true,
  linkedAssetCount: 1,
  createdAt: "2026-12-01T00:00:00Z",
  updatedAt: null,
};

const desktopModel = {
  id: 22,
  modelCode: "MOD-OPT7010",
  modelName: "OptiPlex 7010",
  manufacturer: "Dell",
  categoryId: 2,
  categoryCode: "DESKTOP",
  categoryName: "Desktop",
  productNumber: "OPT-7010",
  defaultWarrantyMonths: 36,
  description: "Desktop workstation",
  active: true,
  linkedAssetCount: 0,
  createdAt: "2026-12-01T00:00:00Z",
  updatedAt: null,
};

describe("Hardware Model integration across Registration & Asset Register", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(authHook, "useAuth").mockReturnValue({
      user: {
        id: "officer-1",
        name: "Asset Officer",
        username: "officer",
        email: "officer@itam.local",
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
    vi.spyOn(assetServiceClient, "listCategories").mockResolvedValue(
      okPage([
        {
          id: 1,
          code: "LAPTOP",
          name: "Laptop",
          description: null,
          categoryType: "HARDWARE",
          active: true,
          version: 0,
          createdAt: "2026-12-01T00:00:00Z",
          updatedAt: "2026-12-01T00:00:00Z",
        },
        {
          id: 2,
          code: "DESKTOP",
          name: "Desktop",
          description: null,
          categoryType: "HARDWARE",
          active: true,
          version: 0,
          createdAt: "2026-12-01T00:00:00Z",
          updatedAt: "2026-12-01T00:00:00Z",
        },
      ]),
    );
    vi.spyOn(itamOpsServiceClient, "listHardwareModels").mockResolvedValue(
      okPage([laptopModel, desktopModel]),
    );
    vi.spyOn(itamOpsServiceClient, "listLocations").mockResolvedValue(
      okPage([
        {
          id: 10,
          code: "IT-STORE",
          name: "IT Store Room",
          parentLocationId: null,
          parentLocationName: null,
          address: "HQ Floor 2",
          description: null,
          active: true,
          assetCount: 2,
          createdAt: "2026-12-01T00:00:00Z",
          updatedAt: null,
        },
      ]),
    );
  });

  it("registers multiple physical devices with independent specs under one model", async () => {
    vi.spyOn(assetServiceClient, "listReceivedItems").mockImplementation(
      async (params) => {
        if (params?.qualificationStatus === "FIXED_ASSET") {
          return okPage([
            {
              id: 8,
              receivingRecordId: 8,
              receivingReference: "GRN-008",
              receivingType: "PURCHASE",
              sourceName: "Dell Direct",
              receivedDate: "2026-12-20",
              itemName: "Dell Laptop Batch",
              itemType: "HARDWARE",
              description: "Batch delivery",
              quantity: 2,
              unitCost: 1200,
              serialNumber: "SN-UNIT-1",
              model: "Old Text",
              manufacturer: "Old Mfg",
              itemCondition: "NEW",
              verificationStatus: "VERIFIED",
              verificationNotes: null,
              verifiedBy: "store-1",
              verifiedAt: "2026-12-20T00:00:00Z",
              qualificationStatus: "FIXED_ASSET",
              qualificationNotes: null,
              qualifiedBy: "officer-1",
              qualifiedAt: "2026-12-20T00:00:00Z",
              qualifiedAssetId: null,
              registeredAssetCount: 0,
              remainingAssetQuantity: 2,
              createdAt: "2026-12-20T00:00:00Z",
            },
          ]);
        }
        return okPage([]);
      },
    );

    const batchSpy = vi
      .spyOn(assetServiceClient, "registerAssetBatch")
      .mockResolvedValue(
        okSingle([
          {
            id: 100,
            assetTag: "AST-0001",
            name: "Dell Laptop Batch",
            description: "Batch delivery",
            categoryId: 1,
            categoryCode: "LAPTOP",
            categoryName: "Laptop",
            receivedItemId: 8,
            serialNumber: "SN-UNIT-1",
            model: "Latitude 5440",
            manufacturer: "Dell",
            acquisitionDate: "2026-12-20",
            acquisitionCost: 1200,
            currencyCode: "ETB",
            status: "AVAILABLE",
            currentCondition: "NEW",
            location: "IT Store Room",
            notes: null,
            currentDepartmentId: null,
            currentDepartmentCode: null,
            currentCustodianSubjectId: null,
            hardwareModelId: 21,
            hardwareModelCode: "MOD-LAT5440",
            hardwareModelName: "Latitude 5440",
            processor: "Core i5",
            ramSpec: "8 GB",
            storageSpec: "256 GB",
            version: 0,
            createdAt: "2026-12-23T00:00:00Z",
            updatedAt: "2026-12-23T00:00:00Z",
          },
          {
            id: 101,
            assetTag: "AST-0002",
            name: "Dell Laptop Batch",
            description: "Batch delivery",
            categoryId: 1,
            categoryCode: "LAPTOP",
            categoryName: "Laptop",
            receivedItemId: 8,
            serialNumber: "SN-UNIT-2",
            model: "Latitude 5440",
            manufacturer: "Dell",
            acquisitionDate: "2026-12-20",
            acquisitionCost: 1200,
            currencyCode: "ETB",
            status: "AVAILABLE",
            currentCondition: "NEW",
            location: "IT Store Room",
            notes: null,
            currentDepartmentId: null,
            currentDepartmentCode: null,
            currentCustodianSubjectId: null,
            hardwareModelId: 21,
            hardwareModelCode: "MOD-LAT5440",
            hardwareModelName: "Latitude 5440",
            processor: "Core i7",
            ramSpec: "16 GB",
            storageSpec: "512 GB",
            version: 0,
            createdAt: "2026-12-23T00:00:00Z",
            updatedAt: "2026-12-23T00:00:00Z",
          },
        ]),
      );

    render(
      <AppProviders>
        <RegistrationWorkspace />
      </AppProviders>,
    );

    fireEvent.click(
      await screen.findByRole("button", { name: /Prepare Registration/i }),
    );

    // Submitting without hardware model is blocked
    fireEvent.click(
      screen.getByRole("button", { name: "Register Asset" }),
    );
    expect(
      await screen.findByText(/Please select a hardware model\./i),
    ).toBeInTheDocument();
    expect(batchSpy).not.toHaveBeenCalled();

    // Selecting hardware model links the model without copying device-level specs
    const modelTrigger = screen.getByRole("combobox", {
      name: "Hardware Model",
    });
    await waitFor(() => expect(modelTrigger).not.toBeDisabled());
    fireEvent.click(modelTrigger);
    fireEvent.click(
      await screen.findByRole("option", {
        name: /Dell Latitude 5440 \(MOD-LAT5440\)/,
      }),
    );

    // Enter distinct specs for Device #1
    const cpuInputs1 = screen.getAllByLabelText("Processor");
    const ramInputs1 = screen.getAllByLabelText("RAM");
    fireEvent.change(cpuInputs1[0], { target: { value: "Core i5" } });
    fireEvent.change(ramInputs1[0], { target: { value: "8 GB" } });

    // Add Device #2 (now at remaining limit 2/2, so button disables)
    const addBtn = screen.getByRole("button", { name: /Add Another Device/i });
    fireEvent.click(addBtn);
    expect(addBtn).toBeDisabled();

    const serialInputs = screen.getAllByLabelText("Serial Number");
    const cpuInputs = screen.getAllByLabelText("Processor");
    const ramInputs = screen.getAllByLabelText("RAM");
    fireEvent.change(serialInputs[1], { target: { value: "SN-UNIT-2" } });
    fireEvent.change(cpuInputs[1], { target: { value: "Core i7" } });
    fireEvent.change(ramInputs[1], { target: { value: "16 GB" } });

    fireEvent.click(
      screen.getByRole("button", { name: "Register 2 Devices" }),
    );

    await waitFor(() => {
      expect(batchSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          receivedItemId: 8,
          hardwareModelId: 21,
          categoryId: 1,
          devices: [
            expect.objectContaining({
              serialNumber: "SN-UNIT-1",
              processor: "Core i5",
              ramSpec: "8 GB",
            }),
            expect.objectContaining({
              serialNumber: "SN-UNIT-2",
              processor: "Core i7",
              ramSpec: "16 GB",
            }),
          ],
        }),
      );
    });

    expect(
      await screen.findByText(/2 Asset\(s\) Registered \(AST-0001, AST-0002\)/i),
    ).toBeInTheDocument();
  });

  it("links an existing unlinked laptop asset only to compatible active models in AssetDetailView", async () => {
    vi.spyOn(assetServiceClient, "getAsset").mockResolvedValue(
      okSingle({
        id: 7,
        assetTag: "IT-8-2026",
        name: "Dell Latitude",
        description: null,
        categoryId: 1,
        categoryCode: "LAPTOP",
        categoryName: "Laptop",
        receivedItemId: 8,
        serialNumber: "SN-EXIST-1",
        model: "latitude2323",
        manufacturer: "Dell",
        acquisitionDate: "2026-12-01",
        acquisitionCost: 12000,
        currencyCode: "ETB",
        status: "AVAILABLE",
        currentCondition: "GOOD",
        location: "HQ",
        notes: null,
        currentDepartmentId: null,
        currentDepartmentCode: null,
        currentCustodianSubjectId: null,
        hardwareModelId: null,
        hardwareModelCode: null,
        hardwareModelName: null,
        version: 0,
        createdAt: "2026-12-01T00:00:00Z",
        updatedAt: "2026-12-01T00:00:00Z",
      }),
    );
    vi.spyOn(assetServiceClient, "listAssetDocuments").mockResolvedValue(
      okSingle([]),
    );
    vi.spyOn(assetServiceClient, "listConditionHistory").mockResolvedValue(
      okPage([]),
    );
    vi.spyOn(assetServiceClient, "listAssetAssignments").mockResolvedValue(
      okPage([]),
    );
    vi.spyOn(
      maintenanceServiceClient,
      "getAssetMaintenanceHistory",
    ).mockResolvedValue(okSingle([]));
    vi.spyOn(assetServiceClient, "getLifecycleHistory").mockResolvedValue(
      okSingle([]),
    );
    const updateSpy = vi
      .spyOn(assetServiceClient, "updateAssetMetadata")
      .mockResolvedValue(
        okSingle({
          id: 7,
          assetTag: "IT-8-2026",
          name: "Dell Latitude",
          description: null,
          categoryId: 1,
          categoryCode: "LAPTOP",
          categoryName: "Laptop",
          receivedItemId: 8,
          serialNumber: "SN-EXIST-1",
          model: "latitude2323",
          manufacturer: "Dell",
          acquisitionDate: "2026-12-01",
          acquisitionCost: 12000,
          currencyCode: "ETB",
          status: "AVAILABLE",
          currentCondition: "GOOD",
          location: "HQ",
          notes: null,
          currentDepartmentId: null,
          currentDepartmentCode: null,
          currentCustodianSubjectId: null,
          hardwareModelId: 21,
          hardwareModelCode: "MOD-LAT5440",
          hardwareModelName: "Latitude 5440",
          version: 1,
          createdAt: "2026-12-01T00:00:00Z",
          updatedAt: "2026-12-23T00:00:00Z",
        }),
      );

    render(
      <AppProviders>
        <AssetDetailView assetId={7} mode="officer" backHref="/assets/register" />
      </AppProviders>,
    );

    expect(
      await screen.findByText(/Not linked to a hardware model yet/i),
    ).toBeInTheDocument();

    const linkTrigger = screen.getByRole("combobox", {
      name: "Link Hardware Model",
    });
    await waitFor(() => expect(linkTrigger).not.toBeDisabled());
    fireEvent.click(linkTrigger);

    // Compatible Laptop model appears; incompatible Desktop model is excluded
    expect(
      await screen.findByRole("option", {
        name: /Dell Latitude 5440 \(MOD-LAT5440\)/,
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("option", { name: /OptiPlex 7010/i }),
    ).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("option", {
        name: /Dell Latitude 5440 \(MOD-LAT5440\)/,
      }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Save Model Link" }));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith(7, { hardwareModelId: 21 });
    });
  });
});

