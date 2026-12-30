import type { AssetCondition } from "@/entities/asset/model/asset.types";

export type SoftwareLicenseType =
  | "PER_USER"
  | "PER_DEVICE"
  | "SUBSCRIPTION"
  | "PERPETUAL";

export type LicensingModel =
  | "NAMED_USER"
  | "CONCURRENT"
  | "DEVICE"
  | "ENTERPRISE";

export type SoftwareLicenseStatus =
  | "ACTIVE"
  | "EXPIRING_SOON"
  | "EXPIRED"
  | "SUSPENDED"
  | "RETIRED";

export type AllocationTargetType = "EMPLOYEE" | "DEVICE";

export type LicenseAllocationStatus = "ACTIVE" | "DEALLOCATED";

export type LicenseReservationStatus =
  | "RESERVED"
  | "ALLOCATED"
  | "RELEASED"
  | "EXPIRED";

export type InstallationStatus = "INSTALLED" | "REMOVED";

export type InstallationComplianceStatus =
  | "COMPLIANT"
  | "REVIEW_REQUIRED"
  | "NON_COMPLIANT"
  | "REMOVED";

export type RenewalRequestStatus =
  | "PENDING_APPROVAL"
  | "APPROVED"
  | "REJECTED"
  | "COMPLETED";

export type AssetReturnStatus =
  | "PENDING_CONFIRMATION"
  | "CONFIRMED"
  | "CANCELLED";

export interface SoftwareProduct {
  id: number;
  productCode: string;
  name: string;
  publisher: string;
  versionFamily: string | null;
  categoryId: number | null;
  categoryCode: string | null;
  categoryName: string | null;
  licenseRequired: boolean;
  description: string | null;
  active: boolean;
  version: number;
  createdAt: string;
  updatedAt: string | null;
}

export interface SoftwareProductPayload {
  productCode: string;
  name: string;
  publisher: string;
  versionFamily?: string;
  categoryId?: number;
  licenseRequired?: boolean;
  description?: string;
  active?: boolean;
}

export interface SoftwareLicense {
  id: number;
  licenseCode: string;
  softwareProductId: number;
  productCode: string;
  productName: string;
  publisher: string;
  licenseName: string;
  vendor: string | null;
  licenseType: SoftwareLicenseType;
  licensingModel: LicensingModel;
  purchasedQuantity: number;
  allocatedQuantity: number;
  reservedQuantity?: number;
  availableQuantity: number;
  purchaseDate: string | null;
  expirationDate: string | null;
  daysUntilExpiration: number | null;
  purchaseCost: number | null;
  contractReference: string | null;
  licenseKeyMasked: string | null;
  receivedItemId: number | null;
  status: SoftwareLicenseStatus;
  effectiveStatus: SoftwareLicenseStatus;
  notes: string | null;
  version: number;
  createdAt: string;
  updatedAt: string | null;
}

export interface CreateSoftwareLicensePayload {
  softwareProductId: number;
  licenseName: string;
  vendor?: string;
  licenseType: SoftwareLicenseType;
  licensingModel: LicensingModel;
  purchasedQuantity: number;
  purchaseDate?: string;
  expirationDate?: string;
  purchaseCost?: number;
  contractReference?: string;
  rawLicenseKey?: string;
  receivedItemId?: number;
  notes?: string;
}

export interface UpdateSoftwareLicensePayload {
  licenseName?: string;
  vendor?: string;
  licenseType?: SoftwareLicenseType;
  licensingModel?: LicensingModel;
  purchasedQuantity?: number;
  purchaseDate?: string;
  expirationDate?: string;
  purchaseCost?: number;
  contractReference?: string;
  rawLicenseKey?: string;
  status?: SoftwareLicenseStatus;
  notes?: string;
}

export interface LicenseAllocation {
  id: number;
  softwareLicenseId: number;
  licenseCode: string;
  licenseName: string;
  softwareProductId: number;
  productCode: string;
  productName: string;
  allocationTargetType: AllocationTargetType;
  employeeId: number | null;
  employeeCode: string | null;
  employeeName: string | null;
  assetId: number | null;
  assetTag: string | null;
  assetName: string | null;
  departmentId: number | null;
  departmentCode: string | null;
  departmentName: string | null;
  allocatedBy: string;
  allocatedAt: string;
  deallocatedAt: string | null;
  deallocatedBy: string | null;
  deallocationReason: string | null;
  status: LicenseAllocationStatus;
  notes: string | null;
  reservationId?: number | null;
  reservationCode?: string | null;
  createdAt: string;
}

