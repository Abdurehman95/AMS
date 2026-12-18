import type { ReactNode } from "react";
import { cn } from "cn";

interface PageContainerProps {
  children: ReactNode;
  className?: string;
}

export function PageContainer({ children, className }: PageContainerProps) {
  return (
    <div
      className={cn(
        "mx-auto w-full min-w-0 max-w-(--page-max-width) space-y-6 px-3 py-5 sm:px-6 sm:py-6 lg:px-8",
        className,
      )}
    >
      {children}
    </div>
  );
}

