export interface ManagementSummary {
  totalAssets: number;
  totalAssignments: number;
  totalTransfers: number;
  totalMaintenanceRequests: number;
  totalDisposals: number;
  totalAuditEvents: number;
  generatedAt: string;
}

export interface AuditLog {
  id: number;
  eventId: string;
  serviceName: string;
  entityType: string;
  entityId: string;
  businessReference?: string | null;
  action: string;
  performedBySubjectId: string;
  employeeId?: string | null;
  actorRole?: string | null;
  eventTimestamp: string;
  correlationId: string | null;
  result: string;
  reason?: string | null;
  previousValues?: Record<string, unknown>;
  newValues?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
  details: Record<string, unknown>;
}

export type AuditOutboxStatus = "PENDING" | "DELIVERED" | "FAILED";

export interface AuditOutboxSummary {
  serviceName: string;
  pending: number;
  delivered: number;
  failed: number;
}

export interface AuditOutboxEvent {
  id: number;
  eventId: string;
  serviceName: string;
  entityType: string;
  entityId: string | null;
  businessReference: string | null;
  action: string;
  correlationId: string | null;
  status: AuditOutboxStatus;
  attemptCount: number;
  nextAttemptAt: string;
  lastError: string | null;
  createdAt: string;
  deliveredAt: string | null;
}

export type ReportStatus = "GENERATED" | "FAILED";

export interface ReportRecord {
  id: number;
  reportReference: string;
  reportType: string;
  generatedBySubjectId: string;
  generatedAt: string;
  periodStart: string | null;
  periodEnd: string | null;
  status: ReportStatus;
  filterSummary: string | null;
  recordCount: number;
}

export interface AssetLifecycleReport {
  assetId: number;
  assetSummary: Record<string, unknown>;
  lifecycleEvents: Array<Record<string, unknown>>;
  maintenanceHistory: Array<Record<string, unknown>>;
}

