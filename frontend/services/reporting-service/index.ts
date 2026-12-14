import { apiClient } from "@/services/api-client";
import type { ApiResponse, PageResponse, PaginationParams } from "@/services/types/api.types";

export interface ManagementSummary {
  totalAssets: number;
  totalAssignments: number;
  totalTransfers: number;
  totalMaintenanceRequests: number;
  totalDisposals: number;
  totalAuditEvents: number;
  generatedAt: string;
}

export const reportingServiceClient = {
  async getManagementSummary() {
    const response = await apiClient.get<ApiResponse<ManagementSummary>>(
      "/api/v1/reports/management/summary",
    );
    return response.data;
  },

  async listAuditLogs(params?: PaginationParams) {
    const response = await apiClient.get<ApiResponse<PageResponse<Record<string, unknown>>>>(
      "/api/v1/audit/logs",
      { params },
    );
    return response.data;
  },
};

