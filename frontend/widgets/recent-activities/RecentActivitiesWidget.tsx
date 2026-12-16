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
import { StatusBadge } from "@/shared/components/data-display/status-badge";

export interface ActivityFeedItem {
  id: string;
  title: string;
  actor: string;
  timestamp: string;
  serviceName?: string;
  result?: string;
}

interface RecentActivitiesWidgetProps {
  title?: string;
  description?: string;
  items?: readonly ActivityFeedItem[];
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
}

export function RecentActivitiesWidget({
  title = "Recent Audit Activities",
  description = "Recent lifecycle and governance events recorded by reporting-service.",
  items = [],
  loading = false,
  error = null,
  onRetry,
  emptyTitle = "No activity events",
  emptyDescription = "No audit events have been recorded yet.",
}: RecentActivitiesWidgetProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <LoadingState rows={3} label="Loading recent activities..." />
        ) : error ? (
          <ErrorState
            title="Unable to load recent activities"
            message={error}
            onRetry={onRetry}
          />
        ) : items.length === 0 ? (
          <EmptyState title={emptyTitle} description={emptyDescription} />
        ) : (
          <ul className="divide-y">
            {items.map((item) => (
              <li
                key={item.id}
                className="flex items-start justify-between gap-3 py-2.5 text-sm"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="truncate font-medium">{item.title}</div>
                  <div className="text-xs text-muted-foreground">
                    {item.actor}
                    {item.serviceName ? ` · ${item.serviceName}` : ""} ·{" "}
                    {item.timestamp}
                  </div>
                </div>
                {item.result ? (
                  <StatusBadge
                    label={item.result}
                    tone={item.result === "SUCCESS" ? "success" : "warning"}
                  />
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
