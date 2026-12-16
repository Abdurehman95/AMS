export type TransferStatus =
  | "PENDING_APPROVAL"
  | "APPROVED"
  | "REJECTED"
  | "PROCESSED"
  | "RECEIVED"
  | "CANCELLED";

export interface AssetTransfer {
  id: number;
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
}

export interface SubmitTransferPayload {
  assetId: number;
  toDepartmentId: number;
  toCustodianSubjectId: string;
  reason: string;
}

export interface TransferDecisionPayload {
  approved: boolean;
  notes?: string;
}

