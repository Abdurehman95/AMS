import type { ReactNode } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/shared/components/feedback/empty-state";
import { LoadingState } from "@/shared/components/feedback/loading-state";

interface ChartCardContainerProps {
  title: string;
  description?: string;
  loading?: boolean;
  hasData?: boolean;
  children?: ReactNode;
}

export function ChartCardContainer({
  title,
  description,
  loading = false,
  hasData = false,
  children,
}: ChartCardContainerProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description ? <CardDescription>{description}</CardDescription> : null}
      </CardHeader>
      <CardContent>
        {loading ? (
          <LoadingState rows={4} label={`Loading ${title}...`} />
        ) : !hasData ? (
          <EmptyState
            title="Chart data unavailable"
            description="Theme-ready chart container prepared for Recharts analytics in P3+."
          />
        ) : (
          <div className="h-64 w-full">{children}</div>
        )}
      </CardContent>
    </Card>
  );
}

