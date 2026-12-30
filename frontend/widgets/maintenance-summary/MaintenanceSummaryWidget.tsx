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

export interface MaintenanceSummaryItem {
  label: string;
  count: number;
  tone: StatusTone;
}

interface MaintenanceSummaryWidgetProps {
  title?: string;
  description?: string;
  items?: readonly MaintenanceSummaryItem[];
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
}

export function MaintenanceSummaryWidget({
  title = "Internal Workshop Summary",
  description = "Internal workshop request and repair stage summary.",
  items = [],
  loading = false,
  error = null,
  onRetry,
  emptyTitle = "No workshop records loaded",
  emptyDescription = "No internal workshop requests returned from maintenance-service.",
}: MaintenanceSummaryWidgetProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <LoadingState rows={3} label="Loading workshop summary..." />
        ) : error ? (
          <ErrorState
            title="Unable to load workshop summary"
            message={error}
            onRetry={onRetry}
          />
        ) : items.length === 0 ? (
          <EmptyState title={emptyTitle} description={emptyDescription} />
        ) : (
          <ul className="space-y-2.5">
            {items.map((item) => (
              <li
                key={item.label}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm"
              >
                <StatusBadge label={item.label} tone={item.tone} />
                <span className="font-medium tabular-nums">{item.count}</span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
