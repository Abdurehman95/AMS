import type { ReactNode } from "react";
import { cn } from "cn";

interface FilterToolbarProps {
  children: ReactNode;
  actions?: ReactNode;
  className?: string;
}

export function FilterToolbar({
  children,
  actions,
  className,
}: FilterToolbarProps) {
  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-lg border bg-card p-3 sm:flex-row sm:items-center sm:justify-between",
        className,
      )}
    >
      <div className="flex flex-1 flex-wrap items-center gap-2">{children}</div>
      {actions ? (
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      ) : null}
    </div>
  );
}

