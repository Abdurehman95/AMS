import type { ReactNode } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { MaintenanceRequest } from "@/entities/maintenance/model/maintenance.types";
import { formatTimestamp } from "@/features/dashboards/shared/format-error";
import {
  DataTable,
  type DataTableColumn,
} from "@/shared/components/data-display/data-table";
import { StatusBadge } from "@/shared/components/data-display/status-badge";
import { getMaintenanceStatusTone } from "@/shared/utils/dashboard-metrics";

interface WorkOrdersTableWidgetProps {
  title?: string;
  description?: string;
  requests?: readonly MaintenanceRequest[];
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  toolbar?: ReactNode;
  footer?: ReactNode;
  emptyTitle?: string;
  emptyDescription?: string;
}

const COLUMNS: readonly DataTableColumn<MaintenanceRequest>[] = [
  {
    key: "reference",
    header: "Reference",
    cell: (row) => (
      <span className="text-xs font-medium tabular-nums">
        {row.requestReference}
      </span>
    ),
  },
  {
    key: "asset",
    header: "Asset",
    cell: (row) => (
      <div className="min-w-0 sm:min-w-36">
        <div className="font-mono text-xs font-medium">
          {row.assetTagSnapshot}
        </div>
        <div className="max-w-full truncate text-xs text-muted-foreground sm:max-w-xs">
          {row.problemDescription}
        </div>
      </div>
    ),
  },
  {
    key: "priority",
    header: "Priority",
    cell: (row) => (
      <StatusBadge
        label={row.priority}
        tone={
          row.priority === "CRITICAL" || row.priority === "HIGH"
            ? "danger"
            : row.priority === "MEDIUM"
              ? "warning"
              : "neutral"
        }
      />
    ),
  },
  {
    key: "status",
    header: "Status",
    cell: (row) => (
      <StatusBadge
        label={row.status.replaceAll("_", " ")}
        tone={getMaintenanceStatusTone(row.status)}
      />
    ),
  },
  {
    key: "requestDate",
    header: "Date",
    cell: (row) => (
      <span className="text-xs text-muted-foreground">
        {formatTimestamp(row.requestDate)}
      </span>
    ),
  },
];

export function WorkOrdersTableWidget({
  title = "Internal Workshop Requests",
  description = "Live internal maintenance requests and work order statuses.",
  requests = [],
  loading = false,
  error = null,
  onRetry,
  toolbar,
  footer,
  emptyTitle = "No workshop requests",
  emptyDescription = "No maintenance requests match the active filters.",
}: WorkOrdersTableWidgetProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {toolbar}
        <DataTable
          columns={COLUMNS}
          data={requests}
          rowKey={(row) => row.id}
          loading={loading}
          error={error}
          onRetry={onRetry}
          emptyTitle={emptyTitle}
          emptyDescription={emptyDescription}
          caption={title}
        />
        {footer}
      </CardContent>
    </Card>
  );
}

