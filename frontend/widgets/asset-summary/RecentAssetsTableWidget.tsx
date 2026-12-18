import type { ReactNode } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { Asset } from "@/entities/asset";
import {
  DataTable,
  type DataTableColumn,
} from "@/shared/components/data-display/data-table";
import { StatusBadge } from "@/shared/components/data-display/status-badge";
import {
  getAssetConditionTone,
  getAssetStatusTone,
} from "@/shared/utils/dashboard-metrics";

interface RecentAssetsTableWidgetProps {
  title?: string;
  description?: string;
  assets?: readonly Asset[];
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  toolbar?: ReactNode;
  emptyTitle?: string;
  emptyDescription?: string;
  renderRowActions?: (asset: Asset) => ReactNode;
}

const COLUMNS: readonly DataTableColumn<Asset>[] = [
  {
    key: "assetTag",
    header: "Asset Tag",
    cell: (row) => (
      <span className="font-mono text-xs font-semibold">{row.assetTag}</span>
    ),
  },
  {
    key: "name",
    header: "Asset Name",
    cell: (row) => (
      <div className="min-w-36">
        <div className="font-medium">{row.name}</div>
        <div className="text-xs text-muted-foreground">{row.categoryName}</div>
      </div>
    ),
  },
  {
    key: "status",
    header: "Status",
    cell: (row) => (
      <StatusBadge
        label={row.status.replaceAll("_", " ")}
        tone={getAssetStatusTone(row.status)}
      />
    ),
  },
  {
    key: "condition",
    header: "Condition",
    cell: (row) => (
      <StatusBadge
        label={row.currentCondition}
        tone={getAssetConditionTone(row.currentCondition)}
      />
    ),
  },
  {
    key: "department",
    header: "Department",
    cell: (row) => (
      <span className="text-xs text-muted-foreground">
        {row.currentDepartmentCode ?? "Unassigned"}
      </span>
    ),
  },
];

export function RecentAssetsTableWidget({
  title = "Registered Asset Records",
  description = "Latest assets returned from /api/v1/assets.",
  assets = [],
  loading = false,
  error = null,
  onRetry,
  toolbar,
  emptyTitle = "No assets found",
  emptyDescription = "No asset records match the current filters.",
  renderRowActions,
}: RecentAssetsTableWidgetProps) {
  const effectiveColumns: readonly DataTableColumn<Asset>[] = renderRowActions
    ? [
        ...COLUMNS,
        {
          key: "actions",
          header: "Actions",
          cell: renderRowActions,
        },
      ]
    : COLUMNS;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {toolbar}
        <DataTable
          columns={effectiveColumns}
          data={assets}
          rowKey={(row) => row.id}
          loading={loading}
          error={error}
          onRetry={onRetry}
          emptyTitle={emptyTitle}
          emptyDescription={emptyDescription}
          caption={title}
        />
      </CardContent>
    </Card>
  );
}

