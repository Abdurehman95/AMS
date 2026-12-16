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

export interface PendingApprovalItem {
  id: string;
  domain: "TRANSFER" | "MAINTENANCE" | "DISPOSAL";
  reference: string;
  requestedBy?: string;
  requestedAt: string;
  status?: string;
  actionNote?: string;
}

interface PendingApprovalsWidgetProps {
  title?: string;
  description?: string;
  items?: readonly PendingApprovalItem[];
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
}

export function PendingApprovalsWidget({
  title = "Pending Approvals",
  description = "Authorized review queue for transfers, major workshop repairs, and disposals.",
  items = [],
  loading = false,
  error = null,
  onRetry,
  emptyTitle = "No pending approvals",
  emptyDescription = "There are currently no requests awaiting manager authorization.",
}: PendingApprovalsWidgetProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <LoadingState rows={3} label="Loading pending approvals..." />
        ) : error ? (
          <ErrorState
            title="Unable to load pending approvals"
            message={error}
            onRetry={onRetry}
          />
        ) : items.length === 0 ? (
          <EmptyState title={emptyTitle} description={emptyDescription} />
        ) : (
          <ul className="space-y-2.5">
            {items.map((item) => (
              <li
                key={item.id}
                className="flex flex-col gap-2 rounded-md border px-3.5 py-2.5 text-sm sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="truncate font-medium">{item.reference}</div>
                  <div className="text-xs text-muted-foreground">
                    {item.requestedBy ? `By ${item.requestedBy} · ` : ""}
                    {item.requestedAt}
                    {item.actionNote ? ` · ${item.actionNote}` : ""}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <StatusBadge label={item.domain} tone="warning" />
                  {item.status ? (
                    <StatusBadge
                      label={item.status.replaceAll("_", " ")}
                      tone="neutral"
                    />
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
