import type { ReactNode } from "react";
import { cn } from "cn";

interface ResponsiveCardGridProps {
  children: ReactNode;
  columns?: 2 | 3 | 4;
  className?: string;
}

const COLUMN_CLASSES: Record<2 | 3 | 4, string> = {
  2: "grid-cols-1 md:grid-cols-2",
  3: "grid-cols-1 md:grid-cols-2 xl:grid-cols-3",
  4: "grid-cols-1 sm:grid-cols-2 xl:grid-cols-4",
};

export function ResponsiveCardGrid({
  children,
  columns = 3,
  className,
}: ResponsiveCardGridProps) {
  return (
    <div className={cn("grid gap-4", COLUMN_CLASSES[columns], className)}>
      {children}
    </div>
  );
}

