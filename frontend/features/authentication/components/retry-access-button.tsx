"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/authentication/hooks/use-auth";

export function RetryAccessButton({ targetPath }: { targetPath: string }) {
  const { refreshSession } = useAuth();
  const router = useRouter();
  const [refreshing, setRefreshing] = useState(false);

  const handleRetry = async () => {
    setRefreshing(true);
    try {
      await refreshSession();
      router.push(targetPath);
      router.refresh();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      disabled={refreshing}
      onClick={() => void handleRetry()}
    >
      <RefreshCw
        className={`size-3.5 ${refreshing ? "animate-spin" : ""}`}
        aria-hidden="true"
      />
      <span>{refreshing ? "Refreshing..." : "Refresh Session & Retry"}</span>
    </Button>
  );
}

