import type {
  AssetReturn,
  AssetReturnStatus,
  CompleteLicenseRenewalPayload,
  ConfirmAssetReturnPayload,
  CreateAssetReturnPayload,
  CreateLicenseAllocationPayload,
  CreateLicenseRenewalPayload,
  CreateSoftwareInstallationPayload,
  CreateSoftwareLicensePayload,
  InstallationComplianceStatus,
  InstallationStatus,
  LicenseAllocation,
  LicenseAllocationStatus,
  LicenseReservationStatus,
  LicenseSeatReservation,
  RenewalRequestStatus,
  SoftwareInstallation,
  SoftwareLicense,
  SoftwareLicenseRenewal,
  SoftwareLicenseStatus,
  SoftwareLicenseType,
  SoftwareProduct,
  SoftwareProductPayload,
  SoftwareSummary,
  UpdateSoftwareLicensePayload,
} from "@/entities/software/model/software.types";
import { apiClient } from "@/services/api-client";
import type {
  ApiResponse,
  PageResponse,
  PaginationParams,
} from "@/services/types/api.types";

export interface SoftwareProductSearchParams extends PaginationParams {
  active?: boolean;
  query?: string;
}

export interface SoftwareLicenseSearchParams extends PaginationParams {
  softwareProductId?: number;
  licenseType?: SoftwareLicenseType;
  status?: SoftwareLicenseStatus;
  query?: string;
}

export interface LicenseAllocationSearchParams extends PaginationParams {
  softwareLicenseId?: number;
  employeeId?: number;
  assetId?: number;
  departmentId?: number;
  status?: LicenseAllocationStatus;
}

export interface SoftwareInstallationSearchParams extends PaginationParams {
  assetId?: number;
  softwareProductId?: number;
  status?: InstallationStatus;
  complianceStatus?: InstallationComplianceStatus;
}

export interface LicenseRenewalSearchParams extends PaginationParams {
  softwareLicenseId?: number;
  status?: RenewalRequestStatus;
}

export interface AssetReturnSearchParams extends PaginationParams {
  status?: AssetReturnStatus;
  departmentId?: number;
  assetId?: number;
}

