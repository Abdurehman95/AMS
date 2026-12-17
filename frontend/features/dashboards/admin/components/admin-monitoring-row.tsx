"use client";

import Link from "next/link";
import {
  Activity,
  Archive,
  ArrowLeftRight,
  Bell,
  Boxes,
  CheckCheck,
  ClipboardCheck,
  Shield,
  Wrench,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { AuditLog } from "@/entities/reporting/model/reporting.types";
import { formatTimestamp } from "@/features/dashboards/shared/format-error";
import { StatusBadge } from "@/shared/components/data-display/status-badge";
import { EmptyState } from "@/shared/components/feedback/empty-state";
import { ErrorState } from "@/shared/components/feedback/error-state";
import { LoadingState } from "@/shared/components/feedback/loading-state";

export interface AdminPendingActivityItem {
  id: string;
  reference: string;
  type: "TRANSFER" | "DISPOSAL" | "MAINTENANCE" | "ASSIGNMENT";
  relatedAsset: string;
  ownerOrDept: string;
  status: string;
  submittedAt: string;
  href: string;
}

interface AdminMonitoringRowProps {
  pendingItems: readonly AdminPendingActivityItem[];
  pendingLoading: boolean;
  auditLogs: readonly AuditLog[];
  auditLoading: boolean;
  auditError: string | null;
  onRetryAudit: () => void;
  seenNotificationIds: ReadonlySet<number>;
  onMarkNotificationSeen: (id: number) => void;
  onMarkAllRead: () => void;
}

function NotificationIcon({ entityType, action }: { entityType: string; action: string }) {
  if (action.includes("ROLE") || entityType === "ROLE") {
    return <Shield className="size-4 text-primary" aria-hidden="true" />;
  }
  if (entityType.includes("MAINTENANCE")) {
    return <Wrench className="size-4 text-brand-orange-text" aria-hidden="true" />;
  }
  if (entityType.includes("TRANSFER")) {
    return <ArrowLeftRight className="size-4 text-primary" aria-hidden="true" />;
  }
  if (entityType.includes("DISPOSAL")) {
    return <Archive className="size-4 text-brand-orange-text" aria-hidden="true" />;
  }
  if (entityType.includes("ASSET")) {
    return <Boxes className="size-4 text-primary" aria-hidden="true" />;
  }
  return <Activity className="size-4 text-muted-foreground" aria-hidden="true" />;
}

export function AdminMonitoringRow({
  pendingItems,
  pendingLoading,
  auditLogs,
  auditLoading,
  auditError,
  onRetryAudit,
  seenNotificationIds,
  onMarkNotificationSeen,
  onMarkAllRead,
}: AdminMonitoringRowProps) {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <ClipboardCheck className="size-4 text-brand-orange-text" aria-hidden="true" />
              <span>Pending Activities &amp; Approvals</span>
            </CardTitle>
            <CardDescription>
              Read-only governance queue. Operational approvals remain restricted
              to AUTHORIZED_MANAGER and assigned custodians.
            </CardDescription>
          </div>
          <Link
            href="/manager"
            className="shrink-0 text-xs font-medium text-primary hover:underline"
          >
            Manager Queue →
          </Link>
        </CardHeader>
        <CardContent>
          {pendingLoading ? (
            <LoadingState rows={4} label="Loading pending activities..." />
          ) : pendingItems.length === 0 ? (
            <EmptyState
              title="No unresolved workflow items"
              description="Transfers, disposals, maintenance approvals, and assignments are up to date."
            />
          ) : (
            <ul className="divide-y rounded-lg border">
              {pendingItems.slice(0, 8).map((item) => (
                <li
                  key={item.id}
                  className="flex flex-col gap-2 px-3 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono font-semibold text-foreground">
                        {item.reference}
                      </span>
                      <Badge variant="outline" className="text-[10px]">
                        {item.type}
                      </Badge>
                    </div>
                    <p className="truncate text-muted-foreground">
                      Asset: {item.relatedAsset} · {item.ownerOrDept} ·{" "}
                      {item.submittedAt}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <StatusBadge
                      label={item.status.replaceAll("_", " ")}
                      tone="warning"
                    />
                    <Link
                      href={item.href}
                      className="font-medium text-primary hover:underline"
                    >
                      View
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Bell className="size-4 text-primary" aria-hidden="true" />
              <span>Recent Notifications &amp; System Activities</span>
            </CardTitle>
            <CardDescription>
              Live immutable events from reporting-service (`/api/v1/audit/logs`).
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            {auditLogs.some((l) => !seenNotificationIds.has(l.id)) ? (
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={onMarkAllRead}
                className="gap-1 text-primary"
              >
                <CheckCheck className="size-3.5" aria-hidden="true" />
                <span>Mark all read</span>
              </Button>
            ) : null}
            <Link
              href="/admin/audit"
              className="shrink-0 text-xs font-medium text-primary hover:underline"
            >
              View All →
            </Link>
          </div>
        </CardHeader>
        <CardContent>
          {auditLoading ? (
            <LoadingState rows={4} label="Loading system notifications..." />
          ) : auditError ? (
            <ErrorState
              title="Unable to load system notifications"
              message={auditError}
              onRetry={onRetryAudit}
            />
          ) : auditLogs.length === 0 ? (
            <EmptyState
              title="No recent system notifications"
              description="System events will appear here as actors perform operations."
            />
          ) : (
            <ul className="divide-y rounded-lg border">
              {auditLogs.slice(0, 8).map((log) => {
                const unread = !seenNotificationIds.has(log.id);
                return (
                  <li
                    key={log.id}
                    className="flex items-start justify-between gap-3 px-3 py-2.5 text-xs"
                  >
                    <div className="flex min-w-0 items-start gap-2.5">
                      <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md bg-muted">
                        <NotificationIcon
                          entityType={log.entityType}
                          action={log.action}
                        />
                      </span>
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-1.5">
                          {unread ? (
                            <span
                              className="size-2 shrink-0 rounded-full bg-brand-orange"
                              title="Unread in current session"
                            />
                          ) : null}
                          <Link
                            href="/admin/audit"
                            onClick={() => onMarkNotificationSeen(log.id)}
                            className="truncate font-semibold text-foreground hover:text-primary hover:underline"
                          >
                            {log.action} · {log.entityType} #{log.entityId}
                          </Link>
                        </div>
                        <p className="truncate text-muted-foreground">
                          Actor {log.performedBySubjectId} · {log.serviceName} ·{" "}
                          {formatTimestamp(log.eventTimestamp)}
                        </p>
                      </div>
                    </div>
                    <StatusBadge
                      label={log.result}
                      tone={log.result === "SUCCESS" ? "success" : "warning"}
                    />
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

