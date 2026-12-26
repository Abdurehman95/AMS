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
  requestReference?: string | null;
  assetId?: number | null;
  assetTagSnapshot?: string | null;
  priority?: string | null;
  problemDescription?: string | null;
  faultDescription?: string | null;
  rootCause?: string | null;
  recommendedAction?: string | null;
  totalMaterialCost?: number | null;
  latestInspectionFindings?: string | null;
  latestInspectionCondition?: string | null;
  latestInspectionRecommendation?: string | null;
  diagnosisId?: number | null;
  repairClassification?: string | null;
  replacementDetails?: string | null;
  estimatedCost?: number | null;
}

