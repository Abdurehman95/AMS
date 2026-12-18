"use client";

import Link from "next/link";
import { ShieldCheck, Wrench } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { MaintenanceRequest } from "@/entities/maintenance/model/maintenance.types";
import { formatTimestamp } from "@/features/dashboards/shared/format-error";
import { StatusBadge } from "@/shared/components/data-display/status-badge";
import { EmptyState } from "@/shared/components/feedback/empty-state";
import {
  getMaintenanceStatusTone,
  type MaintenancePerformanceMetrics,
} from "@/shared/utils/dashboard-metrics";

interface AdminMaintenanceAndLifecyclePanelProps {
  performance: MaintenancePerformanceMetrics;
  recentRequests: readonly MaintenanceRequest[];
  lifecycleCounts: {
    registrations: number;
    activeAssignments: number;
    pendingAssignments: number;
    transfersSubmitted: number;
    transfersApproved: number;
    transfersRejected: number;
    disposalsPending: number;
    disposalsCompleted: number;
  };
}

function ProgressMetric({
  label,
  percentage,
  count,
  barClassName,
}: {
  label: string;
  percentage: number;
  count: number;
  barClassName: string;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-foreground">{label}</span>
        <span className="font-mono font-semibold text-foreground">
          {count} ({percentage}%)
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
        <div
          className={`h-full rounded-full transition-all ${barClassName}`}
          style={{ width: `${Math.min(100, Math.max(0, percentage))}%` }}
        />
      </div>
    </div>
  );
}

export function AdminMaintenanceAndLifecyclePanel({
  performance,
  recentRequests,
  lifecycleCounts,
}: AdminMaintenanceAndLifecyclePanelProps) {
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Wrench className="size-4 text-primary" aria-hidden="true" />
              <span>Maintenance Performance &amp; Recent Activity</span>
            </CardTitle>
            <CardDescription>
              Internal workshop completion rates and recent work orders.
            </CardDescription>
          </div>
          <Link
            href="/maintenance/orders"
            className="text-xs font-medium text-primary hover:underline"
          >
            View All →
          </Link>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border bg-muted/40 p-2.5">
              <p className="text-[11px] text-muted-foreground">Total Requests</p>
              <p className="mt-0.5 font-mono text-lg font-bold text-primary">
                {performance.total}
              </p>
            </div>
            <div className="rounded-lg border bg-muted/40 p-2.5">
              <p className="text-[11px] text-muted-foreground">Completed</p>
              <p className="mt-0.5 font-mono text-lg font-bold text-success">
                {performance.completed}
              </p>
            </div>
            <div className="rounded-lg border bg-muted/40 p-2.5">
              <p className="text-[11px] text-muted-foreground">In Progress</p>
              <p className="mt-0.5 font-mono text-lg font-bold text-primary">
                {performance.inProgress}
              </p>
            </div>
            <div className="rounded-lg border bg-muted/40 p-2.5">
              <p className="text-[11px] text-muted-foreground">Pending</p>
              <p className="mt-0.5 font-mono text-lg font-bold text-brand-orange-text">
                {performance.pending}
              </p>
            </div>
          </div>

          <div className="space-y-3 rounded-lg border p-3">
            <ProgressMetric
              label="Maintenance Completion Rate"
              percentage={performance.completionRatePct}
              count={performance.completed}
              barClassName="bg-primary"
            />
            <ProgressMetric
              label="Active Workshop Execution"
              percentage={performance.inProgressPct}
              count={performance.inProgress}
              barClassName="bg-brand-orange"
            />
            <ProgressMetric
              label="Pending Intake / Approval"
              percentage={performance.pendingPct}
              count={performance.pending}
              barClassName="bg-foreground/70"
            />
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Recent Maintenance Activity
            </p>
            {recentRequests.length === 0 ? (
              <EmptyState
                title="No maintenance requests found"
                description="No work orders match the current filters."
              />
            ) : (
              <ul className="divide-y rounded-lg border">
                {recentRequests.slice(0, 5).map((req) => (
                  <li
                    key={req.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <Link
                        href={`/maintenance/${req.id}`}
                        className="font-mono font-semibold text-primary hover:underline"
                      >
                        {req.requestReference}
                      </Link>
                      <p className="truncate text-muted-foreground">
                        Asset {req.assetTagSnapshot} · Tech:{" "}
                        {req.assignedTechnicianSubjectId ?? "Unassigned"} ·{" "}
                        {formatTimestamp(req.completedAt ?? req.createdAt)}
                      </p>
                    </div>
                    <StatusBadge
                      label={req.status.replaceAll("_", " ")}
                      tone={getMaintenanceStatusTone(req.status)}
                    />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="size-4 text-primary" aria-hidden="true" />
            <span>Enterprise Lifecycle Counters</span>
          </CardTitle>
          <CardDescription>
            Authoritative lifecycle workflow state separation across registration,
            assignments, transfers, and disposals.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border p-3">
            <p className="text-xs text-muted-foreground">Registered Assets</p>
            <p className="mt-1 font-mono text-lg font-bold text-primary">
              {lifecycleCounts.registrations}
            </p>
          </div>
          <div className="rounded-lg border p-3">
            <p className="text-xs text-muted-foreground">Assignments</p>
            <p className="mt-1 font-mono text-sm font-semibold text-foreground">
              {lifecycleCounts.activeAssignments} active ·{" "}
              {lifecycleCounts.pendingAssignments} unconfirmed
            </p>
          </div>
          <div className="rounded-lg border p-3">
            <p className="text-xs text-muted-foreground">Transfers</p>
            <p className="mt-1 font-mono text-sm font-semibold text-foreground">
              {lifecycleCounts.transfersSubmitted} req ·{" "}
              {lifecycleCounts.transfersApproved} appr ·{" "}
              {lifecycleCounts.transfersRejected} rej
            </p>
          </div>
          <div className="rounded-lg border p-3">
            <p className="text-xs text-muted-foreground">Disposals</p>
            <p className="mt-1 font-mono text-sm font-semibold text-foreground">
              {lifecycleCounts.disposalsPending} pending ·{" "}
              {lifecycleCounts.disposalsCompleted} completed
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

