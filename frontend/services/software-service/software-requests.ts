import type {
  AllocateRequestLicensePayload,
  AssignSoftwareTaskPayload,
  CreateSoftwareRequestPayload,
  InstallationTaskStatus,
  PreliminaryLicenseCheck,
  RecordActivationPayload,
  RecordSoftwareTaskResultPayload,
  ReserveRequestLicensePayload,
  ReviewSoftwareRequestPayload,
  SoftwareRequest,
  SoftwareRequestHistory,
  SoftwareRequestStatus,
} from "@/entities/software/model/software-request.types";
import { apiClient } from "@/services/api-client";
import type {
  ApiResponse,
  PageResponse,
  PaginationParams,
} from "@/services/types/api.types";

export interface SoftwareRequestSearchParams extends PaginationParams {
  status?: SoftwareRequestStatus;
  taskStatus?: InstallationTaskStatus;
  departmentId?: number;
  requesterSubjectId?: string;
  assignedTechnicianSubjectId?: string;
}

export const softwareRequestClient = {
  async submit(payload: CreateSoftwareRequestPayload) {
    const res = await apiClient.post<ApiResponse<SoftwareRequest>>(
      "/api/v1/software-requests",
      payload,
    );
    return res.data;
  },

  async search(params?: SoftwareRequestSearchParams) {
    const res = await apiClient.get<ApiResponse<PageResponse<SoftwareRequest>>>(
      "/api/v1/software-requests",
      { params },
    );
    return res.data;
  },

  async getById(id: number) {
    const res = await apiClient.get<ApiResponse<SoftwareRequest>>(
      `/api/v1/software-requests/${id}`,
    );
    return res.data;
  },

  async getHistory(id: number) {
    const res = await apiClient.get<ApiResponse<SoftwareRequestHistory[]>>(
      `/api/v1/software-requests/${id}/history`,
    );
    return res.data;
  },

  async preliminaryCheck(id: number) {
    const res = await apiClient.get<ApiResponse<PreliminaryLicenseCheck>>(
      `/api/v1/software-requests/${id}/preliminary-license-check`,
    );
    return res.data;
  },

  async review(id: number, payload: ReviewSoftwareRequestPayload) {
    const res = await apiClient.post<ApiResponse<SoftwareRequest>>(
      `/api/v1/software-requests/${id}/review`,
      payload,
    );
    return res.data;
  },

  async reserveLicense(id: number, payload?: ReserveRequestLicensePayload) {
    const res = await apiClient.post<ApiResponse<SoftwareRequest>>(
      `/api/v1/software-requests/${id}/reserve-license`,
      payload ?? {},
    );
    return res.data;
  },

  async assignTechnician(id: number, payload: AssignSoftwareTaskPayload) {
    const res = await apiClient.post<ApiResponse<SoftwareRequest>>(
      `/api/v1/software-requests/${id}/assign-technician`,
      payload,
    );
    return res.data;
  },

  async startInstallation(id: number) {
    const res = await apiClient.post<ApiResponse<SoftwareRequest>>(
      `/api/v1/software-requests/${id}/installation/start`,
    );
    return res.data;
  },

  async recordInstallationResult(
    id: number,
    payload: RecordSoftwareTaskResultPayload,
  ) {
    const res = await apiClient.post<ApiResponse<SoftwareRequest>>(
      `/api/v1/software-requests/${id}/installation/result`,
      payload,
    );
    return res.data;
  },

  async allocateLicense(id: number, payload: AllocateRequestLicensePayload) {
    const res = await apiClient.post<ApiResponse<SoftwareRequest>>(
      `/api/v1/software-requests/${id}/allocate-license`,
      payload,
    );
    return res.data;
  },

  async recordActivation(id: number, payload: RecordActivationPayload) {
    const res = await apiClient.post<ApiResponse<SoftwareRequest>>(
      `/api/v1/software-requests/${id}/activation`,
      payload,
    );
    return res.data;
  },

  async recheckCompliance(id: number) {
    const res = await apiClient.post<ApiResponse<SoftwareRequest>>(
      `/api/v1/software-requests/${id}/compliance/recheck`,
    );
    return res.data;
  },

  async confirmWorking(id: number, comments?: string) {
    const res = await apiClient.post<ApiResponse<SoftwareRequest>>(
      `/api/v1/software-requests/${id}/confirm`,
      comments ? { comments } : {},
    );
    return res.data;
  },

  async reportProblem(id: number, reason: string) {
    const res = await apiClient.post<ApiResponse<SoftwareRequest>>(
      `/api/v1/software-requests/${id}/report-problem`,
      { reason },
    );
    return res.data;
  },

  async cancel(id: number, reason: string) {
    const res = await apiClient.post<ApiResponse<SoftwareRequest>>(
      `/api/v1/software-requests/${id}/cancel`,
      { reason },
    );
    return res.data;
  },
};

