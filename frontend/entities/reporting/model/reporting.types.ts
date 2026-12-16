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
  action: string;
  performedBySubjectId: string;
  eventTimestamp: string;
  correlationId: string | null;
  result: string;
  details: Record<string, unknown>;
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

