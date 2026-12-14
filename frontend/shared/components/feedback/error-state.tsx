import { AlertCircle, RefreshCw } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

interface ErrorStateProps {
  title?: string;
  message: string;
  correlationId?: string;
  onRetry?: () => void;
}

export function ErrorState({
  title = "Unable to load data",
  message,
  correlationId,
  onRetry,
}: ErrorStateProps) {
  return (
    <Alert variant="destructive" role="alert">
      <AlertCircle className="size-4" aria-hidden="true" />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription className="space-y-3">
        <p>{message}</p>
        {correlationId ? (
          <p className="font-mono text-xs opacity-80">
            Correlation ID: {correlationId}
          </p>
        ) : null}
        {onRetry ? (
          <div>
            <Button variant="outline" size="sm" onClick={onRetry}>
              <RefreshCw className="size-3.5" aria-hidden="true" />
              Retry
            </Button>
          </div>
        ) : null}
      </AlertDescription>
    </Alert>
  );
}

