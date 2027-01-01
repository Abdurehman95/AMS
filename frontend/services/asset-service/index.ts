import type {
  Asset,
  AssetCategory,
  AssetCondition,
  AssetConditionHistory,
  AssetDocument,
  AssetStatus,
  CategoryMutationPayload,
  CategoryType,
  ChangeConditionPayload,
  LifecycleEvent,
  RegisterAssetBatchPayload,
  RegisterAssetPayload,
  UpdateAssetMetadataPayload,
} from "@/entities/asset";
import type {
  AssetAssignment,
  AssignmentExceptionStatus,
  AssignmentLimitException,
  AssignmentStatus,
  CreateAssignmentExceptionPayload,
  CreateAssignmentPayload,
  CustodianAssignmentSummary,
  DecideAssignmentExceptionPayload,
  EndAssignmentPayload,
} from "@/entities/assignment/model/assignment.types";
import type {
  CreateDepartmentPayload,
  Department,
  DepartmentSummary,
  UpdateDepartmentPayload,
} from "@/entities/department/model/department.types";
import type {
  AssociateCustodianDepartmentPayload,
  CreateEmployeePayload,
  CustodianSummary,
  Employee,
  EmployeeDepartmentHistory,
  UpdateEmployeePayload,
  UpdateUserDepartmentAssociationPayload,
  UserDepartmentSummary,
} from "@/entities/employee/model/employee.types";
import type {
  CompleteDisposalPayload,
  CreateDisposalRequestPayload,
  DisposalRecord,
  DisposalRequest,
  DisposalRequestStatus,
} from "@/entities/disposal/model/disposal.types";
import type {
  AddReceivedItemPayload,
  CreateReceivingRecordPayload,
  QualificationStatus,
  QualifyReceivedItemPayload,
  ReceivedItem,
  ReceivedItemType,
  ReceivingRecord,
  ReceivingType,
  VerificationStatus,
  VerifyReceivedItemPayload,
} from "@/entities/receiving/model/receiving.types";
import type {
  AssetTransfer,
  AssetTransferHistory,
  ConfirmTransferReceiptPayload,
  SubmitTransferPayload,
  TransferDecisionPayload,
  TransferStatus,
} from "@/entities/transfer/model/transfer.types";
import {
  apiClient,
  downloadGatewayDocument,
  fetchGatewayDocumentBlob,
} from "@/services/api-client";
import type {
  ApiResponse,
  PageResponse,
  PaginationParams,
} from "@/services/types/api.types";

export interface AssetSearchParams extends PaginationParams {
  assetTag?: string;
  name?: string;
  categoryId?: number;
  hardwareModelId?: number;
  status?: AssetStatus;
  condition?: AssetCondition;
  departmentId?: number;
  custodianSubjectId?: string;
  location?: string;
  acquiredFrom?: string;
  acquiredTo?: string;
}

export interface ReceivingSearchParams extends PaginationParams {
  receivingType?: ReceivingType;
  query?: string;
}

export interface ReceivedItemSearchParams extends PaginationParams {
  receivingRecordId?: number;
  itemType?: ReceivedItemType;
  verificationStatus?: VerificationStatus;
  qualificationStatus?: QualificationStatus;
  query?: string;
}

export interface AssignmentSearchParams extends PaginationParams {
  assetId?: number;
  departmentId?: number;
  custodianSubjectId?: string;
  status?: AssignmentStatus;
}

export interface TransferSearchParams extends PaginationParams {
  assetId?: number;
  status?: TransferStatus;
}

export interface DisposalSearchParams extends PaginationParams {
  assetId?: number;
  status?: DisposalRequestStatus;
}

export interface ReferenceListParams extends PaginationParams {
  active?: boolean;
  categoryType?: CategoryType;
  query?: string;
}

export interface EmployeeSearchParams extends PaginationParams {
  departmentId?: number;
  active?: boolean;
  query?: string;
}

export interface CustodianSearchParams extends PaginationParams {
  departmentId?: number;
  active?: boolean;
  query?: string;
}