export interface LicenseSeatReservation {
  id: number;
  reservationCode: string;
  softwareRequestId: number | null;
  requestNumber: string | null;
  softwareProductId: number;
  productCode: string;
  productName: string;
  softwareLicenseId: number;
  licenseCode: string;
  licenseName: string;
  allocationTargetType: AllocationTargetType;
  employeeId: number | null;
  employeeCode: string | null;
  employeeName: string | null;
  assetId: number | null;
  assetTag: string | null;
  assetName: string | null;
  departmentId: number | null;
  departmentCode: string | null;
  status: LicenseReservationStatus;
  protectedDuringInstall: boolean;
  reservedBySubjectId: string;
  reservedAt: string;
  expiresAt: string;
  releasedAt: string | null;
  expiredAt: string | null;
  convertedAt: string | null;
  licenseAllocationId: number | null;
  releaseReason: string | null;
  notes: string | null;
  version: number;
}

export interface CreateLicenseAllocationPayload {
  softwareLicenseId: number;
  allocationTargetType: AllocationTargetType;
  employeeId?: number;
  assetId?: number;
  departmentId?: number;
  notes?: string;
}

export interface SoftwareInstallation {
  id: number;
  assetId: number;
  assetTag: string;
  assetName: string;
  assetHostname: string | null;
  softwareProductId: number;
  productCode: string;
  productName: string;
  publisher: string;
  licenseAllocationId: number | null;
  softwareLicenseId: number | null;
  licenseCode: string | null;
  installedVersion: string | null;
  installationDate: string;
  installedBy: string | null;
  complianceStatus: InstallationComplianceStatus;
  status: InstallationStatus;
  removedAt: string | null;
  removedBy: string | null;
  notes: string | null;
  createdAt: string;
}

export interface CreateSoftwareInstallationPayload {
  assetId: number;
  softwareProductId: number;
  licenseAllocationId?: number;
  installedVersion?: string;
  installationDate?: string;
  installedBy?: string;
  notes?: string;
}

export interface SoftwareLicenseRenewal {
  id: number;
  renewalCode: string;
  softwareLicenseId: number;
  licenseCode: string;
  licenseName: string;
  softwareProductId: number;
  productName: string;
  requestedBySubjectId: string;
  requestedAt: string;
  requestedQuantity: number;
  proposedExpirationDate: string | null;
  estimatedCost: number | null;
  justification: string;
  previousQuantity: number;
  previousExpirationDate: string | null;
  status: RenewalRequestStatus;
  decidedBySubjectId: string | null;
  decidedAt: string | null;
  decisionNotes: string | null;
  completedBySubjectId: string | null;
  completedAt: string | null;
  renewalContractReference: string | null;
  createdAt: string;
}

export interface CreateLicenseRenewalPayload {
  renewalCode: string;
  softwareLicenseId: number;
  requestedQuantity: number;
  proposedExpirationDate?: string;
  estimatedCost?: number;
  justification: string;
}

export interface CompleteLicenseRenewalPayload {
  finalizedQuantity?: number;
  finalizedExpirationDate?: string;
  finalizedCost?: number;
  renewalContractReference?: string;
}

export interface SoftwareSummary {
  totalProducts: number;
  activeProducts: number;
  totalLicenses: number;
  activeLicenses: number;
  expiringSoonLicenses: number;
  expiredLicenses: number;
  perpetualLicenses: number;
  totalPurchasedSeats: number;
  totalAllocatedSeats: number;
  totalReservedSeats?: number;
  totalAvailableSeats: number;
  activeAllocations: number;
  activeReservations?: number;
  expiredReservations?: number;
  activeInstallations: number;
  reviewRequiredInstallations: number;
  nonCompliantInstallations?: number;
  pendingRenewals: number;
  approvedRenewalsWaitingCompletion: number;
  pendingAssetReturns: number;
}

export interface AssetReturn {
  id: number;
  assignmentId: number;
  assetId: number;
  assetTag: string;
  assetName: string;
  departmentId: number;
  departmentCode: string;
  departmentName: string;
  requestedBySubjectId: string;
  requestedAt: string;
  returnReason: string;
  reportedCondition: AssetCondition | null;
  status: AssetReturnStatus;
  confirmedBySubjectId: string | null;
  confirmedAt: string | null;
  confirmedCondition: AssetCondition | null;
  confirmationNotes: string | null;
  createdAt: string;
}

export interface CreateAssetReturnPayload {
  assignmentId: number;
  returnReason: string;
  reportedCondition?: AssetCondition;
}

export interface ConfirmAssetReturnPayload {
  confirmedCondition?: AssetCondition;
  confirmationNotes?: string;
}

