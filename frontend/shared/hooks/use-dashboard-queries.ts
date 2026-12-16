"use client";

import { useQuery } from "@tanstack/react-query";
import {
  assetServiceClient,
  type AssetSearchParams,
  type AssignmentSearchParams,
  type DisposalSearchParams,
  type EmployeeSearchParams,
  type ReceivedItemSearchParams,
  type ReceivingSearchParams,
  type ReferenceListParams,
  type TransferSearchParams,
} from "@/services/asset-service";
import {
  maintenanceServiceClient,
  type MaintenanceSearchParams,
  type SparePartSearchParams,
} from "@/services/maintenance-service";
import {
  reportingServiceClient,
  type AuditLogSearchParams,
  type ReportHistoryParams,
} from "@/services/reporting-service";
import type { PaginationParams } from "@/services/types/api.types";

export const dashboardQueryKeys = {
  assets: (params?: AssetSearchParams) => ["dashboard", "assets", params] as const,
  asset: (assetId: number) => ["dashboard", "asset", assetId] as const,
  assetDocuments: (assetId: number) =>
    ["dashboard", "asset", assetId, "documents"] as const,
  assetConditionHistory: (assetId: number, params?: PaginationParams) =>
    ["dashboard", "asset", assetId, "condition-history", params] as const,
  assetLifecycleHistory: (assetId: number) =>
    ["dashboard", "asset", assetId, "lifecycle-history"] as const,
  assetAssignments: (assetId: number, params?: PaginationParams) =>
    ["dashboard", "asset", assetId, "assignments", params] as const,
  assetDisposalHistory: (assetId: number) =>
    ["dashboard", "asset", assetId, "disposals"] as const,
  assetMaintenanceHistory: (assetId: number) =>
    ["dashboard", "asset", assetId, "maintenance-history"] as const,
  departments: (params?: ReferenceListParams) =>
    ["dashboard", "departments", params] as const,
  employees: (params?: EmployeeSearchParams) =>
    ["dashboard", "employees", params] as const,
  categories: (params?: ReferenceListParams) =>
    ["dashboard", "categories", params] as const,
  receivingRecords: (params?: ReceivingSearchParams) =>
    ["dashboard", "receiving-records", params] as const,
  receivingRecord: (id: number) =>
    ["dashboard", "receiving-record", id] as const,
  receivedItems: (params?: ReceivedItemSearchParams) =>
    ["dashboard", "received-items", params] as const,
  assignments: (params?: AssignmentSearchParams) =>
    ["dashboard", "assignments", params] as const,
  myPendingAssignments: () => ["dashboard", "assignments", "my-pending"] as const,
  transfers: (params?: TransferSearchParams) =>
    ["dashboard", "transfers", params] as const,
  disposals: (params?: DisposalSearchParams) =>
    ["dashboard", "disposals", params] as const,
  pendingDisposalApprovals: (params?: PaginationParams) =>
    ["dashboard", "disposals", "pending-approvals", params] as const,
  maintenanceRequests: (params?: MaintenanceSearchParams) =>
    ["dashboard", "maintenance", "requests", params] as const,
  maintenanceRequest: (requestId: number) =>
    ["dashboard", "maintenance", "request", requestId] as const,
  maintenanceInspections: (requestId: number) =>
    ["dashboard", "maintenance", "request", requestId, "inspections"] as const,
  maintenanceDiagnoses: (requestId: number) =>
    ["dashboard", "maintenance", "request", requestId, "diagnoses"] as const,
  maintenanceWorkRecords: (requestId: number) =>
    ["dashboard", "maintenance", "request", requestId, "work-records"] as const,
  maintenanceMaterials: (requestId: number) =>
    ["dashboard", "maintenance", "request", requestId, "materials"] as const,
  maintenanceApprovalsForRequest: (requestId: number) =>
    ["dashboard", "maintenance", "request", requestId, "approvals"] as const,
  pendingMaintenanceApprovals: (params?: PaginationParams) =>
    ["dashboard", "maintenance", "pending-approvals", params] as const,
  spareParts: (params?: SparePartSearchParams) =>
    ["dashboard", "maintenance", "spare-parts", params] as const,
  managementSummary: () => ["dashboard", "reports", "management-summary"] as const,
  auditLogs: (params?: AuditLogSearchParams) =>
    ["dashboard", "audit", "logs", params] as const,
  reportHistory: (params?: ReportHistoryParams) =>
    ["dashboard", "reports", "history", params] as const,
};

export function useAssetsQuery(params?: AssetSearchParams, enabled = true) {
  return useQuery({
    queryKey: dashboardQueryKeys.assets(params),
    queryFn: async () => (await assetServiceClient.listAssets(params)).data,
    enabled,
  });
}

export function useDepartmentsQuery(params?: ReferenceListParams, enabled = true) {
  return useQuery({
    queryKey: dashboardQueryKeys.departments(params),
    queryFn: async () =>
      (await assetServiceClient.listDepartments(params)).data,
    enabled,
  });
}

export function useEmployeesQuery(params?: EmployeeSearchParams, enabled = true) {
  return useQuery({
    queryKey: dashboardQueryKeys.employees(params),
    queryFn: async () => (await assetServiceClient.listEmployees(params)).data,
    enabled,
  });
}

