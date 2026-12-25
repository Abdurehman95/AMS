import type { MaintenanceApproval } from "@/entities/approval/model/approval.types";
import type { MaintenanceActivity } from "@/entities/itam-ops/model/itam-ops.types";
import type {
  CompleteMaintenancePayload,
  ConfirmReceiptPayload,
  CreateMaintenanceRequestPayload,
  CreateSparePartPayload,
  MaintenanceAssignmentHistory,
  MaintenanceDiagnosis,
  MaintenanceInspection,
  MaintenancePriority,
  MaintenanceRequest,
  MaintenanceStatus,
  MaintenanceWorkRecord,
  MaterialUsage,
  RecordDiagnosisPayload,
  RecordInspectionPayload,
  RecordMaterialUsagePayload,
  RecordWorkPayload,
  ReopenMaintenancePayload,
  SparePart,
  SparePartStatus,
  TechnicianAvailability,
} from "@/entities/maintenance/model/maintenance.types";
import { apiClient } from "@/services/api-client";
import type {
  ApiResponse,
  PageResponse,
  PaginationParams,
} from "@/services/types/api.types";

export interface MaintenanceSearchParams extends PaginationParams {
  assetId?: number;
  status?: MaintenanceStatus;
  priority?: MaintenancePriority;
  technician?: string;
  departmentId?: number;
  submittedFrom?: string;
  submittedTo?: string;
}

export interface SparePartSearchParams extends PaginationParams {
  status?: SparePartStatus;
  query?: string;
}

