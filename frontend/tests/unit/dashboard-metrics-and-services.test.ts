import { afterEach, describe, expect, it, vi } from "vitest";
import type { Asset } from "@/entities/asset";
import type { MaintenanceRequest } from "@/entities/maintenance/model/maintenance.types";
import { apiClient } from "@/services/api-client";
import { assetServiceClient } from "@/services/asset-service";
import { maintenanceServiceClient } from "@/services/maintenance-service";
import { reportingServiceClient } from "@/services/reporting-service";
import {
  aggregateActorCategoryDistribution,
  aggregateAssetCategoryDistribution,
  aggregateAssetConditionDistribution,
  aggregateAssetStatusDistribution,
  aggregateDepartmentAssetDistribution,
  aggregateMaintenanceStatusDistribution,
  buildDepartmentAnalytics,
  computeMaintenancePerformance,
  isWithinDateRange,
} from "@/shared/utils/dashboard-metrics";

const SAMPLE_ASSETS: Asset[] = [
  {
    id: 1,
    assetTag: "AST-001",
    name: "Dell Latitude 7440",
    description: null,
    categoryId: 10,
    categoryCode: "IT",
    categoryName: "IT Equipment",
    receivedItemId: 5,
    serialNumber: "SN-1",
    model: "7440",
    manufacturer: "Dell",
    acquisitionDate: "2026-01-10",
    acquisitionCost: 1500,
    currencyCode: "ETB",
    status: "ASSIGNED",
    currentCondition: "GOOD",
    location: "HQ-301",
    notes: null,
    currentDepartmentId: 1,
    currentDepartmentCode: "FIN",
    currentCustodianSubjectId: "cust-1",
    version: 1,
    createdAt: "2026-01-10T08:00:00Z",
    updatedAt: "2026-01-10T08:00:00Z",
  },
  {
    id: 2,
    assetTag: "AST-002",
    name: "Laser Printer",
    description: null,
    categoryId: 10,
    categoryCode: "IT",
    categoryName: "IT Equipment",
    receivedItemId: 6,
    serialNumber: "SN-2",
    model: "M404",
    manufacturer: "HP",
    acquisitionDate: "2026-02-05",
    acquisitionCost: 800,
    currencyCode: "ETB",
    status: "UNDER_MAINTENANCE",
    currentCondition: "DAMAGED",
    location: "Workshop",
    notes: null,
    currentDepartmentId: null,
    currentDepartmentCode: null,
    currentCustodianSubjectId: null,
    version: 1,
    createdAt: "2026-02-05T08:00:00Z",
    updatedAt: "2026-02-05T08:00:00Z",
  },
];

const SAMPLE_REQUESTS: MaintenanceRequest[] = [
  {
    id: 11,
    requestReference: "MNT-2026-001",
    assetId: 2,
    assetTagSnapshot: "AST-002",
    requestedBySubjectId: "cust-1",
    requestDate: "2026-03-01",
    problemDescription: "Paper jam sensor fault",
    priority: "HIGH",
    majorMaintenance: false,
    status: "IN_PROGRESS",
    assignedTechnicianSubjectId: "tech-1",
    completedAt: null,
    completionNotes: null,
    totalMaterialCost: null,
    version: 1,
    createdAt: "2026-03-01T10:00:00Z",
  },
  {
    id: 12,
    requestReference: "MNT-2026-002",
    assetId: 1,
    assetTagSnapshot: "AST-001",
    requestedBySubjectId: "officer-1",
    requestDate: "2026-03-02",
    problemDescription: "Battery diagnostic",
    priority: "LOW",
    majorMaintenance: false,
    status: "COMPLETED",
    assignedTechnicianSubjectId: "tech-1",
    completedAt: "2026-03-03T12:00:00Z",
    completionNotes: "Replaced battery",
    totalMaterialCost: 120,
    version: 2,
    createdAt: "2026-03-02T10:00:00Z",
  },
];

