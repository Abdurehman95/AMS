export type TransferStatus =
  | "PENDING_APPROVAL"
  | "APPROVED"
  | "REJECTED"
  | "PROCESSED"
  | "AWAITING_RECEIPT"
  | "RECEIVED"
  | "CANCELLED";

export interface AssetTransfer {
  id: number;
  transferReference: string;
  assetId: number;
  assetTag: string;
  fromDepartmentId: number;
  fromDepartmentCode: string;
  toDepartmentId: number;
  toDepartmentCode: string;
  fromCustodianSubjectId: string | null;
  toCustodianSubjectId: string;
  requestedBySubjectId: string;
  reason: string;
  requestedAt: string;
  decidedBySubjectId: string | null;
  decidedAt: string | null;
  decisionNotes: string | null;
  processedAt: string | null;
  receivedAt: string | null;
  status: TransferStatus;
  version: number;
  sourceAssignmentId?: number | null;
  pendingAssignmentId?: number | null;
  processedBySubjectId?: string | null;
  receivedBySubjectId?: string | null;
  receiptRemarks?: string | null;
  confirmedLocationId?: number | null;
  confirmedLocationName?: string | null;
  previousLocationSnapshot?: string | null;
  additionalNotes?: string | null;
  observedCondition?: string | null;
  cancelledBySubjectId?: string | null;
  cancelledAt?: string | null;
  cancellationReason?: string | null;
  problemReportedBySubjectId?: string | null;
  problemReportedAt?: string | null;
  problemReportReason?: string | null;
  complianceSyncStatus?: string | null;
  complianceSyncError?: string | null;
}

export interface AssetTransferHistory {
  id: number;
  transferRequestId: number;
  assetId: number;
  transferReference: string;
  actorSubjectId: string;
  action: string;
  previousStatus: string | null;
  newStatus: string | null;
  remarks: string | null;
  occurredAt: string;
}

export interface SubmitTransferPayload {
  assetId: number;
  toDepartmentId: number;
  toCustodianSubjectId: string;
  reason: string;
  additionalNotes?: string;
}

export interface ConfirmTransferReceiptPayload {
  receiptRemarks?: string;
  confirmedLocationId?: number;
  observedCondition?: string;
}

export interface TransferDecisionPayload {
  approved: boolean;
  notes?: string;
}

