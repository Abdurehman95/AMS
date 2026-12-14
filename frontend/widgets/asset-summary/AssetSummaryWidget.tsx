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

export interface AssetStatusSummaryItem {
  status: string;
  count: number;
  tone: StatusTone;
}

interface AssetSummaryWidgetProps {
  items?: readonly AssetStatusSummaryItem[];
  loading?: boolean;
}

export function AssetSummaryWidget({
  items = [],
  loading = false,
}: AssetSummaryWidgetProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Asset Registry Summary</CardTitle>
        <CardDescription>
          Fixed asset status breakdown widget container (connects in P3+).
        </CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <LoadingState rows={3} label="Loading asset summary..." />
        ) : items.length === 0 ? (
          <EmptyState
            title="No asset summary loaded"
            description="Backend asset inventory counts will populate after P2/P3 API integration."
          />
        ) : (
          <ul className="space-y-2.5">
            {items.map((item) => (
              <li
                key={item.status}
                className="flex items-center justify-between rounded-md border px-3 py-2 text-sm"
              >
                <StatusBadge label={item.status} tone={item.tone} />
                <span className="font-mono font-semibold">{item.count}</span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

