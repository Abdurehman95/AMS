import type { Asset, AssetCondition, AssetStatus } from "@/entities/asset";
import type {
  MaintenanceRequest,
  MaintenanceStatus,
} from "@/entities/maintenance/model/maintenance.types";
import type { StatusTone } from "@/shared/components/data-display/status-badge";

export interface ChartDatum {
  key: string;
  label: string;
  count: number;
  tone: StatusTone;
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

