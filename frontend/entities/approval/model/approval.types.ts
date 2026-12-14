export type ApprovalStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface MaintenanceApproval {
  id: number;
  maintenanceRequestId: number;
  requestedBySubjectId: string;
  approvedBySubjectId: string | null;
  approvalStatus: ApprovalStatus;
  approvalRemarks: string | null;
  requestedAt: string;
  decidedAt: string | null;
}

