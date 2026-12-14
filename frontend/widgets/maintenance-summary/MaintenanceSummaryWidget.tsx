import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/shared/components/feedback/empty-state";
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
  items?: readonly MaintenanceSummaryItem[];
  loading?: boolean;
}

export function MaintenanceSummaryWidget({
  items = [],
  loading = false,
}: MaintenanceSummaryWidgetProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Internal Workshop Summary</CardTitle>
        <CardDescription>
          Workshop request and repair stage summary widget container.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <LoadingState rows={3} label="Loading workshop summary..." />
        ) : items.length === 0 ? (
          <EmptyState
            title="No workshop records loaded"
            description="Internal workshop request metrics will populate once connected."
          />
        ) : (
          <ul className="space-y-2.5">
            {items.map((item) => (
              <li
                key={item.label}
                className="flex items-center justify-between rounded-md border px-3 py-2 text-sm"
              >
                <StatusBadge label={item.label} tone={item.tone} />
                <span className="font-mono font-semibold">{item.count}</span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

