"use client";

import type { ChartDatum } from "@/shared/utils/dashboard-metrics";
import { DistributionChartWidget } from "@/widgets/charts/DistributionChartWidget";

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
  return (
    <DistributionChartWidget
      title={title}
      description={description}
      data={items}
      variant="analytics-bar"
      loading={loading}
      error={error}
      onRetry={onRetry}
      emptyTitle="No department asset records"
      emptyDescription="No department-assigned assets were returned."
    />
  );
}
