import type {
  AssetLifecycleReport,
  AuditLog,
  AuditOutboxEvent,
  AuditOutboxStatus,
  AuditOutboxSummary,
  ManagementSummary,
  ReportRecord,
} from "@/entities/reporting/model/reporting.types";
import { apiClient } from "@/services/api-client";
import type {
  ApiResponse,
  PageResponse,
  PaginationParams,
} from "@/services/types/api.types";

export type { ManagementSummary };

export interface AuditLogSearchParams extends PaginationParams {
  serviceName?: string;
  entityType?: string;
  entityId?: string;
  action?: string;
  performedBy?: string;
  employeeId?: string;
  businessReference?: string;
  assetTag?: string;
  result?: string;
  correlationId?: string;
  fromTimestamp?: string;
  toTimestamp?: string;
}

export interface ReportHistoryParams extends PaginationParams {
  reportType?: string;
  generatedBy?: string;
}

export interface InventoryReportParams extends PaginationParams {
  status?: string;
  condition?: string;
  categoryId?: number;
  departmentId?: number;
  from?: string;
  to?: string;
}

export interface AssignmentReportParams extends PaginationParams {
  departmentId?: number;
  status?: string;
}

export interface TransferReportParams extends PaginationParams {
  status?: string;
}

export interface ConditionReportParams extends PaginationParams {
  condition?: string;
}

export interface MaintenanceReportParams extends PaginationParams {
  assetId?: number;
  status?: string;
  priority?: string;
}

export interface DisposalReportParams extends PaginationParams {
  from?: string;
  to?: string;
}

export interface SoftwareUtilizationReportParams extends PaginationParams {
  status?: string;
  licenseType?: string;
}

export const reportingServiceClient = {
  async getManagementSummary() {
    const response = await apiClient.get<ApiResponse<ManagementSummary>>(
      "/api/v1/reports/management/summary",
    );
    return response.data;
  },

  async getAssetInventoryReport(params?: InventoryReportParams) {
    const response = await apiClient.get<
      ApiResponse<PageResponse<Record<string, unknown>>>
    >("/api/v1/reports/assets/inventory", { params });
    return response.data;
  },

  async getAssignmentReport(params?: AssignmentReportParams) {
    const response = await apiClient.get<
      ApiResponse<PageResponse<Record<string, unknown>>>
    >("/api/v1/reports/assets/assignments", { params });
    return response.data;
  },

  async getTransferReport(params?: TransferReportParams) {
    const response = await apiClient.get<
      ApiResponse<PageResponse<Record<string, unknown>>>
    >("/api/v1/reports/assets/transfers", { params });
    return response.data;
  },

  async getConditionReport(params?: ConditionReportParams) {
    const response = await apiClient.get<
      ApiResponse<PageResponse<Record<string, unknown>>>
    >("/api/v1/reports/assets/conditions", { params });
    return response.data;
  },

  async getMaintenanceReport(params?: MaintenanceReportParams) {
    const response = await apiClient.get<
      ApiResponse<PageResponse<Record<string, unknown>>>
    >("/api/v1/reports/maintenance", { params });
    return response.data;
  },

  async getAssetMaintenanceHistory(assetId: number) {
    const response = await apiClient.get<
      ApiResponse<Array<Record<string, unknown>>>
    >(`/api/v1/reports/maintenance/history/${assetId}`);
    return response.data;
  },

  async getDisposalReport(params?: DisposalReportParams) {
    const response = await apiClient.get<
      ApiResponse<PageResponse<Record<string, unknown>>>
    >("/api/v1/reports/disposals", { params });
    return response.data;
  },

  async getSoftwareUtilizationReport(params?: SoftwareUtilizationReportParams) {
    const response = await apiClient.get<
      ApiResponse<PageResponse<Record<string, unknown>>>
    >("/api/v1/reports/software/utilization", { params });
    return response.data;
  },

  async getSoftwareExpirationsReport(days = 60) {
    const response = await apiClient.get<
      ApiResponse<Array<Record<string, unknown>>>
    >("/api/v1/reports/software/expirations", { params: { days } });
    return response.data;
  },

  async getSoftwareSummaryReport() {
    const response = await apiClient.get<ApiResponse<Record<string, unknown>>>(
      "/api/v1/reports/software/summary",
    );
    return response.data;
  },

  async getAssetLifecycleReport(assetId: number) {
    const response = await apiClient.get<ApiResponse<AssetLifecycleReport>>(
      `/api/v1/reports/assets/lifecycle/${assetId}`,
    );
    return response.data;
  },

  async listReportHistory(params?: ReportHistoryParams) {
    const response = await apiClient.get<
      ApiResponse<PageResponse<ReportRecord>>
    >("/api/v1/reports/history", { params });
    return response.data;
  },

  async listAuditLogs(params?: AuditLogSearchParams) {
    const response = await apiClient.get<ApiResponse<PageResponse<AuditLog>>>(
      "/api/v1/audit/logs",
      { params },
    );
    return response.data;
  },

  async getAuditLog(auditId: number) {
    const response = await apiClient.get<ApiResponse<AuditLog>>(
      `/api/v1/audit/logs/${auditId}`,
    );
    return response.data;
  },

  async getEntityAuditHistory(
    entityType: string,
    entityId: string,
    params?: PaginationParams,
  ) {
    const response = await apiClient.get<ApiResponse<PageResponse<AuditLog>>>(
      `/api/v1/audit/entities/${encodeURIComponent(entityType)}/${encodeURIComponent(entityId)}`,
      { params },
    );
    return response.data;
  },

  async getUserAuditActivity(userId: string, params?: PaginationParams) {
    const response = await apiClient.get<ApiResponse<PageResponse<AuditLog>>>(
      `/api/v1/audit/users/${encodeURIComponent(userId)}`,
      { params },
    );
    return response.data;
  },

  async getCorrelatedAuditEvents(correlationId: string) {
    const response = await apiClient.get<ApiResponse<AuditLog[]>>(
      `/api/v1/audit/correlations/${encodeURIComponent(correlationId)}`,
    );
    return response.data;
  },

  async getAssetOutboxSummary() {
    const response = await apiClient.get<ApiResponse<AuditOutboxSummary>>(
      "/api/v1/audit-outbox/summary",
    );
    return response.data;
  },

  async listAssetOutboxEvents(
    params?: PaginationParams & { status?: AuditOutboxStatus },
  ) {
    const response = await apiClient.get<
      ApiResponse<PageResponse<AuditOutboxEvent>>
    >("/api/v1/audit-outbox/events", { params });
    return response.data;
  },

  async retryAssetOutboxEvent(id: number) {
    const response = await apiClient.post<ApiResponse<AuditOutboxEvent>>(
      `/api/v1/audit-outbox/events/${id}/retry`,
    );
    return response.data;
  },

  async getMaintenanceOutboxSummary() {
    const response = await apiClient.get<ApiResponse<AuditOutboxSummary>>(
      "/api/v1/maintenance/audit-outbox/summary",
    );
    return response.data;
  },

  async listMaintenanceOutboxEvents(
    params?: PaginationParams & { status?: AuditOutboxStatus },
  ) {
    const response = await apiClient.get<
      ApiResponse<PageResponse<AuditOutboxEvent>>
    >("/api/v1/maintenance/audit-outbox/events", { params });
    return response.data;
  },

  async retryMaintenanceOutboxEvent(id: number) {
    const response = await apiClient.post<ApiResponse<AuditOutboxEvent>>(
      `/api/v1/maintenance/audit-outbox/events/${id}/retry`,
    );
    return response.data;
  },
};