describe("Dashboard metric aggregators and typed service clients", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("aggregates asset status, category, condition, department, and maintenance distributions", () => {
    expect(aggregateAssetStatusDistribution(SAMPLE_ASSETS)).toEqual([
      { key: "ASSIGNED", label: "ASSIGNED", count: 1, tone: "info" },
      {
        key: "UNDER_MAINTENANCE",
        label: "UNDER MAINTENANCE",
        count: 1,
        tone: "warning",
      },
    ]);
    expect(aggregateAssetCategoryDistribution(SAMPLE_ASSETS)).toEqual([
      { key: "IT Equipment", label: "IT Equipment", count: 2, tone: "info" },
    ]);
    expect(aggregateAssetConditionDistribution(SAMPLE_ASSETS)).toEqual([
      { key: "GOOD", label: "GOOD", count: 1, tone: "success" },
      { key: "DAMAGED", label: "DAMAGED", count: 1, tone: "danger" },
    ]);
    expect(aggregateDepartmentAssetDistribution(SAMPLE_ASSETS)).toEqual([
      { key: "FIN", label: "FIN", count: 1, tone: "info" },
      { key: "Unassigned", label: "Unassigned", count: 1, tone: "neutral" },
    ]);
    expect(aggregateMaintenanceStatusDistribution(SAMPLE_REQUESTS)).toEqual([
      { key: "IN_PROGRESS", label: "IN PROGRESS", count: 1, tone: "info" },
      { key: "COMPLETED", label: "COMPLETED", count: 1, tone: "success" },
    ]);
  });

  it("calls expected /api/v1 endpoints cleanly via apiClient", async () => {
    const getSpy = vi.spyOn(apiClient, "get").mockResolvedValue({
      data: { success: true, message: "ok", data: { content: [], totalElements: 0 } },
    });

    await assetServiceClient.listReceivingRecords({
      receivingType: "PURCHASE",
      page: 0,
      size: 10,
    });
    expect(getSpy).toHaveBeenCalledWith("/api/v1/receiving-records", {
      params: { receivingType: "PURCHASE", page: 0, size: 10 },
    });

    await assetServiceClient.listMyPendingAssignments();
    expect(getSpy).toHaveBeenCalledWith("/api/v1/assignments/my-pending");

    await maintenanceServiceClient.listSpareParts({ status: "ACTIVE" });
    expect(getSpy).toHaveBeenCalledWith("/api/v1/maintenance/spare-parts", {
      params: { status: "ACTIVE" },
    });

    await reportingServiceClient.getManagementSummary();
    expect(getSpy).toHaveBeenCalledWith("/api/v1/reports/management/summary");
  });

  it("computes maintenance performance rates, 7-actor distribution, department analytics, and date ranges", () => {
    const perf = computeMaintenancePerformance(SAMPLE_REQUESTS);
    expect(perf).toEqual({
      total: 2,
      completed: 1,
      inProgress: 1,
      pending: 0,
      rejectedOrCancelled: 0,
      completionRatePct: 50,
      inProgressPct: 50,
      pendingPct: 0,
    });

    const actors = aggregateActorCategoryDistribution([
      {
        id: "u1",
        username: "admin",
        firstName: "A",
        lastName: "Admin",
        email: "a@x.local",
        enabled: true,
        createdTimestamp: 1700000000000,
        roles: ["SYSTEM_ADMIN", "AUDITOR"],
      },
      {
        id: "u2",
        username: "store",
        firstName: "S",
        lastName: "Store",
        email: "s@x.local",
        enabled: false,
        createdTimestamp: 1700000001000,
        roles: ["STORE_OFFICER"],
      },
    ]);
    expect(actors).toHaveLength(7);
    expect(actors.find((a) => a.key === "SYSTEM_ADMIN")?.count).toBe(1);
    expect(actors.find((a) => a.key === "STORE_OFFICER")?.count).toBe(1);
    expect(actors.find((a) => a.key === "AUDITOR")?.count).toBe(1);
    expect(actors.find((a) => a.key === "WORKSHOP_TECHNICIAN")?.count).toBe(0);

    const deptAnalytics = buildDepartmentAnalytics(
      [
        {
          id: 1,
          code: "FIN",
          name: "Finance",
          description: null,
          active: true,
          version: 1,
          createdAt: "2026-01-01T00:00:00Z",
          updatedAt: "2026-01-01T00:00:00Z",
        },
      ],
      SAMPLE_ASSETS,
      [
        {
          id: 9,
          employeeCode: "E9",
          fullName: "E Nine",
          email: "e9@x.local",
          phone: null,
          jobTitle: "Accountant",
          departmentId: 1,
          departmentCode: "FIN",
          departmentName: "Finance",
          keycloakUserId: null,
          active: true,
          version: 1,
          createdAt: "2026-01-01T00:00:00Z",
          updatedAt: "2026-01-01T00:00:00Z",
        },
      ],
    );
    expect(deptAnalytics[0]).toMatchObject({
      code: "FIN",
      assetCount: 1,
      employeeCount: 1,
    });

    const now = Date.parse("2026-03-10T00:00:00Z");
    expect(isWithinDateRange("2026-03-05T00:00:00Z", "7D", now)).toBe(true);
    expect(isWithinDateRange("2026-02-01T00:00:00Z", "7D", now)).toBe(false);
    expect(isWithinDateRange("2026-02-01T00:00:00Z", "ALL", now)).toBe(true);
  });
});

