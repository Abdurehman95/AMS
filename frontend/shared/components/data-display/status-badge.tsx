import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "cn";

export type StatusTone = "neutral" | "info" | "success" | "warning" | "danger";

interface StatusBadgeProps {
  label: string;
  tone?: StatusTone;
  className?: string;
}

const STATUS_STYLES: Record<StatusTone, string> = {
  neutral: "border-border bg-muted text-muted-foreground",
  info: "border-info/30 bg-info/10 text-info",
  success: "border-success/30 bg-success/10 text-success",
  warning: "border-warning/30 bg-warning/10 text-warning",
  danger: "border-destructive/30 bg-destructive/10 text-destructive",
};

function StatusIcon({ tone }: { tone: StatusTone }) {
  switch (tone) {
    case "success":
      return <CheckCircle2 className="size-3" aria-hidden="true" />;
    case "warning":
      return <Clock className="size-3" aria-hidden="true" />;
    case "danger":
      return <XCircle className="size-3" aria-hidden="true" />;
    case "info":
      return <Info className="size-3" aria-hidden="true" />;
    default:
      return <AlertTriangle className="size-3" aria-hidden="true" />;
  }
}

export function StatusBadge({
  label,
  tone = "neutral",
  className,
}: StatusBadgeProps) {
  return (
    <Badge
      variant="outline"
      className={cn("gap-1 font-medium", STATUS_STYLES[tone], className)}
    >
      <StatusIcon tone={tone} />
      <span>{label}</span>
    </Badge>
  );
}

