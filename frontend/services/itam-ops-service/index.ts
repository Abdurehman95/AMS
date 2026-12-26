import { apiClient } from "@/services/api-client";
import type { ApiResponse, PageResponse, PaginationParams } from "@/services/types/api.types";
import type {
  ActivitySearchParams,
  AssetLocationHistory,
  CreateHardwareModelPayload,
  CreateInventoryItemPayload,
  CreateLocationPayload,
  CreateOnboardingKitPayload,
  EmployeeAssetSummary,
  HardwareModel,
  HardwareModelSearchParams,
  InitiateOffboardingPayload,
  InventoryAlert,
  InventoryAlertStatus,
  InventoryItem,
  InventorySearchParams,
  InventoryTransaction,
  InventoryTransactionPayload,
  IssueOnboardingKitPayload,
  KitAvailability,
  LocationRecord,
  LocationSearchParams,
  MoveAssetLocationPayload,
  OffboardingChecklist,
  OffboardingChecklistStatus,
  OffboardingDeactivationSummary,
  OffboardingDeactivationTask,
  OffboardingDeactivationTaskDetail,
  AdminNotification,
  DeactivationTaskStatus,
  OnboardingKit,
  OnboardingKitIssue,
  OperationalActivity,
  ResolveOffboardingItemPayload,
  UpdateHardwareModelPayload,
  UpdateInventoryItemPayload,
  UpdateLocationPayload,
  UpdateOnboardingKitPayload,
} from "@/entities/itam-ops/model/itam-ops.types";

