import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/shared/components/feedback/empty-state";
import { ErrorState } from "@/shared/components/feedback/error-state";
import { LoadingState } from "@/shared/components/feedback/loading-state";
import {
  StatusBadge,
  type StatusTone,
} from "@/shared/components/data-display/status-badge";

export interface AssetStatusSummaryItem {
  status: string;
  count: number;
  tone: StatusTone;
}

interface AssetSummaryWidgetProps {
  title?: string;
  description?: string;
  items?: readonly AssetStatusSummaryItem[];
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
}

export function AssetSummaryWidget({
  title = "Asset Registry Summary",
  description = "Live fixed asset breakdown by lifecycle status.",
  items = [],
  loading = false,
  error = null,
  onRetry,
  emptyTitle = "No asset summary loaded",
  emptyDescription = "No matching asset records were returned by asset-service.",
}: AssetSummaryWidgetProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <LoadingState rows={3} label="Loading asset summary..." />
        ) : error ? (
          <ErrorState
            title="Unable to load asset summary"
            message={error}
            onRetry={onRetry}
          />
        ) : items.length === 0 ? (
          <EmptyState title={emptyTitle} description={emptyDescription} />
        ) : (
          <ul className="space-y-2.5">
            {items.map((item) => (
              <li
                key={item.status}
                className="flex items-center justify-between rounded-md border px-3 py-2 text-sm"
              >
                <StatusBadge label={item.status} tone={item.tone} />
                <span className="font-medium tabular-nums">{item.count}</span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
