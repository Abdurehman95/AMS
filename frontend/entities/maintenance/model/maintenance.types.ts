export type MaintenancePriority = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export type MaintenanceStatus =
  | "REQUESTED"
  | "ASSIGNED"
  | "INSPECTED"
  | "DIAGNOSED"
  | "PENDING_APPROVAL"
  | "APPROVED"
  | "APPROVAL_REJECTED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CANCELLED";

export interface MaintenanceRequest {
  id: number;
  requestReference: string;
  assetId: number;
  assetTagSnapshot: string;
  requestedBySubjectId: string;
  requestDate: string;
  problemDescription: string;
  priority: MaintenancePriority;
  majorMaintenance: boolean;
  status: MaintenanceStatus;
  assignedTechnicianSubjectId: string | null;
  completedAt: string | null;
  completionNotes: string | null;
  totalMaterialCost: number | null;
  version: number;
  createdAt: string;
}

export type SparePartStatus = "ACTIVE" | "INACTIVE";

export interface SparePart {
  id: number;
  partCode: string;
  partName: string;
  description: string | null;
  unitOfMeasure: string;
  availableQuantity: number;
  minimumQuantity: number | null;
  unitCost: number | null;
  status: SparePartStatus;
}

export interface MaintenanceInspection {
  id: number;
  maintenanceRequestId: number;
  inspectionDate: string;
  inspectedBySubjectId: string;
  findings: string;
  conditionAssessment: string | null;
  recommendation: string | null;
}

export interface MaintenanceDiagnosis {
  id: number;
  maintenanceRequestId: number;
  diagnosedBySubjectId: string;
  faultDescription: string;
  rootCause: string | null;
  recommendedAction: string | null;
  majorRepairRequired: boolean;
  diagnosedAt: string;
}

export interface MaintenanceWorkRecord {
  id: number;
  maintenanceRequestId: number;
  technicianSubjectId: string;
  workDescription: string;
  workStartedAt: string | null;
  workCompletedAt: string | null;
  workResult: string | null;
  laborCost: number | null;
  createdAt: string;
}

export interface MaterialUsage {
  id: number;
  maintenanceRequestId: number;
  sparePartId: number;
  partCode: string;
  partName: string;
  unitOfMeasure: string;
  quantityUsed: number;
  unitCostAtUsage: number | null;
  recordedBySubjectId: string;
  usedAt: string;
}

export interface CreateMaintenanceRequestPayload {
  assetId: number;
  problemDescription: string;
  priority?: MaintenancePriority;
  majorMaintenance: boolean;
}

export interface RecordInspectionPayload {
  findings: string;
  conditionAssessment?: string;
  recommendation?: string;
}

export interface RecordDiagnosisPayload {
  faultDescription: string;
  rootCause?: string;
  recommendedAction?: string;
  majorRepairRequired: boolean;
}

export interface RecordWorkPayload {
  workDescription: string;
  workStartedAt?: string;
  workCompletedAt?: string;
  workResult?: string;
  laborCost?: number;
}

export interface CompleteMaintenancePayload {
  completionNotes: string;
  resultingAssetCondition?: string;
}

export interface CreateSparePartPayload {
  partCode: string;
  partName: string;
  description?: string;
  unitOfMeasure: string;
  availableQuantity: number;
  minimumQuantity?: number;
  unitCost?: number;
}

export interface RecordMaterialUsagePayload {
  sparePartId: number;
  quantityUsed: number;
}

