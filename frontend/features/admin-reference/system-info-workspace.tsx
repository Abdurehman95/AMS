"use client";

import { useQuery } from "@tanstack/react-query";
import { Activity, Database, RefreshCw, Server, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { SystemInformationPayload } from "@/app/api/admin/system-info/route";
import { resolveErrorMessage } from "@/features/dashboards/shared/format-error";
import { StatusBadge } from "@/shared/components/data-display/status-badge";
import { ErrorState } from "@/shared/components/feedback/error-state";
import { FeedbackBanner } from "@/shared/components/feedback/feedback-banner";
import { LoadingState } from "@/shared/components/feedback/loading-state";

export function SystemInfoWorkspace() {
  const sysInfoQuery = useQuery({
    queryKey: ["admin", "system-info"],
    queryFn: async () => {
      const response = await fetch("/api/admin/system-info", {
        cache: "no-store",
      });
      if (!response.ok) {
        const errBody = (await response.json().catch(() => null)) as {
          detail?: string;
        } | null;
        throw new Error(
          errBody?.detail ?? `System info check failed (HTTP ${response.status})`,
        );
      }
      return (await response.json()) as SystemInformationPayload;
    },
  });

  if (sysInfoQuery.isLoading) {
    return <LoadingState label="Probing service health endpoints..." />;
  }

  if (sysInfoQuery.isError || !sysInfoQuery.data) {
    return (
      <ErrorState
        title="Unable to retrieve system health"
        message={resolveErrorMessage(sysInfoQuery.error)}
        onRetry={() => void sysInfoQuery.refetch()}
      />
    );
  }

  const info = sysInfoQuery.data;
  const upCount = info.services.filter((s) => s.status === "UP").length;

  return (
    <div className="space-y-6">
      <FeedbackBanner
        tone="info"
        title="Authorized Health Telemetry Only"
        description="Health status is queried server-side via /api/admin/system-info against permitted /actuator/health and OIDC discovery endpoints without exposing internal credentials or secrets."
      />

      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-3 sm:flex-row">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Server className="size-4 text-primary" aria-hidden="true" />
              <span>Application Environment Summary</span>
            </CardTitle>
            <CardDescription>
              Last verified: {new Date(info.checkedAt).toLocaleString()}
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={sysInfoQuery.isFetching}
            onClick={() => void sysInfoQuery.refetch()}
          >
            <RefreshCw
              className={`size-3.5 ${sysInfoQuery.isFetching ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            <span>Refresh Probes</span>
          </Button>
        </CardHeader>
        <CardContent className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border p-3">
            <p className="text-muted-foreground">Application</p>
            <p className="mt-1 font-semibold">{info.applicationName}</p>
          </div>
          <div className="rounded-lg border p-3">
            <p className="text-muted-foreground">Frontend Version</p>
            <p className="mt-1 font-mono font-semibold">v{info.frontendVersion}</p>
          </div>
          <div className="rounded-lg border p-3">
            <p className="text-muted-foreground">Keycloak Realm</p>
            <p className="mt-1 font-mono font-semibold">{info.keycloakRealm}</p>
          </div>
          <div className="rounded-lg border p-3">
            <p className="text-muted-foreground">Service Availability</p>
            <p className="mt-1 font-semibold">
              {upCount} / {info.services.length} Healthy
            </p>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {info.services.map((svc) => (
          <Card key={svc.id}>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                  <Activity className="size-4 text-primary" aria-hidden="true" />
                  <span>{svc.name}</span>
                </CardTitle>
                <StatusBadge
                  label={svc.status}
                  tone={
                    svc.status === "UP"
                      ? "success"
                      : svc.status === "DOWN"
                        ? "warning"
                        : "danger"
                  }
                />
              </div>
              <CardDescription className="text-xs">{svc.detail}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              <div className="flex flex-wrap gap-1.5">
                <Badge variant="outline" className="font-mono text-[10px]">
                  Latency: {svc.responseTimeMs} ms
                </Badge>
                {svc.version ? (
                  <Badge variant="secondary" className="font-mono text-[10px]">
                    v{svc.version}
                  </Badge>
                ) : null}
                {svc.databaseStatus ? (
                  <Badge variant="outline" className="gap-1 font-mono text-[10px]">
                    <Database className="size-3" aria-hidden="true" />
                    <span>DB: {svc.databaseStatus}</span>
                  </Badge>
                ) : null}
              </div>
              {svc.id === "keycloak" ? (
                <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
                  <ShieldCheck className="size-3.5 text-primary" aria-hidden="true" />
                  <span>OIDC Realm discovery checked</span>
                </p>
              ) : null}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
