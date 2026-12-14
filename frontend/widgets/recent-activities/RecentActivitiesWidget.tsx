import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/shared/components/feedback/empty-state";
import { LoadingState } from "@/shared/components/feedback/loading-state";

export interface ActivityFeedItem {
  id: string;
  title: string;
  actor: string;
  timestamp: string;
}

interface RecentActivitiesWidgetProps {
  items?: readonly ActivityFeedItem[];
  loading?: boolean;
}

export function RecentActivitiesWidget({
  items = [],
  loading = false,
}: RecentActivitiesWidgetProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Recent Audit Activities</CardTitle>
        <CardDescription>
          Activity stream widget prepared for audit log integration.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <LoadingState rows={3} label="Loading recent activities..." />
        ) : items.length === 0 ? (
          <EmptyState
            title="No activity events loaded"
            description="Audit log events from reporting-service will render here in P3+."
          />
        ) : (
          <ul className="divide-y">
            {items.map((item) => (
              <li key={item.id} className="flex flex-col gap-0.5 py-2.5 text-sm">
                <span className="font-medium">{item.title}</span>
                <span className="text-xs text-muted-foreground">
                  {item.actor} · {item.timestamp}
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

