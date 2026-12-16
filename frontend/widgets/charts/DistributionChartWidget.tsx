"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { StatusBadge } from "@/shared/components/data-display/status-badge";
import type { ChartDatum } from "@/shared/utils/dashboard-metrics";
import { ChartCardContainer } from "@/widgets/charts/ChartCardContainer";

const CHART_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
] as const;

interface DistributionChartWidgetProps {
  title: string;
  description?: string;
  data: readonly ChartDatum[];
  variant?: "bar" | "donut";
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
}

export function DistributionChartWidget({
  title,
  description,
  data,
  variant = "bar",
  loading = false,
  error = null,
  onRetry,
  emptyTitle,
  emptyDescription,
}: DistributionChartWidgetProps) {
  const chartData = data.map((d) => ({
    name: d.label,
    count: d.count,
  }));

  return (
    <ChartCardContainer
      title={title}
      description={description}
      loading={loading}
      error={error}
      onRetry={onRetry}
      hasData={data.length > 0}
      emptyTitle={emptyTitle}
      emptyDescription={emptyDescription}
    >
      <div className="space-y-4">
        <div className="h-56 w-full min-w-0">
          <ResponsiveContainer
            width="100%"
            height={224}
            minWidth={180}
            initialDimension={{ width: 420, height: 224 }}
          >
            {variant === "donut" ? (
              <PieChart>
                <Pie
                  data={chartData}
                  dataKey="count"
                  nameKey="name"
                  innerRadius={52}
                  outerRadius={82}
                  paddingAngle={2}
                >
                  {chartData.map((entry, idx) => (
                    <Cell
                      key={entry.name}
                      fill={CHART_COLORS[idx % CHART_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--surface)",
                    borderColor: "var(--border)",
                    borderRadius: "var(--radius)",
                    fontSize: "12px",
                  }}
                />
              </PieChart>
            ) : (
              <BarChart
                data={chartData}
                margin={{ top: 8, right: 8, left: -16, bottom: 4 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="var(--border)"
                />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--surface)",
                    borderColor: "var(--border)",
                    borderRadius: "var(--radius)",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  {chartData.map((entry, idx) => (
                    <Cell
                      key={entry.name}
                      fill={CHART_COLORS[idx % CHART_COLORS.length]}
                    />
                  ))}
                </Bar>
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>

        {/* Accessible tabular breakdown */}
        <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          {data.map((item) => (
            <li
              key={item.key}
              className="flex items-center justify-between rounded-md border px-2.5 py-1.5 text-xs"
            >
              <StatusBadge label={item.label} tone={item.tone} />
              <span className="font-mono font-semibold">{item.count}</span>
            </li>
          ))}
        </ul>
      </div>
    </ChartCardContainer>
  );
}
