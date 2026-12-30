export type AssignmentStatus =
  | "PENDING_CONFIRMATION"
  | "ACTIVE"
  | "ENDED"
  | "CANCELLED";

export interface AssetAssignment {
  id: number;
  assetId: number;
  assetTag: string;
  assetName: string;
  departmentId: number;
  departmentCode: string;
  departmentName: string;
  custodianSubjectId: string;
  status: AssignmentStatus;
  assignedBy: string;
  assignedAt: string;
  confirmedAt: string | null;
  endedAt: string | null;
  endReason: string | null;
  transferRequestId?: number | null;
}

export interface CreateAssignmentPayload {
  assetId: number;
  departmentId: number;
  custodianSubjectId: string;
  exceptionRequestId?: number;
}

export interface EndAssignmentPayload {
  reason: string;
}

export type AssignmentExceptionStatus =
  | "PENDING_APPROVAL"
  | "APPROVED"
  | "REJECTED"
  | "CONSUMED"
  | "CANCELLED";

export interface AssignmentLimitException {
  id: number;
  exceptionReference: string;
  custodianSubjectId: string;
  departmentId: number;
  departmentCode: string;
  departmentName: string;
  assetCategoryId: number;
  assetCategoryCode: string;
  assetCategoryName: string;
  assetId: number | null;
  assetTag: string | null;
  assetName: string | null;
  requestedBySubjectId: string;
  reason: string;
  status: AssignmentExceptionStatus;
  currentActiveCount: number;
  policyLimit: number;
  decidedBySubjectId: string | null;
  decidedAt: string | null;
  decisionNotes: string | null;
  consumedAssignmentId: number | null;
  consumedAt: string | null;
  createdAt: string;
}

export interface CreateAssignmentExceptionPayload {
  custodianSubjectId: string;
  departmentId: number;
  assetCategoryId: number;
  assetId?: number;
  reason: string;
}

export interface DecideAssignmentExceptionPayload {
  approved: boolean;
  notes?: string;
}

export interface CategoryAssignmentUsage {
  categoryId: number;
  categoryCode: string;
  categoryName: string;
  activeCount: number;
  pendingCount: number;
  totalOpenCount: number;
  maxActivePerEmployee: number | null;
  limitReached: boolean;
}

export interface AssignedAssetSnapshot {
  assignmentId: number;
  assetId: number;
  assetTag: string;
  assetName: string;
  categoryId: number | null;
  categoryCode: string;
  categoryName: string;
  status: string;
}

export interface CustodianAssignmentSummary {
  custodianSubjectId: string;
  totalOpenCount: number;
  categoryUsage: CategoryAssignmentUsage[];
  assignedAssets: AssignedAssetSnapshot[];
  approvedExceptions: AssignmentLimitException[];
}

