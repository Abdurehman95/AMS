import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AdminDashboard } from "@/features/dashboards/admin/admin-dashboard";
import { AssetOfficerDashboard } from "@/features/dashboards/assets/asset-officer-dashboard";
import { AuditorDashboard } from "@/features/dashboards/auditor/auditor-dashboard";
import { CustodianDashboard } from "@/features/dashboards/custodian/custodian-dashboard";
import { WorkshopDashboard } from "@/features/dashboards/maintenance/workshop-dashboard";
import { ManagerDashboard } from "@/features/dashboards/manager/manager-dashboard";
import { StoreDashboard } from "@/features/dashboards/store/store-dashboard";
import { ApiClientError } from "@/services/api-client";
import { assetServiceClient } from "@/services/asset-service";
import { maintenanceServiceClient } from "@/services/maintenance-service";
import * as rbacService from "@/services/rbac-service";
import { reportingServiceClient } from "@/services/reporting-service";
import { AppProviders } from "@/shared/providers/AppProviders";

function pageEnvelope<T>(content: T[], totalElements = content.length) {
  return {
    success: true,
    message: "ok",
    timestamp: "2026-12-14T12:00:00Z",
    correlationId: "test-corr",
    data: {
      content,
      page: 0,
      size: 20,
      totalElements,
      totalPages: 1,
      first: true,
      last: true,
    },
  };
}

