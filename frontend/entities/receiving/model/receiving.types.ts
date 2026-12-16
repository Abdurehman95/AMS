export type ReceivingType = "PURCHASE" | "DONATION";

export type ReceivingRecordStatus = "OPEN" | "COMPLETED";

export type VerificationStatus = "PENDING" | "VERIFIED" | "REJECTED";

export type QualificationStatus =
  | "PENDING"
  | "FIXED_ASSET"
  | "INVENTORY_ITEM"
  | "REJECTED";

export interface ReceivedItem {
  id: number;
  receivingRecordId: number;
  receivingReference: string;
  receivingType: ReceivingType;
  receivedDate: string;
  sourceName: string;
  itemName: string;
  description: string | null;
  quantity: number;
  unitCost: number | null;
  verificationStatus: VerificationStatus;
  verificationNotes: string | null;
  verifiedBy: string | null;
  verifiedAt: string | null;
  qualificationStatus: QualificationStatus;
  qualificationNotes: string | null;
  qualifiedBy: string | null;
  qualifiedAt: string | null;
  qualifiedAssetId: number | null;
  createdAt: string;
}

export interface ReceivingRecord {
  id: number;
  receivingReference: string;
  receivingType: ReceivingType;
  sourceReference: string | null;
  receivedDate: string;
  sourceName: string;
  description: string | null;
  receivedBy: string;
  status: ReceivingRecordStatus;
  items: ReceivedItem[];
  createdAt: string;
}

export interface CreateReceivingRecordPayload {
  receivingReference: string;
  receivingType: ReceivingType;
  sourceReference?: string;
  receivedDate: string;
  sourceName?: string;
  description?: string;
  items?: Array<{
    itemName: string;
    description?: string;
    quantity: number;
    unitCost?: number;
  }>;
}

export interface AddReceivedItemPayload {
  receivingRecordId: number;
  itemName: string;
  description?: string;
  quantity: number;
  unitCost?: number;
}

export interface VerifyReceivedItemPayload {
  outcome: Exclude<VerificationStatus, "PENDING">;
  notes?: string;
}

export interface QualifyReceivedItemPayload {
  outcome: Exclude<QualificationStatus, "PENDING">;
  notes?: string;
}

