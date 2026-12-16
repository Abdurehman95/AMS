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
import type { ChartDatum } from "@/shared/utils/dashboard-metrics";

interface DepartmentAssetSummaryWidgetProps {
  title?: string;
  description?: string;
  items?: readonly ChartDatum[];
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
}

export function DepartmentAssetSummaryWidget({
  title = "Assets by Department",
  description = "Distribution of registered assets across organizational departments.",
  items = [],
  loading = false,
  error = null,
  onRetry,
}: DepartmentAssetSummaryWidgetProps) {
  const maxCount = Math.max(1, ...items.map((item) => item.count));

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <LoadingState rows={4} label="Loading department summary..." />
        ) : error ? (
          <ErrorState
            title="Unable to load department distribution"
            message={error}
            onRetry={onRetry}
          />
        ) : items.length === 0 ? (
          <EmptyState
            title="No department asset records"
            description="No department-assigned assets were returned."
          />
        ) : (
          <ul className="space-y-3">
            {items.map((item) => {
              const pct = Math.round((item.count / maxCount) * 100);
              return (
                <li key={item.key} className="space-y-1 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium">{item.label}</span>
                    <span className="font-mono text-xs font-semibold">
                      {item.count}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