export const softwareServiceClient = {
  // Software Products
  async listProducts(params?: SoftwareProductSearchParams) {
    const response = await apiClient.get<
      ApiResponse<PageResponse<SoftwareProduct>>
    >("/api/v1/software-products", { params });
    return response.data;
  },

  async createProduct(payload: SoftwareProductPayload) {
    const response = await apiClient.post<ApiResponse<SoftwareProduct>>(
      "/api/v1/software-products",
      payload,
    );
    return response.data;
  },

  async updateProduct(id: number, payload: SoftwareProductPayload) {
    const response = await apiClient.patch<ApiResponse<SoftwareProduct>>(
      `/api/v1/software-products/${id}`,
      payload,
    );
    return response.data;
  },

  // Software Licenses
  async listLicenses(params?: SoftwareLicenseSearchParams) {
    const response = await apiClient.get<
      ApiResponse<PageResponse<SoftwareLicense>>
    >("/api/v1/software-licenses", { params });
    return response.data;
  },

  async getLicense(id: number) {
    const response = await apiClient.get<ApiResponse<SoftwareLicense>>(
      `/api/v1/software-licenses/${id}`,
    );
    return response.data;
  },

  async createLicense(payload: CreateSoftwareLicensePayload) {
    const response = await apiClient.post<ApiResponse<SoftwareLicense>>(
      "/api/v1/software-licenses",
      payload,
    );
    return response.data;
  },

  async updateLicense(id: number, payload: UpdateSoftwareLicensePayload) {
    const response = await apiClient.patch<ApiResponse<SoftwareLicense>>(
      `/api/v1/software-licenses/${id}`,
      payload,
    );
    return response.data;
  },

  async listExpiringLicenses(days = 30) {
    const response = await apiClient.get<ApiResponse<SoftwareLicense[]>>(
      "/api/v1/software-licenses/expiring",
      { params: { days } },
    );
    return response.data;
  },

  async getSummary() {
    const response = await apiClient.get<ApiResponse<SoftwareSummary>>(
      "/api/v1/software-licenses/summary",
    );
    return response.data;
  },

  // License Allocations
  async listAllocations(params?: LicenseAllocationSearchParams) {
    const response = await apiClient.get<
      ApiResponse<PageResponse<LicenseAllocation>>
    >("/api/v1/license-allocations", { params });
    return response.data;
  },

  async allocateLicense(payload: CreateLicenseAllocationPayload) {
    const response = await apiClient.post<ApiResponse<LicenseAllocation>>(
      "/api/v1/license-allocations",
      payload,
    );
    return response.data;
  },

  async deallocateLicense(id: number, reason: string) {
    const response = await apiClient.post<ApiResponse<LicenseAllocation>>(
      `/api/v1/license-allocations/${id}/deallocate`,
      { reason },
    );
    return response.data;
  },

  // License Seat Reservations
  async listReservations(
    params?: PaginationParams & {
      softwareLicenseId?: number;
      softwareProductId?: number;
      softwareRequestId?: number;
      status?: LicenseReservationStatus;
    },
  ) {
    const response = await apiClient.get<
      ApiResponse<PageResponse<LicenseSeatReservation>>
    >("/api/v1/license-reservations", { params });
    return response.data;
  },

  async releaseReservation(id: number, reason: string) {
    const response = await apiClient.post<ApiResponse<LicenseSeatReservation>>(
      `/api/v1/license-reservations/${id}/release`,
      { reason },
    );
    return response.data;
  },

  async expireStaleReservations() {
    const response = await apiClient.post<
      ApiResponse<{ expiredCount: number; checkedAt: string }>
    >("/api/v1/license-reservations/expire-stale");
    return response.data;
  },

  // Software Installations
  async listInstallations(params?: SoftwareInstallationSearchParams) {
    const response = await apiClient.get<
      ApiResponse<PageResponse<SoftwareInstallation>>
    >("/api/v1/software-installations", { params });
    return response.data;
  },

  async recordInstallation(payload: CreateSoftwareInstallationPayload) {
    const response = await apiClient.post<ApiResponse<SoftwareInstallation>>(
      "/api/v1/software-installations",
      payload,
    );
    return response.data;
  },

  async removeInstallation(id: number, notes?: string) {
    const response = await apiClient.post<ApiResponse<SoftwareInstallation>>(
      `/api/v1/software-installations/${id}/remove`,
      notes ? { notes } : {},
    );
    return response.data;
  },

  async reconcileInstallation(
    id: number,
    payload?: { licenseAllocationId?: number; notes?: string },
  ) {
    const response = await apiClient.post<ApiResponse<SoftwareInstallation>>(
      `/api/v1/software-installations/${id}/reconcile`,
      payload ?? {},
    );
    return response.data;
  },

  // License Renewals
  async listRenewals(params?: LicenseRenewalSearchParams) {
    const response = await apiClient.get<
      ApiResponse<PageResponse<SoftwareLicenseRenewal>>
    >("/api/v1/license-renewals", { params });
    return response.data;
  },

  async submitRenewal(payload: CreateLicenseRenewalPayload) {
    const response = await apiClient.post<ApiResponse<SoftwareLicenseRenewal>>(
      "/api/v1/license-renewals",
      payload,
    );
    return response.data;
  },

  async approveRenewal(id: number, decisionNotes?: string) {
    const response = await apiClient.post<ApiResponse<SoftwareLicenseRenewal>>(
      `/api/v1/license-renewals/${id}/approve`,
      decisionNotes ? { decisionNotes } : {},
    );
    return response.data;
  },

  async rejectRenewal(id: number, decisionNotes: string) {
    const response = await apiClient.post<ApiResponse<SoftwareLicenseRenewal>>(
      `/api/v1/license-renewals/${id}/reject`,
      { decisionNotes },
    );
    return response.data;
  },

  async completeRenewal(id: number, payload?: CompleteLicenseRenewalPayload) {
    const response = await apiClient.post<ApiResponse<SoftwareLicenseRenewal>>(
      `/api/v1/license-renewals/${id}/complete`,
      payload ?? {},
    );
    return response.data;
  },

  // Asset Returns
  async listAssetReturns(params?: AssetReturnSearchParams) {
    const response = await apiClient.get<ApiResponse<PageResponse<AssetReturn>>>(
      "/api/v1/asset-returns",
      { params },
    );
    return response.data;
  },

  async requestAssetReturn(payload: CreateAssetReturnPayload) {
    const response = await apiClient.post<ApiResponse<AssetReturn>>(
      "/api/v1/asset-returns",
      payload,
    );
    return response.data;
  },

  async confirmAssetReturn(id: number, payload?: ConfirmAssetReturnPayload) {
    const response = await apiClient.post<ApiResponse<AssetReturn>>(
      `/api/v1/asset-returns/${id}/confirm`,
      payload ?? {},
    );
    return response.data;
  },

  async cancelAssetReturn(id: number) {
    const response = await apiClient.post<ApiResponse<AssetReturn>>(
      `/api/v1/asset-returns/${id}/cancel`,
    );
    return response.data;
  },
};

