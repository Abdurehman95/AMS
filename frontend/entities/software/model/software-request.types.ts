import type {
  AllocationTargetType,
  InstallationComplianceStatus,
} from "@/entities/software/model/software.types";

export type SoftwareRequestStatus =
  | "SUBMITTED"
  | "UNDER_REVIEW"
  | "REJECTED"
  | "PENDING_LICENSE_AVAILABILITY"
  | "APPROVED_FOR_INSTALLATION"
  | "INSTALLATION_IN_PROGRESS"
  | "INSTALLED_PENDING_LICENSE"
  | "LICENSE_ALLOCATED"
  | "ACTIVATION_PENDING"
  | "PENDING_COMPLIANCE_CHECK"
  | "AWAITING_EMPLOYEE_CONFIRMATION"
  | "COMPLETED"
  | "CANCELLED";

export type InstallationTaskStatus =
  | "PENDING_INSTALLATION"
  | "ASSIGNED"
  | "IN_PROGRESS"
  | "INSTALLED"
  | "INSTALLATION_FAILED"
  | "CANCELLED";

export type PreliminaryLicenseStatus =
  | "NOT_REQUIRED"
  | "AVAILABLE"
  | "UNAVAILABLE"
  | "REVIEW_REQUIRED";

export type LicenseActivationStatus =
  | "ACTIVATION_PENDING"
  | "ACTIVATED"
  | "ACTIVATION_FAILED"
  | "NOT_REQUIRED";

export interface SoftwareRequest {
  id: number;
  requestNumber: string;
  softwareProductId: number;
  productCode: string;
  productName: string;
  publisher: string;
  licenseRequired: boolean;
  assetId: number;
  assetTag: string;
  assetName: string;
  employeeId: number | null;
  employeeCode: string | null;
  employeeName: string | null;
  requesterSubjectId: string;
  departmentId: number;
  departmentCode: string;
  departmentName: string;
  justification: string;
  notes: string | null;
  status: SoftwareRequestStatus;
  preliminaryLicenseStatus: PreliminaryLicenseStatus | null;
  preliminaryLicenseNote: string | null;
  reviewedBySubjectId: string | null;
  reviewedAt: string | null;
  rejectionReason: string | null;
  installationTaskStatus: InstallationTaskStatus | null;
  assignedTechnicianSubjectId: string | null;
  assignedBySubjectId: string | null;
  assignedAt: string | null;
  installationStartedAt: string | null;
  installedAt: string | null;
  installedVersion: string | null;
  installationNotes: string | null;
  installationFailureReason: string | null;
  softwareInstallationId: number | null;
  licenseReservationId?: number | null;
  reservationCode?: string | null;
  reservationStatus?: string | null;
  reservationExpiresAt?: string | null;
  reservedLicenseCode?: string | null;
  reservationProtectedDuringInstall?: boolean;
  licenseAllocationId: number | null;
  allocatedLicenseCode: string | null;
  activationRequired: boolean;
  activationStatus: LicenseActivationStatus | null;
  activationNotes: string | null;
  activatedBySubjectId: string | null;
  activatedAt: string | null;
  complianceStatus: InstallationComplianceStatus | null;
  confirmedBySubjectId: string | null;
  confirmedAt: string | null;
  confirmationComments: string | null;
  problemReportedAt: string | null;
  problemReportReason: string | null;
  cancelledBySubjectId: string | null;
  cancelledAt: string | null;
  cancellationReason: string | null;
  submittedAt: string;
  version: number;
}

export interface SoftwareRequestHistory {
  id: number;
  actorSubjectId: string;
  action: string;
  previousStatus: string | null;
  newStatus: string | null;
  remarks: string | null;
  occurredAt: string;
}

export interface PreliminaryLicenseCheck {
  softwareRequestId: number;
  licenseRequired: boolean;
  status: PreliminaryLicenseStatus;
  availableEntitlementCount: number;
  totalAvailableSeats: number;
  note: string;
}

export interface CreateSoftwareRequestPayload {
  softwareProductId: number;
  assetId: number;
  justification: string;
  notes?: string;
}

export interface ReviewSoftwareRequestPayload {
  approved: boolean;
  remarks?: string;
  softwareLicenseId?: number;
  allocationTargetType?: AllocationTargetType;
}

export interface ReserveRequestLicensePayload {
  softwareLicenseId?: number;
  allocationTargetType?: AllocationTargetType;
  notes?: string;
}

export interface AssignSoftwareTaskPayload {
  technicianSubjectId: string;
  reason?: string;
}

export interface RecordSoftwareTaskResultPayload {
  succeeded: boolean;
  installedVersion?: string;
  installationDate?: string;
  notes?: string;
  failureReason?: string;
}

export interface AllocateRequestLicensePayload {
  softwareLicenseId: number;
  allocationTargetType: AllocationTargetType;
  activationRequired: boolean;
  notes?: string;
}

export interface RecordActivationPayload {
  activationStatus: LicenseActivationStatus;
  notes?: string;
}

