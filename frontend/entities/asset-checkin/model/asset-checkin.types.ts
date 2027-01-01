import type {
  AssetCondition,
  AssetStatus,
} from "@/entities/asset/model/asset.types";

export type CheckInCondition = "GOOD" | "FAIR" | "DAMAGED" | "FAULTY";
export type CheckInReturnReason =
  | "REPLACEMENT"
  | "TEMPORARY_RETURN"
  | "DEPARTMENT_REASSIGNMENT"
  | "MAINTENANCE"
  | "NO_LONGER_REQUIRED"
  | "OTHER";
export type FunctionalCheckStatus =
  | "PASS"
  | "FAIL"
  | "NOT_TESTED"
  | "NOT_APPLICABLE";
export type AccessoryReturnCondition = "RETURNED" | "MISSING" | "DAMAGED";
export type AcknowledgmentStatus =
  | "PENDING"
  | "AGREED"
  | "DISPUTED"
  | "UNAVAILABLE";
export type ReadinessCheckStatus = "COMPLETED" | "PENDING" | "NOT_APPLICABLE";
export type ReadinessResult = "PASSED" | "INCOMPLETE";
export type MaintenanceReferralStatus =
  | "NONE"
  | "PENDING"
  | "REFERRED"
  | "FAILED";
export type CheckInReturnStatus =
  | "PENDING_CONFIRMATION"
  | "DRAFT_INSPECTION"
  | "CONFIRMED"
  | "CANCELLED";

export interface IssuedAccessoryItem {
  inventoryItemId: number;
  sku: string;
  name: string;
  unitOfMeasure: string;
  netQuantity: number;
}

export interface ChecklistItemRecord {
  itemKey: string;
  label: string;
  status: string;
  notes?: string | null;
}

export interface FunctionalCheckRecord {
  checkKey: string;
  label: string;
  result: FunctionalCheckStatus;
  notes?: string | null;
}

export interface VerifyAssetCheckInResponse {
  assetId: number;
  assetTag: string;
  assetName: string;
  hardwareModel: string | null;
  serialNumber: string | null;
  categoryId: number | null;
  categoryName: string | null;
  currentAssetStatus: AssetStatus;
  currentAssetCondition?: AssetCondition | null;
  manufacturer?: string | null;
  description?: string | null;
  processor?: string | null;
  ramSpec?: string | null;
  storageSpec?: string | null;
  operatingSystem?: string | null;
  otherSpecs?: string | null;
  location?: string | null;
  acquisitionDate?: string | null;
  acquisitionType?: string | null;
  warrantyStartDate?: string | null;
  warrantyExpiryDate?: string | null;
  assignmentId: number;
  assignedAt: string;
  departmentId: number | null;
  departmentCode: string | null;
  departmentName: string | null;
  employeeSubjectId: string;
  employeeId: number | null;
  employeeCode: string | null;
  employeeName: string;
  activeDeviceLicenseCount: number;
  issuedAccessories: IssuedAccessoryItem[];
  existingDraftReturnId: number | null;
  existingDraftReturnRef: string | null;
}

export interface SaveReceiptPayload {
  assetTag: string;
  returnReasonCode: CheckInReturnReason;
  returnReason?: string;
  physicalReceiptConfirmed: boolean;
  tagMatchesDatabase: boolean;
  serialModelVerified: boolean;
  actualPresenterName: string;
  actualPresenterSubjectId?: string;
  thirdPartyReturn?: boolean;
  discrepancyNotes?: string;
}

export interface AccessoryInspectionInput {
  inventoryItemId: number | null;
  accessorySku: string | null;
  accessoryName: string;
  expectedQuantity: number;
  returnedQuantity: number;
  returnCondition: AccessoryReturnCondition;
  comments?: string;
}

export interface SaveInspectionPayload {
  assetTag: string;
  returnReasonCode?: CheckInReturnReason;
  returnReason?: string;
  inspectionCondition: CheckInCondition;
  inspectionComments?: string;
  accessories: AccessoryInspectionInput[];
  physicalChecklist?: ChecklistItemRecord[];
  functionalChecks?: FunctionalCheckRecord[];
}