describe("P3 seven role-specific dashboards (data, empty, and error states)", () => {
  beforeEach(() => {
    vi.spyOn(assetServiceClient, "listAssets").mockResolvedValue(
      pageEnvelope([
        {
          id: 1,
          assetTag: "AST-100",
          name: "Workstation Desktop",
          description: null,
          categoryId: 1,
          categoryCode: "IT",
          categoryName: "IT Equipment",
          receivedItemId: 2,
          serialNumber: "SN-100",
          model: "OptiPlex",
          manufacturer: "Dell",
          acquisitionDate: "2026-10-01",
          acquisitionCost: 2100,
          currencyCode: "ETB",
          status: "ASSIGNED",
          currentCondition: "GOOD",
          location: "Room 202",
          notes: null,
          currentDepartmentId: 1,
          currentDepartmentCode: "ICT",
          currentCustodianSubjectId: "custodian-1",
          version: 1,
          createdAt: "2026-10-01T08:00:00Z",
          updatedAt: "2026-10-01T08:00:00Z",
        },
      ]),
    );
    vi.spyOn(assetServiceClient, "listDepartments").mockResolvedValue(
      pageEnvelope([
        {
          id: 1,
          code: "ICT",
          name: "Information Technology",
          description: null,
          active: true,
          version: 1,
          createdAt: "2026-01-01T00:00:00Z",
          updatedAt: "2026-01-01T00:00:00Z",
        },
      ]),
    );
    vi.spyOn(assetServiceClient, "listEmployees").mockResolvedValue(
      pageEnvelope([
        {
          id: 1,
          employeeCode: "EMP-001",
          fullName: "Abdurehman Seid",
          email: "abdurehmanseid856@gmail.com",
          phone: null,
          jobTitle: "System Administrator",
          departmentId: 1,
          departmentCode: "ICT",
          departmentName: "Information Technology",
          keycloakUserId: "ec95194b-3cb6-4075-9b9f-48336c6f38a9",
          active: true,
          version: 1,
          createdAt: "2026-12-15T00:00:00Z",
          updatedAt: "2026-12-15T00:00:00Z",
        },
      ]),
    );
    vi.spyOn(assetServiceClient, "listCategories").mockResolvedValue(
      pageEnvelope([
        {
          id: 1,
          code: "IT",
          name: "IT Equipment",
          description: null,
          active: true,
          version: 1,
          createdAt: "2026-01-01T00:00:00Z",
          updatedAt: "2026-01-01T00:00:00Z",
        },
      ]),
    );
    vi.spyOn(assetServiceClient, "listReceivingRecords").mockResolvedValue(
      pageEnvelope([
        {
          id: 5,
          receivingReference: "RCV-2026-01",
          receivingType: "PURCHASE",
          sourceReference: "PO-88",
          receivedDate: "2026-11-01",
          sourceName: "EthioTech",
          description: null,
          receivedBy: "store-1",
          status: "OPEN",
          items: [],
          createdAt: "2026-11-01T09:00:00Z",
        },
      ]),
    );
    vi.spyOn(assetServiceClient, "listReceivedItems").mockResolvedValue(
      pageEnvelope([
        {
          id: 8,
          receivingRecordId: 5,
          receivingReference: "RCV-2026-01",
          receivingType: "PURCHASE",
          receivedDate: "2026-11-01",
          sourceName: "EthioTech",
          itemName: "Network Switch",
          description: null,
          quantity: 4,
          unitCost: 450,
          verificationStatus: "PENDING",
          verificationNotes: null,
          verifiedBy: null,
          verifiedAt: null,
          qualificationStatus: "PENDING",
          qualificationNotes: null,
          qualifiedBy: null,
          qualifiedAt: null,
          qualifiedAssetId: null,
          createdAt: "2026-11-01T09:05:00Z",
        },
      ]),
    );
    vi.spyOn(assetServiceClient, "listAssignments").mockResolvedValue(
      pageEnvelope([
        {
          id: 21,
          assetId: 1,
          assetTag: "AST-100",
          assetName: "Workstation Desktop",
          departmentId: 1,
          departmentCode: "ICT",
          departmentName: "Information Technology",
          custodianSubjectId: "custodian-1",
          status: "ACTIVE",
          assignedBy: "asset-officer-1",
          assignedAt: "2026-10-02",
          confirmedAt: "2026-10-02T10:00:00Z",
          endedAt: null,
          endReason: null,
        },
      ]),
    );
    vi.spyOn(assetServiceClient, "listMyPendingAssignments").mockResolvedValue({
      success: true,
      message: "ok",
      timestamp: "2026-12-14T12:00:00Z",
      correlationId: null,
      data: [
        {
          id: 22,
          assetId: 1,
          assetTag: "AST-100",
          assetName: "Workstation Desktop",
          departmentId: 1,
          departmentCode: "ICT",
          departmentName: "Information Technology",
          custodianSubjectId: "custodian-1",
          status: "PENDING_CONFIRMATION",
          assignedBy: "asset-officer-1",
          assignedAt: "2026-12-01",
          confirmedAt: null,
          endedAt: null,
          endReason: null,
        },
      ],
    });
    vi.spyOn(assetServiceClient, "listTransfers").mockResolvedValue(
      pageEnvelope([
        {
          id: 31,
          transferReference: "TRF-0031",
          assetId: 1,
          assetTag: "AST-100",
          fromDepartmentId: 1,
          fromDepartmentCode: "ICT",
          toDepartmentId: 2,
          toDepartmentCode: "FIN",
          fromCustodianSubjectId: "custodian-1",
          toCustodianSubjectId: "custodian-2",
          requestedBySubjectId: "custodian-1",
          reason: "Reallocation",
          requestedAt: "2026-12-01T10:00:00Z",
          decidedBySubjectId: null,
          decidedAt: null,
          decisionNotes: null,
          processedAt: null,
          receivedAt: null,
          status: "PENDING_APPROVAL",
          version: 1,
        },
      ]),
    );
    vi.spyOn(assetServiceClient, "listDisposalRequests").mockResolvedValue(
      pageEnvelope([]),
    );
    vi.spyOn(assetServiceClient, "listPendingDisposalApprovals").mockResolvedValue(
      pageEnvelope([]),
    );

    vi.spyOn(maintenanceServiceClient, "listRequests").mockResolvedValue(
      pageEnvelope([
        {
          id: 41,
          requestReference: "MNT-2026-41",
          assetId: 1,
          assetTagSnapshot: "AST-100",
          requestedBySubjectId: "custodian-1",
          requestDate: "2026-12-03",
          problemDescription: "Power supply inspection",
          priority: "HIGH",
          majorMaintenance: true,
          status: "IN_PROGRESS",
          assignedTechnicianSubjectId: "tech-1",
          completedAt: null,
          completionNotes: null,
          totalMaterialCost: null,
          version: 1,
          createdAt: "2026-12-03T10:00:00Z",
        },
      ]),
    );
    vi.spyOn(maintenanceServiceClient, "listPendingApprovals").mockResolvedValue(
      pageEnvelope([
        {
          id: 51,
          maintenanceRequestId: 41,
          requestedBySubjectId: "tech-1",
          approvedBySubjectId: null,
          approvalStatus: "PENDING",
          approvalRemarks: null,
          requestedAt: "2026-12-04T08:00:00Z",
          decidedAt: null,
        },
      ]),
    );
    vi.spyOn(maintenanceServiceClient, "listSpareParts").mockResolvedValue(
      pageEnvelope([
        {
          id: 61,
          partCode: "SP-PSU-500",
          partName: "500W PSU Module",
          description: null,
          unitOfMeasure: "PCS",
          availableQuantity: 6,
          minimumQuantity: 2,
          unitCost: 90,
          status: "ACTIVE",
        },
      ]),
    );

    vi.spyOn(reportingServiceClient, "getManagementSummary").mockResolvedValue({
      success: true,
      message: "ok",
      timestamp: "2026-12-14T12:00:00Z",
      correlationId: null,
      data: {
        totalAssets: 12,
        totalAssignments: 9,
        totalTransfers: 3,
        totalMaintenanceRequests: 4,
        totalDisposals: 1,
        totalAuditEvents: 25,
        generatedAt: "2026-12-14T12:00:00Z",
      },
    });
    vi.spyOn(reportingServiceClient, "listAuditLogs").mockResolvedValue(
      pageEnvelope([
        {
          id: 71,
          eventId: "evt-71",
          serviceName: "asset-service",
          entityType: "ASSET",
          entityId: "1",
          action: "REGISTER_ASSET",
          performedBySubjectId: "officer-1",
          eventTimestamp: "2026-12-01T11:00:00Z",
          correlationId: "corr-71",
          result: "SUCCESS",
          details: {},
        },
      ]),
    );
    vi.spyOn(reportingServiceClient, "listReportHistory").mockResolvedValue(
      pageEnvelope([
        {
          id: 81,
          reportReference: "RPT-2026-81",
          reportType: "MANAGEMENT_SUMMARY",
          generatedBySubjectId: "auditor-1",
          generatedAt: "2026-12-05T12:00:00Z",
          periodStart: null,
          periodEnd: null,
          status: "GENERATED",
          filterSummary: "executive-summary",
          recordCount: 1,
        },
      ]),
    );
    vi.spyOn(rbacService, "fetchKeycloakDirectoryUsers").mockResolvedValue([
      {
        id: "kc-1",
        username: "abdurehman",
        firstName: "Abdurehman",
        lastName: "Seid",
        email: "abdurehman@asseterp.local",
        enabled: true,
        createdTimestamp: 1700000000000,
        roles: ["SYSTEM_ADMIN"],
      },
      {
        id: "kc-2",
        username: "officer1",
        firstName: "Yasin",
        lastName: "Teshome",
        email: "yasin@asseterp.local",
        enabled: false,
        createdTimestamp: 1700000001000,
        roles: ["ASSET_OFFICER"],
      },
    ]);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders SYSTEM_ADMIN analytics dashboard with KPI cards, charts, pending queue, and notifications", async () => {
    render(
      <AppProviders>
        <AdminDashboard currentDateLabel="Thursday, December 17, 2026" />
      </AppProviders>,
    );

    expect(screen.getByText("System Overview")).toBeInTheDocument();
    expect(screen.getByText("Thursday, December 17, 2026")).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getAllByText("REGISTER_ASSET · ASSET #1").length).toBeGreaterThanOrEqual(1);
    });
    expect(screen.getByText("Workstation Desktop")).toBeInTheDocument();
    expect(screen.getByText("Total System Users")).toBeInTheDocument();
    expect(screen.getByText("Active System Users")).toBeInTheDocument();
    expect(screen.getByText("Inactive System Users")).toBeInTheDocument();
    expect(screen.getByText("TRF-31")).toBeInTheDocument();
    expect(screen.getByText("MNT-APR-51")).toBeInTheDocument();
    expect(screen.getByText("MNT-2026-41")).toBeInTheDocument();
    expect(
      screen.getAllByText(/Registered assets and employees/i).length,
    ).toBeGreaterThanOrEqual(1);

    // Interactive chart legend filter toggles active filter chip cleanly
    const goodFilterBtn = screen.getByRole("button", { name: /GOOD/i });
    fireEvent.click(goodFilterBtn);
    expect(screen.getByRole("button", { name: /Filtered: GOOD/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Filtered: GOOD/i }));
    expect(screen.queryByRole("button", { name: /Filtered: GOOD/i })).not.toBeInTheDocument();
  });

  it("renders Unavailable instead of zero when Keycloak user BFF fails on AdminDashboard", async () => {
    vi.spyOn(rbacService, "fetchKeycloakDirectoryUsers").mockRejectedValue(
      new Error("Keycloak Admin BFF offline"),
    );

    render(
      <AppProviders>
        <AdminDashboard />
      </AppProviders>,
    );

    await waitFor(() => {
      expect(screen.getAllByText("Unavailable").length).toBeGreaterThanOrEqual(3);
    });
  });

  it("renders STORE_OFFICER dashboard with acquisitions, pending items, and spare parts", async () => {
    render(
      <AppProviders>
        <StoreDashboard />
      </AppProviders>,
    );

    await waitFor(() => {
      expect(
        screen.getAllByText("RCV-2026-01").length,
      ).toBeGreaterThanOrEqual(1);
    });
    expect(screen.getByText("Network Switch")).toBeInTheDocument();
    expect(screen.getByText("SP-PSU-500")).toBeInTheDocument();
  });

  it("renders ASSET_OFFICER dashboard with asset stats, registry, assignments, and transfers", async () => {
    render(
      <AppProviders>
        <AssetOfficerDashboard />
      </AppProviders>,
    );

    await waitFor(() => {
      expect(screen.getAllByText("AST-100").length).toBeGreaterThanOrEqual(2);
    });
    expect(screen.getByText("Asset Registry")).toBeInTheDocument();
  });

  it("renders DEPARTMENT_CUSTODIAN dashboard scoped to custodian pending and active items", async () => {
    render(
      <AppProviders>
        <CustodianDashboard custodianSubjectId="custodian-1" />
      </AppProviders>,
    );

    await waitFor(() => {
      expect(
        screen.getAllByText("Workstation Desktop").length,
      ).toBeGreaterThanOrEqual(2);
    });
    expect(screen.getByText("MNT-2026-41")).toBeInTheDocument();
  });

  it("renders WORKSHOP_TECHNICIAN dashboard strictly for internal workshop without outsourcing", async () => {
    render(
      <AppProviders>
        <WorkshopDashboard technicianSubjectId="tech-1" />
      </AppProviders>,
    );

    await waitFor(() => {
      expect(screen.getByText("MNT-2026-41")).toBeInTheDocument();
    });
    expect(screen.getByText("SP-PSU-500")).toBeInTheDocument();
    expect(document.body.textContent?.toLowerCase()).not.toContain(
      "outsource",
    );
  });

  it("renders AUTHORIZED_MANAGER dashboard combining transfer and maintenance approvals", async () => {
    render(
      <AppProviders>
        <ManagerDashboard />
      </AppProviders>,
    );

    await waitFor(() => {
      expect(screen.getByText("Request #41")).toBeInTheDocument();
    });
    expect(screen.getByText(/AST-100 \(ICT → FIN\)/)).toBeInTheDocument();
  });

  it("renders read-only AUDITOR dashboard with audit stream, report history, and working pagination", async () => {
    const auditLogsSpy = vi
      .spyOn(reportingServiceClient, "listAuditLogs")
      .mockResolvedValue({
        success: true,
        message: "ok",
        timestamp: "2026-12-14T12:00:00Z",
        correlationId: "test-corr",
        data: {
          content: [
            {
              id: 71,
              eventId: "evt-71",
              serviceName: "asset-service",
              entityType: "ASSET",
              entityId: "1",
              action: "REGISTER_ASSET",
              performedBySubjectId: "officer-1",
              eventTimestamp: "2026-12-01T11:00:00Z",
              correlationId: "corr-71",
              result: "SUCCESS",
              details: {},
            },
          ],
          page: 0,
          size: 10,
          totalElements: 25,
          totalPages: 3,
          first: true,
          last: false,
        },
      });

    render(
      <AppProviders>
        <AuditorDashboard />
      </AppProviders>,
    );

    await waitFor(() => {
      expect(screen.getByText("Register Asset")).toBeInTheDocument();
    });
    expect(screen.getByText("RPT-2026-81")).toBeInTheDocument();
    expect(screen.getByText(/25 audit events/i)).toBeInTheDocument();

    const nextButtons = screen.getAllByRole("button", { name: /Next page/i });
    fireEvent.click(nextButtons[0]);

    await waitFor(() => {
      expect(auditLogsSpy).toHaveBeenCalledWith(
        expect.objectContaining({ page: 1, size: 10 }),
      );
    });
  });

  it("renders explicit API error and retry states when backend services fail", async () => {
    vi.spyOn(reportingServiceClient, "getManagementSummary").mockRejectedValue(
      new ApiClientError({
        status: 503,
        title: "Unavailable",
        detail: "Reporting service unreachable.",
        errorCode: "SERVICE_UNAVAILABLE",
      }),
    );

    render(
      <AppProviders>
        <AdminDashboard />
      </AppProviders>,
    );

    await waitFor(
      () => {
        expect(
          screen.getByText("Reporting service unreachable."),
        ).toBeInTheDocument();
      },
      { timeout: 4000 },
    );
  });
});

