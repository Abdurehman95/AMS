import type { ReactNode } from "react";
import { ResponsiveCardGrid } from "@/shared/components/data-display/responsive-card-grid";
import { StatCard } from "@/shared/components/data-display/stat-card";

export interface DashboardStatItem {
  id: string;
  title: string;
  value: string | number;
  description?: string;
  icon?: ReactNode;
}

interface StatsOverviewGridProps {
  items: readonly DashboardStatItem[];
  loading?: boolean;
}

export function StatsOverviewGrid({
  items,
  loading = false,
}: StatsOverviewGridProps) {
  return (
    <ResponsiveCardGrid columns={4}>
      {items.map((item) => (
        <StatCard
          key={item.id}
          title={item.title}
          value={item.value}
          description={item.description}
          icon={item.icon}
          loading={loading}
        />
      ))}
    </ResponsiveCardGrid>
  );
}

