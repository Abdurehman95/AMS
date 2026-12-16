import type { ReactNode } from "react";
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

interface ChartCardContainerProps {
  title: string;
  description?: string;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  hasData?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  children?: ReactNode;
}

export function ChartCardContainer({
  title,
  description,
  loading = false,
  error = null,
  onRetry,
  hasData = false,
  emptyTitle = "No chart data available",
  emptyDescription = "No matching records were returned by the backend service.",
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
        ) : error ? (
          <ErrorState
            title={`Unable to load ${title}`}
            message={error}
            onRetry={onRetry}
          />
        ) : !hasData ? (
          <EmptyState title={emptyTitle} description={emptyDescription} />
        ) : (
          <div className="w-full">{children}</div>
        )}
      </CardContent>
    </Card>
  );
}