export const maintenanceServiceClient = {
  async createRequest(payload: CreateMaintenanceRequestPayload) {
    const response = await apiClient.post<ApiResponse<MaintenanceRequest>>(
      "/api/v1/maintenance/requests",
      payload,
    );
    return response.data;
  },

  async listRequests(params?: MaintenanceSearchParams) {
    const response = await apiClient.get<
      ApiResponse<PageResponse<MaintenanceRequest>>
    >("/api/v1/maintenance/requests", { params });
    return response.data;
  },

  async getRequest(requestId: number) {
    const response = await apiClient.get<ApiResponse<MaintenanceRequest>>(
      `/api/v1/maintenance/requests/${requestId}`,
    );
    return response.data;
  },

  async assignTechnician(
    requestId: number,
    technicianSubjectId: string,
    reason?: string,
  ) {
    const response = await apiClient.patch<ApiResponse<MaintenanceRequest>>(
      `/api/v1/maintenance/requests/${requestId}/assign`,
      reason ? { technicianSubjectId, reason } : { technicianSubjectId },
    );
    return response.data;
  },

  async listTechnicians() {
    const response = await apiClient.get<ApiResponse<TechnicianAvailability[]>>(
      "/api/v1/maintenance/technicians",
    );
    return response.data;
  },

  async listAssignmentHistory(requestId: number) {
    const response = await apiClient.get<
      ApiResponse<MaintenanceAssignmentHistory[]>
    >(`/api/v1/maintenance/requests/${requestId}/assignment-history`);
    return response.data;
  },

  async confirmReceipt(requestId: number, payload?: ConfirmReceiptPayload) {
    const response = await apiClient.post<ApiResponse<MaintenanceRequest>>(
      `/api/v1/maintenance/requests/${requestId}/confirm-receipt`,
      payload ?? {},
    );
    return response.data;
  },

  async reopenRequest(requestId: number, payload: ReopenMaintenancePayload) {
    const response = await apiClient.post<ApiResponse<MaintenanceRequest>>(
      `/api/v1/maintenance/requests/${requestId}/reopen`,
      payload,
    );
    return response.data;
  },

  async updateStatus(requestId: number, targetStatus: string, notes?: string) {
    const response = await apiClient.patch<ApiResponse<MaintenanceRequest>>(
      `/api/v1/maintenance/requests/${requestId}/status`,
      { targetStatus, notes },
    );
    return response.data;
  },

  async recordInspection(requestId: number, payload: RecordInspectionPayload) {
    const response = await apiClient.post<ApiResponse<MaintenanceInspection>>(
      `/api/v1/maintenance/requests/${requestId}/inspections`,
      payload,
    );
    return response.data;
  },

  async listInspections(requestId: number) {
    const response = await apiClient.get<ApiResponse<MaintenanceInspection[]>>(
      `/api/v1/maintenance/requests/${requestId}/inspections`,
    );
    return response.data;
  },

  async recordDiagnosis(requestId: number, payload: RecordDiagnosisPayload) {
    const response = await apiClient.post<ApiResponse<MaintenanceDiagnosis>>(
      `/api/v1/maintenance/requests/${requestId}/diagnoses`,
      payload,
    );
    return response.data;
  },

  async listDiagnoses(requestId: number) {
    const response = await apiClient.get<ApiResponse<MaintenanceDiagnosis[]>>(
      `/api/v1/maintenance/requests/${requestId}/diagnoses`,
    );
    return response.data;
  },

  async submitForApproval(requestId: number, remarks?: string) {
    const response = await apiClient.post<ApiResponse<MaintenanceApproval>>(
      `/api/v1/maintenance/requests/${requestId}/submit-approval`,
      remarks ? { remarks } : {},
    );
    return response.data;
  },

  async listPendingApprovals(params?: PaginationParams) {
    const response = await apiClient.get<
      ApiResponse<PageResponse<MaintenanceApproval>>
    >("/api/v1/maintenance/approvals/pending", { params });
    return response.data;
  },

  async listApprovalsForRequest(requestId: number) {
    const response = await apiClient.get<ApiResponse<MaintenanceApproval[]>>(
      `/api/v1/maintenance/requests/${requestId}/approvals`,
    );
    return response.data;
  },

  async approve(approvalId: number, remarks?: string) {
    const response = await apiClient.patch<ApiResponse<MaintenanceApproval>>(
      `/api/v1/maintenance/approvals/${approvalId}/approve`,
      remarks ? { remarks } : {},
    );
    return response.data;
  },

  async reject(approvalId: number, remarks: string) {
    const response = await apiClient.patch<ApiResponse<MaintenanceApproval>>(
      `/api/v1/maintenance/approvals/${approvalId}/reject`,
      { remarks },
    );
    return response.data;
  },

  async recordWork(requestId: number, payload: RecordWorkPayload) {
    const response = await apiClient.post<ApiResponse<MaintenanceWorkRecord>>(
      `/api/v1/maintenance/requests/${requestId}/work-records`,
      payload,
    );
    return response.data;
  },

  async listWorkRecords(requestId: number) {
    const response = await apiClient.get<ApiResponse<MaintenanceWorkRecord[]>>(
      `/api/v1/maintenance/requests/${requestId}/work-records`,
    );
    return response.data;
  },

  async complete(requestId: number, payload: CompleteMaintenancePayload) {
    const response = await apiClient.post<ApiResponse<MaintenanceRequest>>(
      `/api/v1/maintenance/requests/${requestId}/complete`,
      payload,
    );
    return response.data;
  },

  async getAssetMaintenanceHistory(assetId: number) {
    const response = await apiClient.get<ApiResponse<MaintenanceRequest[]>>(
      `/api/v1/maintenance/assets/${assetId}/history`,
    );
    return response.data;
  },

  async createSparePart(payload: CreateSparePartPayload) {
    const response = await apiClient.post<ApiResponse<SparePart>>(
      "/api/v1/maintenance/spare-parts",
      payload,
    );
    return response.data;
  },

  async listSpareParts(params?: SparePartSearchParams) {
    const response = await apiClient.get<ApiResponse<PageResponse<SparePart>>>(
      "/api/v1/maintenance/spare-parts",
      { params },
    );
    return response.data;
  },

  async getSparePart(partId: number) {
    const response = await apiClient.get<ApiResponse<SparePart>>(
      `/api/v1/maintenance/spare-parts/${partId}`,
    );
    return response.data;
  },

  async recordMaterialUsage(
    requestId: number,
    payload: RecordMaterialUsagePayload,
  ) {
    const response = await apiClient.post<ApiResponse<MaterialUsage>>(
      `/api/v1/maintenance/requests/${requestId}/materials`,
      payload,
    );
    return response.data;
  },

  async listMaterials(requestId: number) {
    const response = await apiClient.get<ApiResponse<MaterialUsage[]>>(
      `/api/v1/maintenance/requests/${requestId}/materials`,
    );
    return response.data;
  },

  async getAssetMaterialHistory(assetId: number) {
    const response = await apiClient.get<ApiResponse<MaterialUsage[]>>(
      `/api/v1/maintenance/assets/${assetId}/materials-history`,
    );
    return response.data;
  },

  async updateSparePartThreshold(partId: number, minimumQuantity: number | null) {
    const response = await apiClient.patch<ApiResponse<SparePart>>(
      `/api/v1/maintenance/spare-parts/${partId}/threshold`,
      { minimumQuantity },
    );
    return response.data;
  },

  async restockSparePart(partId: number, quantity: number) {
    const response = await apiClient.post<ApiResponse<SparePart>>(
      `/api/v1/maintenance/spare-parts/${partId}/restock`,
      { quantity },
    );
    return response.data;
  },

  async listActivity(
    params?: PaginationParams & { eventType?: string; assetId?: number },
  ) {
    const response = await apiClient.get<
      ApiResponse<PageResponse<MaintenanceActivity>>
    >("/api/v1/maintenance/activity", { params });
    return response.data;
  },

  async aiSupportChat(payload: {
    assetId?: number;
    message: string;
    history?: Array<{ role: "user" | "assistant"; content: string }>;
  }) {
    const response = await apiClient.post<
      ApiResponse<{
        content: string;
        steps: string[];
        followUpPrompt: string | null;
        showResolutionActions: boolean;
        model: string;
        assetTag: string | null;
        assetName: string | null;
      }>
    >("/api/v1/maintenance/ai/chat", payload, {
      // Free OpenRouter reasoning models can take 15-35s to finish thinking.
      timeout: 60_000,
    });
    return response.data;
  },
};