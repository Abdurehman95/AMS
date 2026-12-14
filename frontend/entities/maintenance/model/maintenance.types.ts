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

