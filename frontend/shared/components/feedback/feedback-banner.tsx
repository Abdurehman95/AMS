import { CheckCircle2, Info, AlertTriangle, XCircle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { cn } from "cn";

export type BannerTone = "success" | "warning" | "destructive" | "info";

interface FeedbackBannerProps {
  tone: BannerTone;
  title: string;
  description?: string;
  className?: string;
}

const TONE_CLASSES: Record<BannerTone, string> = {
  success: "border-success/40 bg-success/10 text-foreground",
  warning: "border-warning/40 bg-warning/10 text-foreground",
  destructive: "border-destructive/40 bg-destructive/10 text-foreground",
  info: "border-info/40 bg-info/10 text-foreground",
};

function ToneIcon({ tone }: { tone: BannerTone }) {
  switch (tone) {
    case "success":
      return <CheckCircle2 className="size-4 text-success" aria-hidden="true" />;
    case "warning":
      return <AlertTriangle className="size-4 text-warning" aria-hidden="true" />;
    case "destructive":
      return <XCircle className="size-4 text-destructive" aria-hidden="true" />;
    default:
      return <Info className="size-4 text-info" aria-hidden="true" />;
  }
}

export function FeedbackBanner({
  tone,
  title,
  description,
  className,
}: FeedbackBannerProps) {
  return (
    <Alert className={cn(TONE_CLASSES[tone], className)}>
      <ToneIcon tone={tone} />
      <AlertTitle>{title}</AlertTitle>
      {description ? <AlertDescription>{description}</AlertDescription> : null}
    </Alert>
  );
}

