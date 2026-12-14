import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "cn";

interface LoadingStateProps {
  rows?: number;
  className?: string;
  label?: string;
}

export function LoadingState({
  rows = 4,
  className,
  label = "Loading content...",
}: LoadingStateProps) {
  return (
    <div
      role="status"
      aria-label={label}
      className={cn("space-y-3 rounded-lg border bg-card p-4", className)}
    >
      <Skeleton className="h-5 w-1/3" />
      <div className="space-y-2">
        {Array.from({ length: rows }).map((_, index) => (
          <Skeleton key={index} className="h-9 w-full" />
        ))}
      </div>
      <span className="sr-only">{label}</span>
    </div>
  );
}

