import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import {
  AppBreadcrumbs,
  type BreadcrumbEntry,
} from "@/shared/components/navigation/app-breadcrumbs";

interface PageHeaderProps {
  title: string;
  description?: string;
  badge?: string;
  breadcrumbs?: readonly BreadcrumbEntry[];
  actions?: ReactNode;
}

export function PageHeader({
  title,
  description,
  badge,
  breadcrumbs,
  actions,
}: PageHeaderProps) {
  return (
    <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0 flex-1 space-y-1.5">
        {breadcrumbs && breadcrumbs.length > 0 ? (
          <AppBreadcrumbs items={breadcrumbs} />
        ) : null}
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {title}
          </h1>
          {badge ? (
            <Badge
              variant="outline"
              className="border-primary/25 bg-primary/10 font-mono text-xs font-semibold text-primary"
            >
              {badge}
            </Badge>
          ) : null}
        </div>
        {description ? (
          <p className="max-w-3xl text-sm text-muted-foreground">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      ) : null}
    </div>
  );
}

