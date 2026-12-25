import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AiItSupportAssistant } from "@/features/custodian/ai-support/ai-it-support-assistant";
import { SUGGESTED_QUESTIONS } from "@/features/custodian/ai-support/ai-support.constants";
import { assetServiceClient } from "@/services/asset-service";
import { maintenanceServiceClient } from "@/services/maintenance-service";
import { AppProviders } from "@/shared/providers/AppProviders";

vi.mock("@/features/authentication/hooks/use-auth", () => ({
  useAuth: () => ({
    user: {
      id: "cust-1",
      name: "Abebe Kebede",
      username: "custodian1",
      email: "cust1@itam.local",
      roles: ["DEPARTMENT_CUSTODIAN"],
    },
    roles: ["DEPARTMENT_CUSTODIAN"],
    isAuthenticated: true,
    isLoading: false,
  }),
}));

describe("AI IT Support Assistant (live backend integration)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(assetServiceClient, "listAssets").mockResolvedValue({
      success: true,
      timestamp: "2026-12-25T09:00:00Z",
      message: "ok",
      correlationId: "cid-ai-1",
      data: {
        content: [
          {
            id: 101,
            assetTag: "IT-101",
            name: "Dell Latitude 5440",
            description: null,
            categoryId: 1,
            categoryCode: "LAPTOP",
            categoryName: "Laptop",
            receivedItemId: null,
            serialNumber: "SN-101",
            model: "Latitude 5440",
            manufacturer: "Dell",
            acquisitionDate: null,
            acquisitionCost: null,
            currencyCode: "USD",
            status: "ASSIGNED",
            currentCondition: "GOOD",
            location: null,
            notes: null,
            currentDepartmentId: 1,
            currentDepartmentCode: "IT",
            currentCustodianSubjectId: "cust-1",
            version: 1,
            createdAt: "2026-12-01T00:00:00Z",
            updatedAt: "2026-12-01T00:00:00Z",
          },
        ],
        page: 0,
        size: 50,
        totalElements: 1,
        totalPages: 1,
        first: true,
        last: true,
      },
    });
  });

  it("opens, minimizes, restores, and closes the floating chat window", async () => {
    render(
      <AppProviders>
        <AiItSupportAssistant />
      </AppProviders>,
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Open AI IT Support Assistant" }),
    );

    expect(
      await screen.findByRole("dialog", { name: "AI IT Support Assistant" }),
    ).toBeInTheDocument();
    expect(await screen.findByText(/IT-101 · Laptop/)).toBeInTheDocument();
    expect(screen.getByText(/Dell Latitude 5440/)).toBeInTheDocument();

    for (const q of SUGGESTED_QUESTIONS) {
      expect(screen.getByRole("button", { name: q })).toBeInTheDocument();
    }

    fireEvent.click(
      screen.getByRole("button", { name: "Minimize AI IT Support Assistant" }),
    );
    expect(
      screen.queryByRole("dialog", { name: "AI IT Support Assistant" }),
    ).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Restore AI IT Support Assistant" }),
    );
    expect(
      await screen.findByRole("dialog", { name: "AI IT Support Assistant" }),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Close AI IT Support Assistant" }),
    );
    expect(
      screen.getByRole("button", { name: "Open AI IT Support Assistant" }),
    ).toBeInTheDocument();
  });

  it("calls live AI backend endpoint and submits a real maintenance request when unresolved", async () => {
    const aiSpy = vi
      .spyOn(maintenanceServiceClient, "aiSupportChat")
      .mockResolvedValue({
        success: true,
        timestamp: "2026-12-25T10:00:00Z",
        message: "ok",
        correlationId: "cid-ai-chat",
        data: {
          content: "Let's check the wireless adapter on IT-101.",
          steps: ["Toggle Wi-Fi off and on.", "Forget and reconnect to the network."],
          followUpPrompt: "Is IT-101 connected now?",
          showResolutionActions: true,
          model: "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free",
          assetTag: "IT-101",
          assetName: "Dell Latitude 5440",
        },
      });

    const createReqSpy = vi
      .spyOn(maintenanceServiceClient, "createRequest")
      .mockResolvedValue({
        success: true,
        timestamp: "2026-12-25T10:01:00Z",
        message: "created",
        correlationId: "cid-mnt-1",
        data: {
          id: 501,
          requestReference: "MNT-AI501",
          assetId: 101,
          assetTagSnapshot: "IT-101",
          requestedBySubjectId: "cust-1",
          requestDate: "2026-12-25T10:01:00Z",
          problemDescription: "My laptop cannot connect to Wi-Fi.",
          priority: "MEDIUM",
          majorMaintenance: false,
          status: "REQUESTED",
          assignedTechnicianSubjectId: null,
          completedAt: null,
          completionNotes: null,
          totalMaterialCost: 0,
          version: 0,
          createdAt: "2026-12-25T10:01:00Z",
        },
      });

    render(
      <AppProviders>
        <AiItSupportAssistant />
      </AppProviders>,
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Open AI IT Support Assistant" }),
    );
    await screen.findByText(/IT-101 · Laptop/);

    fireEvent.click(
      screen.getByRole("button", {
        name: "My laptop cannot connect to Wi-Fi.",
      }),
    );

    await waitFor(() => {
      expect(aiSpy).toHaveBeenCalledWith({
        assetId: 101,
        message: "My laptop cannot connect to Wi-Fi.",
        history: [],
      });
    });

    expect(
      await screen.findByText("Let's check the wireless adapter on IT-101."),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/nvidia\/nemotron-3-nano-omni-30b-a3b-reasoning:free/),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Still Unresolved" }));
    fireEvent.click(
      await screen.findByRole("button", { name: "Create Maintenance Request" }),
    );
    fireEvent.click(
      await screen.findByRole("button", { name: "Submit Maintenance Request" }),
    );

    await waitFor(() => {
      expect(createReqSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          assetId: 101,
          priority: "MEDIUM",
          majorMaintenance: false,
        }),
      );
    });
    expect(await screen.findByText("Submitted: MNT-AI501")).toBeInTheDocument();
  });

  it("shows honest empty state without demo assets when custodian has no assigned devices", async () => {
    vi.spyOn(assetServiceClient, "listAssets").mockResolvedValue({
      success: true,
      timestamp: "2026-12-25T09:00:00Z",
      message: "ok",
      correlationId: "cid-ai-empty",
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

    render(
      <AppProviders>
        <AiItSupportAssistant />
      </AppProviders>,
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Open AI IT Support Assistant" }),
    );

    expect(
      await screen.findByText("No hardware assets assigned yet"),
    ).toBeInTheDocument();
    expect(screen.queryByText("Sample")).not.toBeInTheDocument();
    expect(screen.queryByText(/IT-DEMO-001/)).not.toBeInTheDocument();
  });
});
