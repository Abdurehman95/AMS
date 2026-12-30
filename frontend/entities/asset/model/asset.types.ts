export type AssetStatus =
  | "REGISTERED"
  | "AVAILABLE"
  | "ASSIGNED"
  | "UNDER_MAINTENANCE"
  | "UNAVAILABLE"
  | "PENDING_DISPOSAL"
  | "DISPOSED";

export type AssetCondition = "NEW" | "GOOD" | "FAIR" | "POOR" | "DAMAGED";

export type CategoryType = "HARDWARE" | "SOFTWARE";

export interface Asset {
  id: number;
  assetTag: string;
  name: string;
  description: string | null;
  categoryId: number;
  categoryCode: string;
  categoryName: string;
  categoryType?: CategoryType;
  receivedItemId: number | null;
  serialNumber: string | null;
  model: string | null;
  manufacturer: string | null;
  acquisitionDate: string | null;
  acquisitionCost: number | null;
  currencyCode: string | null;
  status: AssetStatus;
  currentCondition: AssetCondition;
  location: string | null;
  notes: string | null;
  warrantyStartDate?: string | null;
  warrantyExpiryDate?: string | null;
  processor?: string | null;
  ramSpec?: string | null;
  storageSpec?: string | null;
  operatingSystem?: string | null;
  otherSpecs?: string | null;
  ipAddress?: string | null;
  macAddress?: string | null;
  hostname?: string | null;
  currentDepartmentId: number | null;
  currentDepartmentCode: string | null;
  currentCustodianSubjectId: string | null;
  hardwareModelId?: number | null;
  hardwareModelCode?: string | null;
  hardwareModelName?: string | null;
  locationId?: number | null;
  locationName?: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface AssetCategory {
  id: number;
  code: string;
  name: string;
  description: string | null;
  categoryType?: CategoryType;
  maxActivePerEmployee?: number | null;
  active: boolean;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export type ConditionChangeSource =
  | "MANUAL"
  | "RECEIVING"
  | "TRANSFER"
  | "MAINTENANCE_HANDOFF"
  | "DISPOSAL";

export interface AssetConditionHistory {
  id: number;
  assetId: number;
  previousCondition: AssetCondition | null;
  newCondition: AssetCondition;
  remarks: string;
  changedBySubjectId: string;
  changedAt: string;
  source: ConditionChangeSource;
}

export interface LifecycleEvent {
  eventType: string;
  timestamp: string;
  actorSubjectId: string | null;
  summary: string;
  metadata: Record<string, unknown> | null;
}

export interface AssetDocument {
  id: number;
  assetId: number;
  documentType: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  checksumSha256: string;
  uploadedBy: string;
  uploadedAt: string;
}

export interface RegisterAssetPayload {
  receivedItemId: number;
  name: string;
  description?: string;
  categoryId: number;
  serialNumber?: string;
  model?: string;
  manufacturer?: string;
  acquisitionDate?: string;
  acquisitionCost?: number;
  currencyCode?: string;
  initialCondition?: AssetCondition;
  location?: string;
  notes?: string;
  warrantyStartDate?: string;
  warrantyExpiryDate?: string;
  processor?: string;
  ramSpec?: string;
  storageSpec?: string;
  operatingSystem?: string;
  otherSpecs?: string;
  ipAddress?: string;
  macAddress?: string;
  hostname?: string;
  hardwareModelId?: number;
  locationId?: number;
}

export interface RegisterAssetDeviceEntry {
  name: string;
  description?: string;
  serialNumber?: string;
  acquisitionDate?: string;
  acquisitionCost?: number;
  currencyCode?: string;
  initialCondition?: AssetCondition;
  location?: string;
  locationId?: number;
  notes?: string;
  warrantyStartDate?: string;
  warrantyExpiryDate?: string;
  processor?: string;
  ramSpec?: string;
  storageSpec?: string;
  operatingSystem?: string;
  otherSpecs?: string;
  ipAddress?: string;
  macAddress?: string;
  hostname?: string;
}

export interface RegisterAssetBatchPayload {
  receivedItemId: number;
  hardwareModelId: number;
  categoryId?: number;
  devices: RegisterAssetDeviceEntry[];
}

export interface UpdateAssetMetadataPayload {
  name?: string;
  description?: string;
  location?: string;
  notes?: string;
  serialNumber?: string;
  model?: string;
  manufacturer?: string;
  warrantyExpiryDate?: string;
  processor?: string;
  ramSpec?: string;
  storageSpec?: string;
  operatingSystem?: string;
  ipAddress?: string;
  macAddress?: string;
  hostname?: string;
  hardwareModelId?: number;
  locationId?: number;
}

export interface ChangeConditionPayload {
  newCondition: AssetCondition;
  remarks: string;
  source?: ConditionChangeSource;
}

export interface CategoryMutationPayload {
  code?: string;
  name: string;
  description?: string;
  categoryType?: CategoryType;
}

