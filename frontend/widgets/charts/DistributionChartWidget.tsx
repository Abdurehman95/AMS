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
  variant?: "bar" | "analytics-bar" | "donut";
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
  const isAnalyticsBar = variant === "analytics-bar";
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
        <div
          className={
            isAnalyticsBar ? "h-72 w-full min-w-0" : "h-56 w-full min-w-0"
          }
        >
          <ResponsiveContainer
            width="100%"
            height={isAnalyticsBar ? 288 : 224}
            minWidth={0}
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
            ) : isAnalyticsBar ? (
              <BarChart
                data={chartData}
                margin={{ top: 12, right: 16, left: -4, bottom: 12 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical
                  horizontal
                  stroke="var(--border)"
                />
                <XAxis
                  dataKey="name"
                  interval={0}
                  angle={-40}
                  textAnchor="end"
                  height={76}
                  dy={6}
                  tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
                  tickFormatter={(value) =>
                    typeof value === "string" && value.length > 18
                      ? `${value.slice(0, 17)}…`
                      : String(value ?? "")
                  }
                  tickLine={{ stroke: "var(--muted-foreground)", strokeWidth: 1 }}
                  tickSize={5}
                  axisLine={{ stroke: "var(--muted-foreground)", strokeWidth: 1 }}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
                  tickSize={5}
                  tickLine={{ stroke: "var(--muted-foreground)", strokeWidth: 1 }}
                  axisLine={{ stroke: "var(--muted-foreground)", strokeWidth: 1 }}
                />
                <Tooltip
                  formatter={formatTooltip}
                  cursor={{ fill: "var(--muted)", opacity: 0.45 }}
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
                  maxBarSize={76}
                  radius={[0, 0, 0, 0]}
                  isAnimationActive={false}
                  onClick={(_, index) => {
                    const matched = data[index];
                    if (matched && onSelectItem) {
                      onSelectItem(matched);
                    }
                  }}
                >
                  {chartData.map((entry) => (
                    <Cell
                      key={entry.key}
                      fill="var(--primary)"
                      opacity={activeKey && activeKey !== entry.key ? 0.4 : 1}
                      className={onSelectItem ? "cursor-pointer" : undefined}
                    />
                  ))}
                </Bar>
              </BarChart>
            ) : (
              <BarChart
                data={chartData}
                margin={{ top: 8, right: 8, left: -20, bottom: 4 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="var(--border)"
                />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  tickFormatter={(value) =>
                    typeof value === "string" && value.length > 10
                      ? `${value.slice(0, 9)}…`
                      : String(value ?? "")
                  }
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
        {isAnalyticsBar ? (
          <table className="sr-only">
            <caption>{title}</caption>
            <tbody>
              {data.map((item) => {
                const pct =
                  totalCount > 0
                    ? Math.round((item.count / totalCount) * 1000) / 10
                    : 0;
                return (
                  <tr key={item.key}>
                    <th scope="row">{item.label}</th>
                    <td>
                      {item.count}
                      {showPercentages ? ` (${pct}%)` : ""}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          {data.map((item) => {
            const pct =
              totalCount > 0 ? Math.round((item.count / totalCount) * 1000) / 10 : 0;
            const selected = activeKey === item.key;

            return (
              <li key={item.key} className="min-w-0">
                {onSelectItem ? (
                  <button
                    type="button"
                    onClick={() => onSelectItem(item)}
                    aria-pressed={selected}
                    className={`flex w-full flex-wrap items-center justify-between gap-1.5 rounded-md border px-2.5 py-1.5 text-left text-xs transition-colors hover:border-primary/50 hover:bg-muted/60 ${
                      selected ? "border-primary bg-primary/8" : ""
                    }`}
                  >
                    <StatusBadge label={item.label} tone={item.tone} />
                    <span className="font-medium text-foreground tabular-nums">
                      {item.count}
                      {showPercentages ? ` (${pct}%)` : ""}
                    </span>
                  </button>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-md border px-2.5 py-1.5 text-xs">
                    <StatusBadge label={item.label} tone={item.tone} />
                    <span className="font-medium text-foreground tabular-nums">
                      {item.count}
                      {showPercentages ? ` (${pct}%)` : ""}
                    </span>
                  </div>
                )}
              </li>
            );
          })}
          </ul>
        )}
      </div>
    </ChartCardContainer>
  );
}
