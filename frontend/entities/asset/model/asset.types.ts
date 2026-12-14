export type AssetStatus =
  | "REGISTERED"
  | "AVAILABLE"
  | "ASSIGNED"
  | "UNDER_MAINTENANCE"
  | "UNAVAILABLE"
  | "PENDING_DISPOSAL"
  | "DISPOSED";

export type AssetCondition = "NEW" | "GOOD" | "FAIR" | "POOR" | "DAMAGED";

export interface Asset {
  id: number;
  assetTag: string;
  name: string;
  description: string | null;
  categoryId: number;
  categoryCode: string;
  categoryName: string;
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
  currentDepartmentId: number | null;
  currentDepartmentCode: string | null;
  currentCustodianSubjectId: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}

