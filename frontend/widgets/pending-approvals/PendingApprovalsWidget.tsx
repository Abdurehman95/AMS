import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/shared/components/feedback/empty-state";
import { LoadingState } from "@/shared/components/feedback/loading-state";
import { StatusBadge } from "@/shared/components/data-display/status-badge";

export interface PendingApprovalItem {
  id: string;
  domain: "TRANSFER" | "MAINTENANCE" | "DISPOSAL";
  reference: string;
  requestedAt: string;
}

interface PendingApprovalsWidgetProps {
  items?: readonly PendingApprovalItem[];
  loading?: boolean;
}

export function PendingApprovalsWidget({
  items = [],
  loading = false,
}: PendingApprovalsWidgetProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Pending Approvals</CardTitle>
        <CardDescription>
          Manager approval queue container for transfers, workshop repairs, and disposals.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <LoadingState rows={3} label="Loading pending approvals..." />
        ) : items.length === 0 ? (
          <EmptyState
            title="No pending approvals loaded"
            description="Pending manager decisions will appear once authenticated API queries are enabled."
          />
        ) : (
          <ul className="space-y-2">
            {items.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm"
              >
                <div className="min-w-0">
                  <div className="truncate font-medium">{item.reference}</div>
                  <div className="text-xs text-muted-foreground">
                    {item.requestedAt}
                  </div>
                </div>
                <StatusBadge label={item.domain} tone="warning" />
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

