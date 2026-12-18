import { CheckCircle2, Circle, Clock, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "cn";

export interface WorkflowStepItem {
  key: string;
  label: string;
  actor: string;
  state: "completed" | "current" | "upcoming" | "rejected";
  timestamp?: string | null;
  detail?: string | null;
}

interface WorkflowStepperProps {
  title: string;
  reference: string;
  currentStatusLabel: string;
  nextStepSummary: string;
  steps: readonly WorkflowStepItem[];
  className?: string;
}

function StepIcon({ state }: { state: WorkflowStepItem["state"] }) {
  switch (state) {
    case "completed":
      return <CheckCircle2 className="size-4 shrink-0 text-success" aria-hidden="true" />;
    case "current":
      return <Clock className="size-4 shrink-0 text-primary" aria-hidden="true" />;
    case "rejected":
      return <XCircle className="size-4 shrink-0 text-destructive" aria-hidden="true" />;
    default:
      return <Circle className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />;
  }
}

export function WorkflowStepper({
  title,
  reference,
  currentStatusLabel,
  nextStepSummary,
  steps,
  className,
}: WorkflowStepperProps) {
  return (
    <Card className={cn("border-border/80", className)}>
      <CardHeader className="gap-2 pb-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <CardTitle className="text-base">{title}</CardTitle>
            <p className="break-all font-mono text-xs text-muted-foreground">{reference}</p>
          </div>
          <Badge variant="outline" className="font-mono text-xs">
            {currentStatusLabel}
          </Badge>
        </div>
        <p className="rounded-md border-l-3 border-l-brand-orange bg-muted px-3 py-2 text-xs text-foreground">
          <span className="font-semibold text-foreground">Next step:</span>{" "}
          {nextStepSummary}
        </p>
      </CardHeader>
      <CardContent>
        <ol className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          {steps.map((step, index) => (
            <li
              key={step.key}
              className={cn(
                "rounded-lg border p-3 text-xs",
                step.state === "current" && "border-primary/50 bg-primary/5",
                step.state === "completed" && "border-success/40 bg-success/5",
                step.state === "rejected" && "border-destructive/40 bg-destructive/5",
                step.state === "upcoming" && "border-border/60 bg-background",
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] text-muted-foreground">
                  Step {index + 1}
                </span>
                <StepIcon state={step.state} />
              </div>
              <p className="mt-1 font-semibold text-foreground">{step.label}</p>
              <p className="text-muted-foreground">Owner: {step.actor}</p>
              {step.timestamp ? (
                <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                  {new Date(step.timestamp).toLocaleString()}
                </p>
              ) : null}
              {step.detail ? (
                <p className="mt-1 text-muted-foreground">{step.detail}</p>
              ) : null}
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}
