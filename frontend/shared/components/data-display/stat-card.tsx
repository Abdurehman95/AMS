import type { ReactNode } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "cn";

interface StatCardProps {
  title: string;
  value: string | number;
  description?: string;
  icon?: ReactNode;
  accent?: "primary" | "orange";
  loading?: boolean;
  className?: string;
}

export function StatCard({
  title,
  value,
  description,
  icon,
  accent = "primary",
  loading = false,
  className,
}: StatCardProps) {
  return (
    <Card
      className={cn(
        "gap-2.5 border-border/90 bg-card shadow-xs transition-shadow hover:shadow-sm",
        className,
      )}
    >
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-1">
        <CardTitle className="min-w-0 wrap-break-word text-sm font-medium text-foreground/85">
          {title}
        </CardTitle>
        {icon ? (
          <div
            className={cn(
              "flex size-8 shrink-0 items-center justify-center rounded-lg",
              accent === "orange"
                ? "bg-brand-orange/15 text-brand-orange-text"
                : "bg-primary/10 text-primary",
            )}
          >
            {icon}
          </div>
        ) : null}
      </CardHeader>
      <CardContent className="space-y-1">
        {loading ? (
          <Skeleton className="h-7 w-20" />
        ) : (
          <div
            className={cn(
              "min-w-0 wrap-break-word text-2xl font-bold tracking-tight",
              accent === "orange" ? "text-brand-orange-text" : "text-primary",
            )}
          >
            {value}
          </div>
        )}
        {description ? (
          <CardDescription className="text-xs text-muted-foreground">
            {description}
          </CardDescription>
        ) : null}
      </CardContent>
    </Card>
  );
}

