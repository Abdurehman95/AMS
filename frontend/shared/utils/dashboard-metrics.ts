import type { Asset, AssetCondition, AssetStatus } from "@/entities/asset";
import type { Department } from "@/entities/department/model/department.types";
import type { Employee } from "@/entities/employee/model/employee.types";
import type {
  MaintenanceRequest,
  MaintenanceStatus,
} from "@/entities/maintenance/model/maintenance.types";
import type { KeycloakActorUser } from "@/services/keycloak-admin/client";
import type { StatusTone } from "@/shared/components/data-display/status-badge";
import { APPLICATION_ROLES, ROLE_LABELS } from "@/shared/constants/roles";

export type AnalyticsDateRange = "ALL" | "7D" | "30D" | "90D";

export interface ChartDatum {
  key: string;
  label: string;
  count: number;
  tone: StatusTone;
}

export interface MaintenancePerformanceMetrics {
  total: number;
  completed: number;
  inProgress: number;
  pending: number;
  rejectedOrCancelled: number;
  completionRatePct: number;
  inProgressPct: number;
  pendingPct: number;
}

export interface DepartmentAnalyticsRow {
  departmentId: number;
  code: string;
  name: string;
  active: boolean;
  assetCount: number;
  employeeCount: number;
}

export function getAssetStatusTone(status: AssetStatus | string): StatusTone {
  switch (status) {
    case "AVAILABLE":
      return "success";
    case "ASSIGNED":
    case "REGISTERED":
      return "info";
    case "UNDER_MAINTENANCE":
    case "PENDING_DISPOSAL":
      return "warning";
    case "DISPOSED":
    case "UNAVAILABLE":
      return "danger";
    default:
      return "neutral";
  }
}

export function getAssetConditionTone(
  condition: AssetCondition | string,
): StatusTone {
  switch (condition) {
    case "NEW":
    case "GOOD":
      return "success";
    case "FAIR":
      return "info";
    case "POOR":
      return "warning";
    case "DAMAGED":
      return "danger";
    default:
      return "neutral";
  }
}

export function getMaintenanceStatusTone(
  status: MaintenanceStatus | string,
): StatusTone {
  switch (status) {
    case "COMPLETED":
    case "APPROVED":
      return "success";
    case "IN_PROGRESS":
    case "INSPECTED":
    case "DIAGNOSED":
    case "ASSIGNED":
      return "info";
    case "REQUESTED":
    case "PENDING_APPROVAL":
      return "warning";
    case "APPROVAL_REJECTED":
    case "CANCELLED":
      return "danger";
    default:
      return "neutral";
  }
}

