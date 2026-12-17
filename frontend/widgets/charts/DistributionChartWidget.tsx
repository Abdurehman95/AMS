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
  showPercentages?: boolean;
  activeKey?: string | null;
  onSelectItem?: (item: ChartDatum) => void;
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
  showPercentages = variant === "donut",
  activeKey = null,
  onSelectItem,
}: DistributionChartWidgetProps) {
  const totalCount = data.reduce((sum, item) => sum + item.count, 0);
  const chartData = data.map((d) => ({
    key: d.key,
    name: d.label,
    count: d.count,
    pct: totalCount > 0 ? Math.round((d.count / totalCount) * 1000) / 10 : 0,
  }));

  const formatTooltip = (value: unknown, _name: unknown, entry: { payload?: { pct?: number } }) => {
    const num = Number(value ?? 0);
    if (showPercentages && entry?.payload && typeof entry.payload.pct === "number") {
      return [`${num} (${entry.payload.pct}%)`, "Count"];
    }
    return [String(num), "Count"];
  };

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
                  isAnimationActive={false}
                  onClick={(_, index) => {
                    const matched = data[index];
                    if (matched && onSelectItem) {
                      onSelectItem(matched);
                    }
                  }}
                >
                  {chartData.map((entry, idx) => (
                    <Cell
                      key={entry.key}
                      fill={CHART_COLORS[idx % CHART_COLORS.length]}
                      opacity={activeKey && activeKey !== entry.key ? 0.45 : 1}
                      className={onSelectItem ? "cursor-pointer" : undefined}
                    />
                  ))}
                </Pie>
                <Tooltip
                  formatter={formatTooltip}
                  contentStyle={{
                    backgroundColor: "var(--surface)",
                    borderColor: "var(--border)",
                    color: "var(--foreground)",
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
                  formatter={formatTooltip}
                  contentStyle={{
                    backgroundColor: "var(--surface)",
                    borderColor: "var(--border)",
                    color: "var(--foreground)",
                    borderRadius: "var(--radius)",
                    fontSize: "12px",
                  }}
                />
                <Bar
                  dataKey="count"
                  radius={[6, 6, 0, 0]}
                  isAnimationActive={false}
                  onClick={(_, index) => {
                    const matched = data[index];
                    if (matched && onSelectItem) {
                      onSelectItem(matched);
                    }
                  }}
                >
                  {chartData.map((entry, idx) => (
                    <Cell
                      key={entry.key}
                      fill={CHART_COLORS[idx % CHART_COLORS.length]}
                      opacity={activeKey && activeKey !== entry.key ? 0.45 : 1}
                      className={onSelectItem ? "cursor-pointer" : undefined}
                    />
                  ))}
                </Bar>
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>

        {/* Accessible tabular breakdown */}
        <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          {data.map((item) => {
            const pct =
              totalCount > 0 ? Math.round((item.count / totalCount) * 1000) / 10 : 0;
            const selected = activeKey === item.key;

            return (
              <li key={item.key}>
                {onSelectItem ? (
                  <button
                    type="button"
                    onClick={() => onSelectItem(item)}
                    aria-pressed={selected}
                    className={`flex w-full items-center justify-between rounded-md border px-2.5 py-1.5 text-left text-xs transition-colors hover:border-primary/50 hover:bg-muted/60 ${
                      selected ? "border-primary bg-primary/8" : ""
                    }`}
                  >
                    <StatusBadge label={item.label} tone={item.tone} />
                    <span className="font-mono font-semibold text-foreground">
                      {item.count}
                      {showPercentages ? ` (${pct}%)` : ""}
                    </span>
                  </button>
                ) : (
                  <div className="flex items-center justify-between rounded-md border px-2.5 py-1.5 text-xs">
                    <StatusBadge label={item.label} tone={item.tone} />
                    <span className="font-mono font-semibold text-foreground">
                      {item.count}
                      {showPercentages ? ` (${pct}%)` : ""}
                    </span>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </ChartCardContainer>
  );
}