export function useCategoriesQuery(params?: ReferenceListParams, enabled = true) {
  return useQuery({
    queryKey: dashboardQueryKeys.categories(params),
    queryFn: async () => (await assetServiceClient.listCategories(params)).data,
    enabled,
  });
}

export function useReceivingRecordsQuery(
  params?: ReceivingSearchParams,
  enabled = true,
) {
  return useQuery({
    queryKey: dashboardQueryKeys.receivingRecords(params),
    queryFn: async () =>
      (await assetServiceClient.listReceivingRecords(params)).data,
    enabled,
  });
}

export function useReceivedItemsQuery(
  params?: ReceivedItemSearchParams,
  enabled = true,
) {
  return useQuery({
    queryKey: dashboardQueryKeys.receivedItems(params),
    queryFn: async () =>
      (await assetServiceClient.listReceivedItems(params)).data,
    enabled,
  });
}

export function useAssignmentsQuery(
  params?: AssignmentSearchParams,
  enabled = true,
) {
  return useQuery({
    queryKey: dashboardQueryKeys.assignments(params),
    queryFn: async () =>
      (await assetServiceClient.listAssignments(params)).data,
    enabled,
  });
}

export function useMyPendingAssignmentsQuery(enabled = true) {
  return useQuery({
    queryKey: dashboardQueryKeys.myPendingAssignments(),
    queryFn: async () =>
      (await assetServiceClient.listMyPendingAssignments()).data,
    enabled,
  });
}

export function useTransfersQuery(
  params?: TransferSearchParams,
  enabled = true,
) {
  return useQuery({
    queryKey: dashboardQueryKeys.transfers(params),
    queryFn: async () => (await assetServiceClient.listTransfers(params)).data,
    enabled,
  });
}

export function useDisposalRequestsQuery(
  params?: DisposalSearchParams,
  enabled = true,
) {
  return useQuery({
    queryKey: dashboardQueryKeys.disposals(params),
    queryFn: async () =>
      (await assetServiceClient.listDisposalRequests(params)).data,
    enabled,
  });
}

export function usePendingDisposalApprovalsQuery(
  params?: PaginationParams,
  enabled = true,
) {
  return useQuery({
    queryKey: dashboardQueryKeys.pendingDisposalApprovals(params),
    queryFn: async () =>
      (await assetServiceClient.listPendingDisposalApprovals(params)).data,
    enabled,
  });
}

export function useMaintenanceRequestsQuery(
  params?: MaintenanceSearchParams,
  enabled = true,
) {
  return useQuery({
    queryKey: dashboardQueryKeys.maintenanceRequests(params),
    queryFn: async () =>
      (await maintenanceServiceClient.listRequests(params)).data,
    enabled,
  });
}

export function usePendingMaintenanceApprovalsQuery(
  params?: PaginationParams,
  enabled = true,
) {
  return useQuery({
    queryKey: dashboardQueryKeys.pendingMaintenanceApprovals(params),
    queryFn: async () =>
      (await maintenanceServiceClient.listPendingApprovals(params)).data,
    enabled,
  });
}

export function useSparePartsQuery(
  params?: SparePartSearchParams,
  enabled = true,
) {
  return useQuery({
    queryKey: dashboardQueryKeys.spareParts(params),
    queryFn: async () =>
      (await maintenanceServiceClient.listSpareParts(params)).data,
    enabled,
  });
}

export function useManagementSummaryQuery(enabled = true) {
  return useQuery({
    queryKey: dashboardQueryKeys.managementSummary(),
    queryFn: async () =>
      (await reportingServiceClient.getManagementSummary()).data,
    enabled,
  });
}

export function useAuditLogsQuery(
  params?: AuditLogSearchParams,
  enabled = true,
) {
  return useQuery({
    queryKey: dashboardQueryKeys.auditLogs(params),
    queryFn: async () =>
      (await reportingServiceClient.listAuditLogs(params)).data,
    enabled,
  });
}

export function useReportHistoryQuery(
  params?: ReportHistoryParams,
  enabled = true,
) {
  return useQuery({
    queryKey: dashboardQueryKeys.reportHistory(params),
    queryFn: async () =>
      (await reportingServiceClient.listReportHistory(params)).data,
    enabled,
  });
}

export function useAssetQuery(assetId: number, enabled = true) {
  return useQuery({
    queryKey: dashboardQueryKeys.asset(assetId),
    queryFn: async () => (await assetServiceClient.getAsset(assetId)).data,
    enabled: enabled && Number.isFinite(assetId) && assetId > 0,
  });
}

export function useReceivingRecordQuery(recordId: number, enabled = true) {
  return useQuery({
    queryKey: dashboardQueryKeys.receivingRecord(recordId),
    queryFn: async () =>
      (await assetServiceClient.getReceivingRecord(recordId)).data,
    enabled: enabled && Number.isFinite(recordId) && recordId > 0,
  });
}

export function useMaintenanceRequestQuery(requestId: number, enabled = true) {
  return useQuery({
    queryKey: dashboardQueryKeys.maintenanceRequest(requestId),
    queryFn: async () =>
      (await maintenanceServiceClient.getRequest(requestId)).data,
    enabled: enabled && Number.isFinite(requestId) && requestId > 0,
  });
}

