import Link from "next/link";
import type { ReactNode } from "react";
import { ResponsiveCardGrid } from "@/shared/components/data-display/responsive-card-grid";
import { StatCard } from "@/shared/components/data-display/stat-card";

export interface DashboardStatItem {
  id: string;
  title: string;
  value: string | number;
  description?: string;
  icon?: ReactNode;
  accent?: "primary" | "orange";
  href?: string;
}

interface StatsOverviewGridProps {
  items: readonly DashboardStatItem[];
  loading?: boolean;
  columns?: 2 | 3 | 4;
}

export function StatsOverviewGrid({
  items,
  loading = false,
  columns = 4,
}: StatsOverviewGridProps) {
  return (
    <ResponsiveCardGrid columns={columns}>
      {items.map((item) => {
        const card = (
          <StatCard
            key={item.id}
            title={item.title}
            value={item.value}
            description={item.description}
            icon={item.icon}
            accent={item.accent}
            loading={loading}
          />
        );

        if (item.href) {
          return (
            <Link
              key={item.id}
              href={item.href}
              className="block rounded-xl transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {card}
            </Link>
          );
        }

        return card;
      })}
    </ResponsiveCardGrid>
  );
}