export function aggregateAssetStatusDistribution(
  assets: readonly Asset[],
): ChartDatum[] {
  const counts = new Map<AssetStatus, number>();
  for (const asset of assets) {
    counts.set(asset.status, (counts.get(asset.status) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([status, count]) => ({
      key: status,
      label: status.replaceAll("_", " "),
      count,
      tone: getAssetStatusTone(status),
    }))
    .sort((a, b) => b.count - a.count);
}

export function aggregateAssetCategoryDistribution(
  assets: readonly Asset[],
): ChartDatum[] {
  const counts = new Map<string, number>();
  for (const asset of assets) {
    const label = asset.categoryName || asset.categoryCode || "Uncategorized";
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([label, count]) => ({
      key: label,
      label,
      count,
      tone: "info" as StatusTone,
    }))
    .sort((a, b) => b.count - a.count);
}

export function aggregateAssetConditionDistribution(
  assets: readonly Asset[],
): ChartDatum[] {
  const counts = new Map<AssetCondition, number>();
  for (const asset of assets) {
    counts.set(
      asset.currentCondition,
      (counts.get(asset.currentCondition) ?? 0) + 1,
    );
  }
  return Array.from(counts.entries())
    .map(([condition, count]) => ({
      key: condition,
      label: condition,
      count,
      tone: getAssetConditionTone(condition),
    }))
    .sort((a, b) => b.count - a.count);
}

export function aggregateDepartmentAssetDistribution(
  assets: readonly Asset[],
): ChartDatum[] {
  const counts = new Map<string, number>();
  for (const asset of assets) {
    const dept = asset.currentDepartmentCode ?? "Unassigned";
    counts.set(dept, (counts.get(dept) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([dept, count]) => ({
      key: dept,
      label: dept,
      count,
      tone: (dept === "Unassigned" ? "neutral" : "info") as StatusTone,
    }))
    .sort((a, b) => b.count - a.count);
}

export function aggregateMaintenanceStatusDistribution(
  requests: readonly MaintenanceRequest[],
): ChartDatum[] {
  const counts = new Map<MaintenanceStatus, number>();
  for (const req of requests) {
    counts.set(req.status, (counts.get(req.status) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([status, count]) => ({
      key: status,
      label: status.replaceAll("_", " "),
      count,
      tone: getMaintenanceStatusTone(status),
    }))
    .sort((a, b) => b.count - a.count);
}

export function isWithinDateRange(
  isoOrDate: string | null | undefined,
  range: AnalyticsDateRange,
  nowMs: number = Date.now(),
): boolean {
  if (range === "ALL") {
    return true;
  }
  if (!isoOrDate) {
    return false;
  }
  const parsed = Date.parse(isoOrDate);
  if (Number.isNaN(parsed)) {
    return false;
  }
  const days = range === "7D" ? 7 : range === "30D" ? 30 : 90;
  const cutoff = nowMs - days * 24 * 60 * 60 * 1000;
  return parsed >= cutoff;
}

export function computeMaintenancePerformance(
  requests: readonly MaintenanceRequest[],
): MaintenancePerformanceMetrics {
  const total = requests.length;
  let completed = 0;
  let inProgress = 0;
  let pending = 0;
  let rejectedOrCancelled = 0;

  for (const req of requests) {
    if (req.status === "COMPLETED") {
      completed += 1;
    } else if (
      req.status === "IN_PROGRESS" ||
      req.status === "APPROVED" ||
      req.status === "INSPECTED" ||
      req.status === "DIAGNOSED" ||
      req.status === "ASSIGNED"
    ) {
      inProgress += 1;
    } else if (req.status === "REQUESTED" || req.status === "PENDING_APPROVAL") {
      pending += 1;
    } else if (
      req.status === "APPROVAL_REJECTED" ||
      req.status === "CANCELLED"
    ) {
      rejectedOrCancelled += 1;
    }
  }

  const pct = (part: number) =>
    total > 0 ? Math.round((part / total) * 1000) / 10 : 0;

  return {
    total,
    completed,
    inProgress,
    pending,
    rejectedOrCancelled,
    completionRatePct: pct(completed),
    inProgressPct: pct(inProgress),
    pendingPct: pct(pending),
  };
}

export function aggregateActorCategoryDistribution(
  users: readonly KeycloakActorUser[],
): ChartDatum[] {
  const counts = new Map<string, number>();
  for (const role of APPLICATION_ROLES) {
    counts.set(role, 0);
  }
  for (const user of users) {
    for (const role of user.roles) {
      if (counts.has(role)) {
        counts.set(role, (counts.get(role) ?? 0) + 1);
      }
    }
  }

  return APPLICATION_ROLES.map((role) => ({
    key: role,
    label: ROLE_LABELS[role],
    count: counts.get(role) ?? 0,
    tone: role === "SYSTEM_ADMIN" ? "info" : "neutral",
  }));
}

export function buildDepartmentAnalytics(
  departments: readonly Department[],
  assets: readonly Asset[],
  employees: readonly Employee[],
): DepartmentAnalyticsRow[] {
  const assetCounts = new Map<number, number>();
  const employeeCounts = new Map<number, number>();

  for (const asset of assets) {
    if (asset.currentDepartmentId != null) {
      assetCounts.set(
        asset.currentDepartmentId,
        (assetCounts.get(asset.currentDepartmentId) ?? 0) + 1,
      );
    }
  }
  for (const emp of employees) {
    if (emp.departmentId != null) {
      employeeCounts.set(
        emp.departmentId,
        (employeeCounts.get(emp.departmentId) ?? 0) + 1,
      );
    }
  }

  return departments.map((dept) => ({
    departmentId: dept.id,
    code: dept.code,
    name: dept.name,
    active: dept.active,
    assetCount: assetCounts.get(dept.id) ?? 0,
    employeeCount: employeeCounts.get(dept.id) ?? 0,
  }));
}

