export type DisposalRequestStatus =
  | "DRAFT"
  | "PENDING_APPROVAL"
  | "APPROVED"
  | "REJECTED"
  | "COMPLETED"
  | "CANCELLED";

export interface DisposalRequest {
  id: number;
  disposalReference: string;
  assetId: number;
  assetTag: string;
  assetName: string;
  requestedBySubjectId: string;
  reason: string;
  requestedDate: string;
  submittedAt: string | null;
  decidedBySubjectId: string | null;
  decidedAt: string | null;
  decisionNotes: string | null;
  status: DisposalRequestStatus;
  version: number;
  createdAt: string;
}

export interface DisposalRecord {
  id: number;
  disposalRequestId: number;
  disposalReference: string;
  assetId: number;
  assetTag: string;
  assetName: string;
  disposalMethod: string;
  disposalDate: string;
  disposalValue: number | null;
  remarks: string | null;
  recordedBySubjectId: string;
  createdAt: string;
}

export interface CreateDisposalRequestPayload {
  assetId: number;
  reason: string;
  requestedDate?: string;
  submitForApproval: boolean;
}

export interface CompleteDisposalPayload {
  disposalMethod: string;
  disposalDate?: string;
  disposalValue?: number;
  remarks?: string;
}

