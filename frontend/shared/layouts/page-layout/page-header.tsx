import type { ReactNode } from "react";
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
  breadcrumbs,
  actions,
}: PageHeaderProps) {
  return (
    <div className="sticky top-[calc(var(--header-height)+1.25rem)] z-20 -mx-3 -mt-5 flex flex-col gap-2.5 border-b border-border/80 bg-background px-3 py-3 sm:-mx-6 sm:-mt-6 sm:flex-row sm:items-start sm:justify-between sm:px-6 sm:py-3.5 lg:-mx-8 lg:px-8">
      <div className="min-w-0 flex-1 space-y-1">
        {breadcrumbs && breadcrumbs.length > 0 ? (
          <AppBreadcrumbs items={breadcrumbs} />
        ) : null}
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-xl font-semibold tracking-[-0.02em] text-foreground sm:text-2xl">
            {title}
          </h1>
        </div>
        {description ? (
          <p className="max-w-3xl text-[13px] leading-relaxed text-muted-foreground">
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

