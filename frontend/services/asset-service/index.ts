import { apiClient } from "@/services/api-client";
import type { ApiResponse, PageResponse, PaginationParams } from "@/services/types/api.types";
import type { Asset } from "@/entities/asset";

export const assetServiceClient = {
  async listAssets(params?: PaginationParams) {
    const response = await apiClient.get<ApiResponse<PageResponse<Asset>>>(
      "/api/v1/assets",
      { params },
    );
    return response.data;
  },

  async getAsset(id: number) {
    const response = await apiClient.get<ApiResponse<Asset>>(
      `/api/v1/assets/${id}`,
    );
    return response.data;
  },
};

