import { apiClient } from "@/services/api-client";
import type { ApiResponse, PageResponse, PaginationParams } from "@/services/types/api.types";
import type { MaintenanceRequest } from "@/entities/maintenance/model/maintenance.types";

export const maintenanceServiceClient = {
  async listRequests(params?: PaginationParams) {
    const response = await apiClient.get<ApiResponse<PageResponse<MaintenanceRequest>>>(
      "/api/v1/maintenance/requests",
      { params },
    );
    return response.data;
  },

  async getRequest(requestId: number) {
    const response = await apiClient.get<ApiResponse<MaintenanceRequest>>(
      `/api/v1/maintenance/requests/${requestId}`,
    );
    return response.data;
  },
};

