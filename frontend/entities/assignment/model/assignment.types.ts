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
}

export interface EndAssignmentPayload {
  reason: string;
}