export const assetServiceClient = {
  // Assets
  async registerAsset(payload: RegisterAssetPayload) {
    const response = await apiClient.post<ApiResponse<Asset>>(
      "/api/v1/assets",
      payload,
    );
    return response.data;
  },

  async registerAssetBatch(payload: RegisterAssetBatchPayload) {
    const response = await apiClient.post<ApiResponse<Asset[]>>(
      "/api/v1/assets/batch",
      payload,
    );
    return response.data;
  },

  async listAssets(params?: AssetSearchParams) {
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

  async updateAssetMetadata(id: number, payload: UpdateAssetMetadataPayload) {
    const response = await apiClient.patch<ApiResponse<Asset>>(
      `/api/v1/assets/${id}`,
      payload,
    );
    return response.data;
  },

  async listAssetDocuments(assetId: number) {
    const response = await apiClient.get<ApiResponse<AssetDocument[]>>(
      `/api/v1/assets/${assetId}/documents`,
    );
    return response.data;
  },

  async uploadAssetDocument(
    assetId: number,
    documentType: string,
    file: File,
  ) {
    const formData = new FormData();
    formData.append("documentType", documentType);
    formData.append("file", file);
    const response = await apiClient.post<ApiResponse<AssetDocument>>(
      `/api/v1/assets/${assetId}/documents`,
      formData,
    );
    return response.data;
  },

  async downloadAssetDocument(
    assetId: number,
    documentId: number,
    fileName: string,
  ) {
    await downloadGatewayDocument(
      `/api/v1/assets/${assetId}/documents/${documentId}`,
      fileName,
    );
  },

  async getAssetDocumentBlob(assetId: number, documentId: number) {
    return fetchGatewayDocumentBlob(
      `/api/v1/assets/${assetId}/documents/${documentId}`,
    );
  },

  async changeCondition(assetId: number, payload: ChangeConditionPayload) {
    const response = await apiClient.post<ApiResponse<AssetConditionHistory>>(
      `/api/v1/assets/${assetId}/condition-history`,
      payload,
    );
    return response.data;
  },

  async listConditionHistory(assetId: number, params?: PaginationParams) {
    const response = await apiClient.get<
      ApiResponse<PageResponse<AssetConditionHistory>>
    >(`/api/v1/assets/${assetId}/condition-history`, { params });
    return response.data;
  },

  async getLifecycleHistory(assetId: number) {
    const response = await apiClient.get<ApiResponse<LifecycleEvent[]>>(
      `/api/v1/assets/${assetId}/lifecycle-history`,
    );
    return response.data;
  },

  // Departments
  async listDepartments(params?: ReferenceListParams) {
    const response = await apiClient.get<ApiResponse<PageResponse<Department>>>(
      "/api/v1/departments",
      { params },
    );
    return response.data;
  },

  async getDepartment(id: number) {
    const response = await apiClient.get<ApiResponse<Department>>(
      `/api/v1/departments/${id}`,
    );
    return response.data;
  },

  async createDepartment(payload: CreateDepartmentPayload) {
    const response = await apiClient.post<ApiResponse<Department>>(
      "/api/v1/departments",
      payload,
    );
    return response.data;
  },

  async updateDepartment(id: number, payload: UpdateDepartmentPayload) {
    const response = await apiClient.patch<ApiResponse<Department>>(
      `/api/v1/departments/${id}`,
      payload,
    );
    return response.data;
  },

  async deactivateDepartment(id: number) {
    await apiClient.patch(`/api/v1/departments/${id}/deactivation`);
  },

  async activateDepartment(id: number) {
    const response = await apiClient.patch<ApiResponse<Department>>(
      `/api/v1/departments/${id}/activation`,
    );
    return response.data;
  },

  async getDepartmentSummary(id: number) {
    const response = await apiClient.get<ApiResponse<DepartmentSummary>>(
      `/api/v1/departments/${id}/summary`,
    );
    return response.data;
  },

  async listDepartmentCustodians(id: number, activeOnly = true) {
    const response = await apiClient.get<ApiResponse<CustodianSummary[]>>(
      `/api/v1/departments/${id}/custodians`,
      { params: { activeOnly } },
    );
    return response.data;
  },

  // Employees & Custodians
  async listEmployees(params?: EmployeeSearchParams) {
    const response = await apiClient.get<ApiResponse<PageResponse<Employee>>>(
      "/api/v1/employees",
      { params },
    );
    return response.data;
  },

  async getEmployee(id: number) {
    const response = await apiClient.get<ApiResponse<Employee>>(
      `/api/v1/employees/${id}`,
    );
    return response.data;
  },

  async createEmployee(payload: CreateEmployeePayload) {
    const response = await apiClient.post<ApiResponse<Employee>>(
      "/api/v1/employees",
      payload,
    );
    return response.data;
  },

  async updateEmployee(id: number, payload: UpdateEmployeePayload) {
    const response = await apiClient.patch<ApiResponse<Employee>>(
      `/api/v1/employees/${id}`,
      payload,
    );
    return response.data;
  },

  async deactivateEmployee(id: number) {
    await apiClient.patch(`/api/v1/employees/${id}/deactivation`);
  },

  async activateEmployee(id: number) {
    const response = await apiClient.patch<ApiResponse<Employee>>(
      `/api/v1/employees/${id}/activation`,
    );
    return response.data;
  },

  async getEmployeeDepartmentHistory(id: number) {
    const response = await apiClient.get<
      ApiResponse<EmployeeDepartmentHistory[]>
    >(`/api/v1/employees/${id}/department-history`);
    return response.data;
  },

  async listCustodians(params?: CustodianSearchParams) {
    const response = await apiClient.get<
      ApiResponse<PageResponse<CustodianSummary>>
    >("/api/v1/custodians", { params });
    return response.data;
  },

  async getCustodian(keycloakUserId: string) {
    const response = await apiClient.get<ApiResponse<CustodianSummary>>(
      `/api/v1/custodians/${encodeURIComponent(keycloakUserId)}`,
    );
    return response.data;
  },

  async associateCustodianDepartment(
    keycloakUserId: string,
    payload: AssociateCustodianDepartmentPayload,
  ) {
    const response = await apiClient.put<ApiResponse<CustodianSummary>>(
      `/api/v1/custodians/${encodeURIComponent(keycloakUserId)}/department`,
      payload,
    );
    return response.data;
  },

  async getCustodianDepartmentHistory(keycloakUserId: string) {
    const response = await apiClient.get<
      ApiResponse<EmployeeDepartmentHistory[]>
    >(
      `/api/v1/custodians/${encodeURIComponent(keycloakUserId)}/department-history`,
    );
    return response.data;
  },

  async listCustodianAssets(
    keycloakUserId: string,
    params?: { status?: AssignmentStatus } & PaginationParams,
  ) {
    const response = await apiClient.get<
      ApiResponse<PageResponse<AssetAssignment>>
    >(`/api/v1/custodians/${encodeURIComponent(keycloakUserId)}/assets`, {
      params,
    });
    return response.data;
  },

  // User Accounts Directory & Department Association
  async listUserDirectory() {
    const response = await apiClient.get<
      ApiResponse<UserDepartmentSummary[]>
    >("/api/v1/users/directory");
    return response.data;
  },

  async updateUserDepartmentAssociation(
    keycloakUserId: string,
    payload: UpdateUserDepartmentAssociationPayload,
  ) {
    const response = await apiClient.put<ApiResponse<UserDepartmentSummary>>(
      `/api/v1/users/${encodeURIComponent(keycloakUserId)}/association`,
      payload,
    );
    return response.data;
  },

  // Asset Categories
  async listCategories(params?: ReferenceListParams) {
    const response = await apiClient.get<
      ApiResponse<PageResponse<AssetCategory>>
    >("/api/v1/asset-categories", { params });
    return response.data;
  },

  async getCategory(id: number) {
    const response = await apiClient.get<ApiResponse<AssetCategory>>(
      `/api/v1/asset-categories/${id}`,
    );
    return response.data;
  },

  async createCategory(payload: {
    code: string;
    name: string;
    description?: string;
    categoryType?: CategoryType;
  }) {
    const response = await apiClient.post<ApiResponse<AssetCategory>>(
      "/api/v1/asset-categories",
      payload,
    );
    return response.data;
  },

  async updateCategory(
    id: number,
    payload: Pick<CategoryMutationPayload, "name" | "description" | "categoryType">,
  ) {
    const response = await apiClient.patch<ApiResponse<AssetCategory>>(
      `/api/v1/asset-categories/${id}`,
      payload,
    );
    return response.data;
  },

  async deactivateCategory(id: number) {
    await apiClient.patch(`/api/v1/asset-categories/${id}/deactivation`);
  },

  // Store Receiving & Items
  async createReceivingRecord(payload: CreateReceivingRecordPayload) {
    const response = await apiClient.post<ApiResponse<ReceivingRecord>>(
      "/api/v1/receiving-records",
      payload,
    );
    return response.data;
  },

  async listReceivingRecords(params?: ReceivingSearchParams) {
    const response = await apiClient.get<
      ApiResponse<PageResponse<ReceivingRecord>>
    >("/api/v1/receiving-records", { params });
    return response.data;
  },

  async getReceivingRecord(id: number) {
    const response = await apiClient.get<ApiResponse<ReceivingRecord>>(
      `/api/v1/receiving-records/${id}`,
    );
    return response.data;
  },

  async addReceivedItem(payload: AddReceivedItemPayload) {
    const response = await apiClient.post<ApiResponse<ReceivedItem>>(
      "/api/v1/received-items",
      payload,
    );
    return response.data;
  },

  async listReceivedItems(params?: ReceivedItemSearchParams) {
    const response = await apiClient.get<
      ApiResponse<PageResponse<ReceivedItem>>
    >("/api/v1/received-items", { params });
    return response.data;
  },

  async getReceivedItem(id: number) {
    const response = await apiClient.get<ApiResponse<ReceivedItem>>(
      `/api/v1/received-items/${id}`,
    );
    return response.data;
  },

  async verifyReceivedItem(id: number, payload: VerifyReceivedItemPayload) {
    const response = await apiClient.post<ApiResponse<ReceivedItem>>(
      `/api/v1/received-items/${id}/verification`,
      payload,
    );
    return response.data;
  },

  async qualifyReceivedItem(id: number, payload: QualifyReceivedItemPayload) {
    const response = await apiClient.post<ApiResponse<ReceivedItem>>(
      `/api/v1/received-items/${id}/qualification`,
      payload,
    );
    return response.data;
  },

  // Assignments
  async createAssignment(payload: CreateAssignmentPayload) {
    const response = await apiClient.post<ApiResponse<AssetAssignment>>(
      "/api/v1/assignments",
      payload,
    );
    return response.data;
  },

  async listAssignments(params?: AssignmentSearchParams) {
    const response = await apiClient.get<
      ApiResponse<PageResponse<AssetAssignment>>
    >("/api/v1/assignments", { params });
    return response.data;
  },

  async listAssetAssignments(assetId: number, params?: PaginationParams) {
    const response = await apiClient.get<
      ApiResponse<PageResponse<AssetAssignment>>
    >(`/api/v1/assets/${assetId}/assignments`, { params });
    return response.data;
  },

  async listMyPendingAssignments() {
    const response = await apiClient.get<ApiResponse<AssetAssignment[]>>(
      "/api/v1/assignments/my-pending",
    );
    return response.data;
  },

  async listMyAssignmentHistory(
    params?: { status?: AssignmentStatus } & PaginationParams,
  ) {
    const response = await apiClient.get<
      ApiResponse<PageResponse<AssetAssignment>>
    >("/api/v1/assignments/my-history", { params });
    return response.data;
  },

  async confirmAssignment(assignmentId: number) {
    const response = await apiClient.post<ApiResponse<AssetAssignment>>(
      `/api/v1/assignments/${assignmentId}/confirmation`,
    );
    return response.data;
  },

  async endAssignment(assignmentId: number, payload: EndAssignmentPayload) {
    const response = await apiClient.post<ApiResponse<AssetAssignment>>(
      `/api/v1/assignments/${assignmentId}/end`,
      payload,
    );
    return response.data;
  },

  async getCustodianAssignmentSummary(custodianSubjectId?: string) {
    const response = await apiClient.get<
      ApiResponse<CustodianAssignmentSummary>
    >("/api/v1/assignments/custodian-summary", {
      params: custodianSubjectId ? { custodianSubjectId } : undefined,
    });
    return response.data;
  },

  async createAssignmentException(payload: CreateAssignmentExceptionPayload) {
    const response = await apiClient.post<
      ApiResponse<AssignmentLimitException>
    >("/api/v1/assignments/exceptions", payload);
    return response.data;
  },

  async listAssignmentExceptions(
    params?: PaginationParams & {
      status?: AssignmentExceptionStatus;
      custodianSubjectId?: string;
      categoryId?: number;
    },
  ) {
    const response = await apiClient.get<
      ApiResponse<PageResponse<AssignmentLimitException>>
    >("/api/v1/assignments/exceptions", { params });
    return response.data;
  },

  async listPendingAssignmentExceptions(params?: PaginationParams) {
    const response = await apiClient.get<
      ApiResponse<PageResponse<AssignmentLimitException>>
    >("/api/v1/assignments/exceptions/pending", { params });
    return response.data;
  },

  async decideAssignmentException(
    id: number,
    payload: DecideAssignmentExceptionPayload,
  ) {
    const response = await apiClient.post<
      ApiResponse<AssignmentLimitException>
    >(`/api/v1/assignments/exceptions/${id}/decision`, payload);
    return response.data;
  },

  // Transfers
  async submitTransfer(payload: SubmitTransferPayload) {
    const response = await apiClient.post<ApiResponse<AssetTransfer>>(
      "/api/v1/transfers",
      payload,
    );
    return response.data;
  },

  async listTransfers(params?: TransferSearchParams) {
    const response = await apiClient.get<
      ApiResponse<PageResponse<AssetTransfer>>
    >("/api/v1/transfers", { params });
    return response.data;
  },

  async getTransfer(id: number) {
    const response = await apiClient.get<ApiResponse<AssetTransfer>>(
      `/api/v1/transfers/${id}`,
    );
    return response.data;
  },

  async decideTransfer(id: number, payload: TransferDecisionPayload) {
    const response = await apiClient.post<ApiResponse<AssetTransfer>>(
      `/api/v1/transfers/${id}/approval`,
      payload,
    );
    return response.data;
  },

  async processTransfer(id: number) {
    const response = await apiClient.post<ApiResponse<AssetTransfer>>(
      `/api/v1/transfers/${id}/processing`,
    );
    return response.data;
  },

  async confirmTransferReceipt(
    id: number,
    payload?: ConfirmTransferReceiptPayload,
  ) {
    const response = await apiClient.post<ApiResponse<AssetTransfer>>(
      `/api/v1/transfers/${id}/receipt-confirmation`,
      payload ?? {},
    );
    return response.data;
  },

  async cancelTransfer(id: number, reason: string) {
    const response = await apiClient.post<ApiResponse<AssetTransfer>>(
      `/api/v1/transfers/${id}/cancel`,
      { reason },
    );
    return response.data;
  },

  async reportTransferProblem(id: number, reason: string) {
    const response = await apiClient.post<ApiResponse<AssetTransfer>>(
      `/api/v1/transfers/${id}/report-problem`,
      { reason },
    );
    return response.data;
  },

  async getTransferHistory(id: number) {
    const response = await apiClient.get<ApiResponse<AssetTransferHistory[]>>(
      `/api/v1/transfers/${id}/history`,
    );
    return response.data;
  },

  // Disposals
  async createDisposalRequest(payload: CreateDisposalRequestPayload) {
    const response = await apiClient.post<ApiResponse<DisposalRequest>>(
      "/api/v1/disposals/requests",
      payload,
    );
    return response.data;
  },

  async listDisposalRequests(params?: DisposalSearchParams) {
    const response = await apiClient.get<
      ApiResponse<PageResponse<DisposalRequest>>
    >("/api/v1/disposals/requests", { params });
    return response.data;
  },

  async getDisposalRequest(requestId: number) {
    const response = await apiClient.get<ApiResponse<DisposalRequest>>(
      `/api/v1/disposals/requests/${requestId}`,
    );
    return response.data;
  },

  async submitDisposalRequest(requestId: number) {
    const response = await apiClient.patch<ApiResponse<DisposalRequest>>(
      `/api/v1/disposals/requests/${requestId}/submit`,
    );
    return response.data;
  },

  async listPendingDisposalApprovals(params?: PaginationParams) {
    const response = await apiClient.get<
      ApiResponse<PageResponse<DisposalRequest>>
    >("/api/v1/disposals/approvals/pending", { params });
    return response.data;
  },

  async approveDisposal(requestId: number, notes?: string) {
    const response = await apiClient.patch<ApiResponse<DisposalRequest>>(
      `/api/v1/disposals/approvals/${requestId}/approve`,
      notes ? { notes } : {},
    );
    return response.data;
  },

  async rejectDisposal(requestId: number, notes: string) {
    const response = await apiClient.patch<ApiResponse<DisposalRequest>>(
      `/api/v1/disposals/approvals/${requestId}/reject`,
      { notes },
    );
    return response.data;
  },

  async completeDisposal(
    requestId: number,
    payload: CompleteDisposalPayload,
  ) {
    const response = await apiClient.post<ApiResponse<DisposalRecord>>(
      `/api/v1/disposals/requests/${requestId}/complete`,
      payload,
    );
    return response.data;
  },

  async listAssetDisposalHistory(assetId: number) {
    const response = await apiClient.get<ApiResponse<DisposalRequest[]>>(
      `/api/v1/disposals/assets/${assetId}/history`,
    );
    return response.data;
  },
};