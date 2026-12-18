import type { ReactNode } from "react";

interface DashboardSectionHeadingProps {
  id?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}

export function DashboardSectionHeading({
  id,
  title,
  description,
  actions,
}: DashboardSectionHeadingProps) {
  return (
    <div
      id={id}
      className="flex scroll-mt-20 flex-col gap-2 border-b border-border pb-3 sm:flex-row sm:items-end sm:justify-between"
    >
      <div className="min-w-0 flex-1 space-y-0.5 border-l-3 border-l-primary pl-3">
        <h2 className="text-lg font-semibold tracking-tight text-foreground">
          {title}
        </h2>
        {description ? (
          <p className="text-sm text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      ) : null}
    </div>
  );
}

