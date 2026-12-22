import type { AssetCondition } from "@/entities/asset/model/asset.types";

export type ReceivingType = "PURCHASE" | "DONATION";

export type ReceivingRecordStatus = "OPEN" | "COMPLETED";

export type VerificationStatus = "PENDING" | "VERIFIED" | "REJECTED";

export type ReceivedItemType = "HARDWARE" | "SOFTWARE";

export type QualificationStatus =
  | "PENDING"
  | "FIXED_ASSET"
  | "INVENTORY_ITEM"
  | "SOFTWARE_LICENSE"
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
  itemType?: ReceivedItemType;
  manufacturer?: string | null;
  model?: string | null;
  serialNumber?: string | null;
  itemCondition?: AssetCondition | null;
  softwarePublisher?: string | null;
  licenseType?: string | null;
  licensingModel?: string | null;
  licenseAgreementRef?: string | null;
  verificationStatus: VerificationStatus;
  verificationNotes: string | null;
  verifiedBy: string | null;
  verifiedAt: string | null;
  qualificationStatus: QualificationStatus;
  qualificationNotes: string | null;
  qualifiedBy: string | null;
  qualifiedAt: string | null;
  qualifiedAssetId: number | null;
  registeredAssetCount?: number;
  remainingAssetQuantity?: number;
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

export interface ReceivingItemInput {
  itemName: string;
  description?: string;
  quantity: number;
  unitCost?: number;
  itemType?: ReceivedItemType;
  manufacturer?: string;
  model?: string;
  serialNumber?: string;
  itemCondition?: AssetCondition;
  softwarePublisher?: string;
  licenseType?: string;
  licensingModel?: string;
  licenseAgreementRef?: string;
}

export interface CreateReceivingRecordPayload {
  receivingReference: string;
  receivingType: ReceivingType;
  sourceReference?: string;
  receivedDate: string;
  sourceName?: string;
  description?: string;
  items?: ReceivingItemInput[];
}

export interface AddReceivedItemPayload extends ReceivingItemInput {
  receivingRecordId: number;
}

export interface VerifyReceivedItemPayload {
  outcome: Exclude<VerificationStatus, "PENDING">;
  notes?: string;
}

export interface QualifyReceivedItemPayload {
  outcome: Exclude<QualificationStatus, "PENDING">;
  notes?: string;
}