export const itamOpsServiceClient = {
  // 1. Hardware Models
  async listHardwareModels(params?: HardwareModelSearchParams) {
    const response = await apiClient.get<ApiResponse<PageResponse<HardwareModel>>>(
      "/api/v1/hardware-models",
      { params },
    );
    return response.data;
  },

  async createHardwareModel(payload: CreateHardwareModelPayload) {
    const response = await apiClient.post<ApiResponse<HardwareModel>>(
      "/api/v1/hardware-models",
      payload,
    );
    return response.data;
  },

  async updateHardwareModel(id: number, payload: UpdateHardwareModelPayload) {
    const response = await apiClient.patch<ApiResponse<HardwareModel>>(
      `/api/v1/hardware-models/${id}`,
      payload,
    );
    return response.data;
  },

  async activateHardwareModel(id: number) {
    const response = await apiClient.patch<ApiResponse<HardwareModel>>(
      `/api/v1/hardware-models/${id}/activation`,
    );
    return response.data;
  },

  async deactivateHardwareModel(id: number) {
    const response = await apiClient.patch<ApiResponse<HardwareModel>>(
      `/api/v1/hardware-models/${id}/deactivation`,
    );
    return response.data;
  },

  async deleteHardwareModel(id: number) {
    const response = await apiClient.delete<ApiResponse<void>>(
      `/api/v1/hardware-models/${id}`,
    );
    return response.data;
  },

  // 2. Locations & Asset Location Movements
  async listLocations(params?: LocationSearchParams) {
    const response = await apiClient.get<ApiResponse<PageResponse<LocationRecord>>>(
      "/api/v1/locations",
      { params },
    );
    return response.data;
  },

  async createLocation(payload: CreateLocationPayload) {
    const response = await apiClient.post<ApiResponse<LocationRecord>>(
      "/api/v1/locations",
      payload,
    );
    return response.data;
  },

  async updateLocation(id: number, payload: UpdateLocationPayload) {
    const response = await apiClient.patch<ApiResponse<LocationRecord>>(
      `/api/v1/locations/${id}`,
      payload,
    );
    return response.data;
  },

  async activateLocation(id: number) {
    const response = await apiClient.patch<ApiResponse<LocationRecord>>(
      `/api/v1/locations/${id}/activation`,
    );
    return response.data;
  },

  async deactivateLocation(id: number) {
    const response = await apiClient.patch<ApiResponse<LocationRecord>>(
      `/api/v1/locations/${id}/deactivation`,
    );
    return response.data;
  },

  async deleteLocation(id: number) {
    const response = await apiClient.delete<ApiResponse<void>>(
      `/api/v1/locations/${id}`,
    );
    return response.data;
  },

  async moveAssetLocation(assetId: number, payload: MoveAssetLocationPayload) {
    const response = await apiClient.post<ApiResponse<AssetLocationHistory>>(
      `/api/v1/assets/${assetId}/location-movements`,
      payload,
    );
    return response.data;
  },

  async listAssetLocationHistory(assetId: number, params?: PaginationParams) {
    const response = await apiClient.get<
      ApiResponse<PageResponse<AssetLocationHistory>>
    >(`/api/v1/assets/${assetId}/location-movements`, { params });
    return response.data;
  },

  // 3. Quantity Inventory & Threshold Alerts
  async listInventoryItems(params?: InventorySearchParams) {
    const response = await apiClient.get<ApiResponse<PageResponse<InventoryItem>>>(
      "/api/v1/inventory-items",
      { params },
    );
    return response.data;
  },

  async createInventoryItem(payload: CreateInventoryItemPayload) {
    const response = await apiClient.post<ApiResponse<InventoryItem>>(
      "/api/v1/inventory-items",
      payload,
    );
    return response.data;
  },

  async updateInventoryItem(id: number, payload: UpdateInventoryItemPayload) {
    const response = await apiClient.patch<ApiResponse<InventoryItem>>(
      `/api/v1/inventory-items/${id}`,
      payload,
    );
    return response.data;
  },

  async recordInventoryTransaction(
    itemId: number,
    payload: InventoryTransactionPayload,
  ) {
    const response = await apiClient.post<ApiResponse<InventoryTransaction>>(
      `/api/v1/inventory-items/${itemId}/transactions`,
      payload,
    );
    return response.data;
  },

  async listInventoryTransactions(itemId: number, params?: PaginationParams) {
    const response = await apiClient.get<
      ApiResponse<PageResponse<InventoryTransaction>>
    >(`/api/v1/inventory-items/${itemId}/transactions`, { params });
    return response.data;
  },

  async listInventoryAlerts(
    params?: PaginationParams & { status?: InventoryAlertStatus },
  ) {
    const response = await apiClient.get<ApiResponse<PageResponse<InventoryAlert>>>(
      "/api/v1/inventory-alerts",
      { params },
    );
    return response.data;
  },

  // 4. Onboarding Kits
  async listOnboardingKits(params?: PaginationParams) {
    const response = await apiClient.get<ApiResponse<PageResponse<OnboardingKit>>>(
      "/api/v1/onboarding-kits",
      { params },
    );
    return response.data;
  },

  async createOnboardingKit(payload: CreateOnboardingKitPayload) {
    const response = await apiClient.post<ApiResponse<OnboardingKit>>(
      "/api/v1/onboarding-kits",
      payload,
    );
    return response.data;
  },

  async updateOnboardingKit(id: number, payload: UpdateOnboardingKitPayload) {
    const response = await apiClient.patch<ApiResponse<OnboardingKit>>(
      `/api/v1/onboarding-kits/${id}`,
      payload,
    );
    return response.data;
  },

  async checkKitAvailability(kitId: number) {
    const response = await apiClient.get<ApiResponse<KitAvailability>>(
      `/api/v1/onboarding-kits/${kitId}/availability`,
    );
    return response.data;
  },

  async issueOnboardingKit(kitId: number, payload: IssueOnboardingKitPayload) {
    const response = await apiClient.post<ApiResponse<OnboardingKitIssue>>(
      `/api/v1/onboarding-kits/${kitId}/issue`,
      payload,
    );
    return response.data;
  },

  async listOnboardingKitIssues(
    params?: PaginationParams & { employeeSubjectId?: string },
  ) {
    const response = await apiClient.get<
      ApiResponse<PageResponse<OnboardingKitIssue>>
    >("/api/v1/onboarding-kits/issues", { params });
    return response.data;
  },

  // 5. Employee Offboarding & Return Checklists
  async initiateOffboarding(payload: InitiateOffboardingPayload) {
    const response = await apiClient.post<ApiResponse<OffboardingChecklist>>(
      "/api/v1/offboarding-checklists",
      payload,
    );
    return response.data;
  },

  async listOffboardingChecklists(
    params?: PaginationParams & {
      employeeSubjectId?: string;
      status?: OffboardingChecklistStatus;
    },
  ) {
    const response = await apiClient.get<
      ApiResponse<PageResponse<OffboardingChecklist>>
    >("/api/v1/offboarding-checklists", { params });
    return response.data;
  },

  async resolveOffboardingItem(
    checklistId: number,
    itemId: number,
    payload: ResolveOffboardingItemPayload,
  ) {
    const response = await apiClient.post<ApiResponse<OffboardingChecklist>>(
      `/api/v1/offboarding-checklists/${checklistId}/items/${itemId}/resolve`,
      payload,
    );
    return response.data;
  },

  async approveOffboardingException(
    checklistId: number,
    itemId: number,
    remarks: string,
  ) {
    const response = await apiClient.post<ApiResponse<OffboardingChecklist>>(
      `/api/v1/offboarding-checklists/${checklistId}/items/${itemId}/approve-exception`,
      { remarks },
    );
    return response.data;
  },

  async closeOffboardingChecklist(checklistId: number, notes?: string) {
    const response = await apiClient.post<ApiResponse<OffboardingChecklist>>(
      `/api/v1/offboarding-checklists/${checklistId}/close`,
      notes ? { notes } : {},
    );
    return response.data;
  },

  // 5b. System Admin Offboarding Account Deactivation Tasks
  async listDeactivationTasks(
    params?: PaginationParams & {
      status?: DeactivationTaskStatus;
      departmentId?: number;
      query?: string;
      from?: string;
      to?: string;
    },
  ) {
    const response = await apiClient.get<
      ApiResponse<PageResponse<OffboardingDeactivationTask>>
    >("/api/v1/offboarding-checklists/deactivation-tasks", { params });
    return response.data;
  },

  async getDeactivationSummary() {
    const response = await apiClient.get<
      ApiResponse<OffboardingDeactivationSummary>
    >("/api/v1/offboarding-checklists/deactivation-tasks/summary");
    return response.data;
  },

  async getDeactivationTaskDetail(taskId: number) {
    const response = await apiClient.get<
      ApiResponse<OffboardingDeactivationTaskDetail>
    >(`/api/v1/offboarding-checklists/deactivation-tasks/${taskId}`);
    return response.data;
  },

  async listAdminNotifications() {
    const response = await apiClient.get<ApiResponse<AdminNotification[]>>(
      "/api/v1/offboarding-checklists/deactivation-tasks/notifications",
    );
    return response.data;
  },

  async markAdminNotificationRead(notifId: number) {
    const response = await apiClient.post<ApiResponse<AdminNotification>>(
      `/api/v1/offboarding-checklists/deactivation-tasks/notifications/${notifId}/read`,
    );
    return response.data;
  },

  async executeAccountDeactivation(taskId: number) {
    const res = await fetch(`/api/admin/offboarding-tasks/${taskId}/deactivate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.detail || json?.data?.failureReason || "Account deactivation failed.");
    }
    return json as ApiResponse<OffboardingDeactivationTask>;
  },

  // 6. Consolidated Employee Asset Summary & Recent Activity
  async getMyAssetSummary() {
    const response = await apiClient.get<ApiResponse<EmployeeAssetSummary>>(
      "/api/v1/custodians/me/asset-summary",
    );
    return response.data;
  },

  async getEmployeeAssetSummary(keycloakUserId: string) {
    const response = await apiClient.get<ApiResponse<EmployeeAssetSummary>>(
      `/api/v1/custodians/${encodeURIComponent(keycloakUserId)}/asset-summary`,
    );
    return response.data;
  },

  async listOperationalActivity(params?: ActivitySearchParams) {
    const response = await apiClient.get<
      ApiResponse<PageResponse<OperationalActivity>>
    >("/api/v1/activity", { params });
    return response.data;
  },
};