export interface SaveAcknowledgmentPayload {
  status: Exclude<AcknowledgmentStatus, "PENDING">;
  comments?: string;
  unavailableReason?: string;
  witnessInformation?: string;
}

export interface SubmitReadinessPayload {
  physicalUsable: boolean;
  backupStatus: ReadinessCheckStatus;
  dataWipeStatus: ReadinessCheckStatus;
  licenseReleaseStatus: ReadinessCheckStatus;
  accessoriesReviewed: boolean;
  readinessComments?: string;
}

export interface CheckInAccessoryRecord {
  id: number;
  inventoryItemId: number | null;
  accessorySku: string | null;
  accessoryName: string;
  expectedQuantity: number;
  returnedQuantity: number;
  returnCondition: AccessoryReturnCondition;
  comments: string | null;
}

export interface CheckInAttachmentRecord {
  id: number;
  assetDocumentId: number;
  fileName: string;
  contentType: string | null;
  uploadedBySubjectId: string;
  uploadedAt: string;
}

export interface ReadinessAssessmentRecord {
  id: number;
  assessedBySubjectId: string;
  physicalUsable: boolean;
  backupStatus: ReadinessCheckStatus;
  dataWipeStatus: ReadinessCheckStatus;
  licenseReleaseStatus: ReadinessCheckStatus;
  accessoriesReviewed: boolean;
  readinessComments: string | null;
  readinessResult: ReadinessResult;
  outstandingChecks: string[];
  assessedAt: string;
}

export interface CheckInDetail {
  id: number;
  returnReference: string | null;
  status: CheckInReturnStatus;
  channel: string;
  assetId: number;
  assetTag: string;
  assetName: string;
  hardwareModel: string | null;
  serialNumber: string | null;
  categoryName: string | null;
  currentAssetStatus: AssetStatus;
  currentAssetCondition?: AssetCondition | null;
  manufacturer?: string | null;
  description?: string | null;
  processor?: string | null;
  ramSpec?: string | null;
  storageSpec?: string | null;
  operatingSystem?: string | null;
  otherSpecs?: string | null;
  location?: string | null;
  acquisitionDate?: string | null;
  acquisitionType?: string | null;
  warrantyStartDate?: string | null;
  warrantyExpiryDate?: string | null;
  assignmentId: number;
  assignedAt: string;
  assignmentStatus: string;
  departmentId: number | null;
  departmentCode: string | null;
  departmentName: string | null;
  employeeId: number | null;
  employeeCode: string | null;
  employeeName: string;
  employeeSubjectId: string;
  returnReason: string;
  inspectionCondition: CheckInCondition | null;
  inspectionComments: string | null;
  inspectedBySubjectId: string | null;
  inspectedAt: string | null;
  acknowledgmentStatus: AcknowledgmentStatus;
  acknowledgmentComments: string | null;
  acknowledgedBySubjectId: string | null;
  acknowledgedAt: string | null;
  unavailableReason: string | null;
  witnessInformation: string | null;
  confirmedBySubjectId: string | null;
  confirmedAt: string | null;
  confirmationNotes: string | null;
  readinessStatus: string;
  maintenanceRequestId: number | null;
  maintenanceRequestReference: string | null;
  maintenanceReferralStatus: MaintenanceReferralStatus;
  maintenanceReferralError: string | null;
  activeDeviceLicenseCount: number;
  accessories: CheckInAccessoryRecord[];
  attachments: CheckInAttachmentRecord[];
  readinessAssessment: ReadinessAssessmentRecord | null;
  returnReasonCode?: CheckInReturnReason | null;
  physicalReceiptConfirmed?: boolean;
  physicalReceiptConfirmedAt?: string | null;
  physicalReceiptConfirmedBySubjectId?: string | null;
  tagMatchesDatabase?: boolean;
  serialModelVerified?: boolean;
  actualPresenterName?: string | null;
  actualPresenterSubjectId?: string | null;
  thirdPartyReturn?: boolean;
  discrepancyNotes?: string | null;
  physicalChecklist?: ChecklistItemRecord[];
  functionalChecks?: FunctionalCheckRecord[];
}

