import { apiClient } from "@/services/api-client";
import type {
  ApiResponse,
  PageResponse,
  PaginationParams,
} from "@/services/types/api.types";
import type {
  CheckInAttachmentRecord,
  CheckInDetail,
  CheckInReturnStatus,
  SaveAcknowledgmentPayload,
  SaveInspectionPayload,
  SaveReceiptPayload,
  SubmitReadinessPayload,
  VerifyAssetCheckInResponse,
} from "@/entities/asset-checkin/model/asset-checkin.types";

export const assetCheckInServiceClient = {
  async verifyAssetTag(assetTag: string) {
    const response = await apiClient.get<
      ApiResponse<VerifyAssetCheckInResponse>
    >(`/api/v1/assets/check-in/verify/${encodeURIComponent(assetTag.trim())}`);
    return response.data;
  },

  async saveReceipt(payload: SaveReceiptPayload) {
    const response = await apiClient.post<ApiResponse<CheckInDetail>>(
      "/api/v1/assets/check-in/receipt",
      payload,
    );
    return response.data;
  },

  async saveInspection(payload: SaveInspectionPayload) {
    const response = await apiClient.post<ApiResponse<CheckInDetail>>(
      "/api/v1/assets/check-in/inspection",
      payload,
    );
    return response.data;
  },

  async uploadAttachment(checkInId: number, file: File) {
    const formData = new FormData();
    formData.append("file", file);
    const response = await apiClient.post<ApiResponse<CheckInAttachmentRecord>>(
      `/api/v1/assets/check-in/${checkInId}/attachments`,
      formData,
      { headers: { "Content-Type": "multipart/form-data" } },
    );
    return response.data;
  },

  async saveAcknowledgment(
    checkInId: number,
    payload: SaveAcknowledgmentPayload,
  ) {
    const response = await apiClient.post<ApiResponse<CheckInDetail>>(
      `/api/v1/assets/check-in/${checkInId}/acknowledgment`,
      payload,
    );
    return response.data;
  },

  async confirmCheckIn(checkInId: number, confirmationNotes?: string) {
    const response = await apiClient.post<ApiResponse<CheckInDetail>>(
      `/api/v1/assets/check-in/${checkInId}/confirm`,
      confirmationNotes ? { confirmationNotes } : {},
    );
    return response.data;
  },

  async submitReadiness(checkInId: number, payload: SubmitReadinessPayload) {
    const response = await apiClient.post<ApiResponse<CheckInDetail>>(
      `/api/v1/assets/check-in/${checkInId}/readiness`,
      payload,
    );
    return response.data;
  },

  async retryMaintenanceReferral(checkInId: number) {
    const response = await apiClient.post<ApiResponse<CheckInDetail>>(
      `/api/v1/assets/check-in/${checkInId}/maintenance-referral`,
    );
    return response.data;
  },

  async cancelDraft(checkInId: number) {
    const response = await apiClient.post<ApiResponse<CheckInDetail>>(
      `/api/v1/assets/check-in/${checkInId}/cancel`,
    );
    return response.data;
  },

  async getCheckIn(checkInId: number) {
    const response = await apiClient.get<ApiResponse<CheckInDetail>>(
      `/api/v1/assets/check-in/${checkInId}`,
    );
    return response.data;
  },

  async listCheckIns(
    params?: PaginationParams & {
      status?: CheckInReturnStatus;
      departmentId?: number;
      assetId?: number;
    },
  ) {
    const response = await apiClient.get<
      ApiResponse<PageResponse<CheckInDetail>>
    >("/api/v1/assets/check-in", { params });
    return response.data;
  },
};

