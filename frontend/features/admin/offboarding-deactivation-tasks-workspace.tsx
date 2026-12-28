"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  CheckCircle2,
  Eye,
  RotateCcw,
  ShieldOff,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type {
  DeactivationTaskStatus,
  OffboardingDeactivationTask,
} from "@/entities/itam-ops/model/itam-ops.types";
import {
  formatQueryError,
  formatTimestamp,
  resolveErrorMessage,
} from "@/features/dashboards/shared/format-error";
import { itamOpsServiceClient } from "@/services/itam-ops-service";
import {
  DataTable,
  type DataTableColumn,
} from "@/shared/components/data-display/data-table";
import { StatusBadge } from "@/shared/components/data-display/status-badge";
import { FeedbackBanner } from "@/shared/components/feedback/feedback-banner";
import { ConfirmationDialog } from "@/shared/components/overlays/confirmation-dialog";
import { Pagination, usePagination } from "@/shared/components/pagination";
import { useDepartmentsQuery } from "@/shared/hooks/use-dashboard-queries";
import { useToast } from "@/shared/providers/ToastProvider";

function taskTone(
  status: DeactivationTaskStatus,
): "warning" | "success" | "danger" {
  if (status === "COMPLETED") return "success";
  if (status === "FAILED") return "danger";
  return "warning";
}

export function OffboardingDeactivationTasksWorkspace() {
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const pag = usePagination(10);

  const [statusFilter, setStatusFilter] = useState<
    "ALL" | DeactivationTaskStatus
  >("ALL");
  const [departmentFilter, setDepartmentFilter] = useState<string>("ALL");
  const [queryText, setQueryText] = useState("");
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null);
  const [busyTaskId, setBusyTaskId] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const departmentsQuery = useDepartmentsQuery({ page: 0, size: 100 });
  const summaryQuery = useQuery({
    queryKey: ["admin", "offboarding-tasks", "summary"],
    queryFn: async () => (await itamOpsServiceClient.getDeactivationSummary()).data,
  });
  const notificationsQuery = useQuery({
    queryKey: ["admin", "offboarding-tasks", "notifications"],
    queryFn: async () =>
      (await itamOpsServiceClient.listAdminNotifications()).data,
  });
  const tasksQuery = useQuery({
    queryKey: [
      "admin",
      "offboarding-tasks",
      "list",
      statusFilter,
      departmentFilter,
      queryText,
      pag.page,
      pag.size,
    ],
    queryFn: async () =>
      (
        await itamOpsServiceClient.listDeactivationTasks({
          status: statusFilter === "ALL" ? undefined : statusFilter,
          departmentId:
            departmentFilter === "ALL" ? undefined : Number(departmentFilter),
          query: queryText.trim() || undefined,
          page: pag.page,
          size: pag.size,
        })
      ).data,
  });
  const detailQuery = useQuery({
    queryKey: ["admin", "offboarding-tasks", "detail", selectedTaskId ?? 0],
    enabled: Boolean(selectedTaskId),
    queryFn: async () =>
      (await itamOpsServiceClient.getDeactivationTaskDetail(selectedTaskId!))
        .data,
  });

  const unreadNotifications = (notificationsQuery.data ?? []).filter(
    (n) => !n.readAt,
  );
  const departments = departmentsQuery.data?.content ?? [];
  const summary = summaryQuery.data;

  const invalidateAll = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin", "offboarding-tasks"] }),
      queryClient.invalidateQueries({
        queryKey: ["itam-ops", "offboarding-checklists"],
      }),
    ]);
  };

  const handleDeactivate = async (task: OffboardingDeactivationTask) => {
    setErrorMsg(null);
    setBusyTaskId(task.id);
    try {
      const res = await itamOpsServiceClient.executeAccountDeactivation(task.id);
      notify({
        tone: "success",
        title: `Account deactivated (${res.data.taskReference})`,
        description: res.data.alreadyDisabled
          ? `${task.employeeName ?? task.username}'s Keycloak account was already disabled; task reconciled.`
          : `${task.employeeName ?? task.username}'s Keycloak login has been disabled. Historical records preserved.`,
      });
      await invalidateAll();
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setErrorMsg(msg);
      notify({
        tone: "destructive",
        title: "Account deactivation failed",
        description: msg,
      });
      await invalidateAll();
    } finally {
      setBusyTaskId(null);
    }
  };

  const handleMarkRead = async (notifId: number) => {
    try {
      await itamOpsServiceClient.markAdminNotificationRead(notifId);
      await queryClient.invalidateQueries({
        queryKey: ["admin", "offboarding-tasks"],
      });
    } catch (err) {
      setErrorMsg(resolveErrorMessage(err));
    }
  };

  const columns: readonly DataTableColumn<OffboardingDeactivationTask>[] = [
    {
      key: "employee",
      header: "Employee",
      cell: (r) => (
        <div>
          <p className="font-medium">{r.employeeName ?? r.keycloakUserId}</p>
          <p className="font-mono text-xs text-muted-foreground">
            {r.employeeCode ?? "—"} {r.username ? `· @${r.username}` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "dept",
      header: "Department",
      cell: (r) => (
        <span className="text-xs">
          {r.departmentCode ?? r.departmentName ?? "—"}
        </span>
      ),
    },
    {
      key: "refs",
      header: "Offboarding & Task",
      cell: (r) => (
        <div>
          <p className="font-mono text-xs font-medium text-[#04264A]">
            {r.taskReference}
          </p>
          <p className="font-mono text-[11px] text-muted-foreground">
            {r.checklistReference}
          </p>
        </div>
      ),
    },
    {
      key: "closed",
      header: "Checklist Closed",
      cell: (r) => (
        <span className="text-xs">{formatTimestamp(r.checklistClosedAt)}</span>
      ),
    },
    {
      key: "status",
      header: "Task Status",
      cell: (r) => (
        <div className="space-y-1">
          <StatusBadge
            label={r.status.replaceAll("_", " ")}
            tone={taskTone(r.status)}
          />
          {r.failureReason ? (
            <p className="max-w-xs truncate text-[11px] text-destructive">
              {r.failureReason}
            </p>
          ) : null}
        </div>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      cell: (r) => (
        <div className="flex flex-wrap gap-1.5">
          <Button
            type="button"
            size="xs"
            variant={r.status === "PENDING_DEACTIVATION" ? "default" : "outline"}
            onClick={() => {
              setSelectedTaskId(r.id);
              setErrorMsg(null);
            }}
          >
            <Eye className="size-3.5" aria-hidden="true" />
            <span>{r.status === "FAILED" ? "Inspect / Retry" : "Review"}</span>
          </Button>
        </div>
      ),
    },
  ];

  const detail = detailQuery.data;

  return (
    <div className="space-y-6">
      {errorMsg ? (
        <FeedbackBanner
          tone="destructive"
          title="Account deactivation error"
          description={errorMsg}
        />
      ) : null}

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Pending Deactivation
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold tabular-nums text-[#9A4802]">
              {summary?.pendingCount ?? 0}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Completed
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold tabular-nums text-emerald-600">
              {summary?.completedCount ?? 0}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Failed Attempts
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold tabular-nums text-destructive">
              {summary?.failedCount ?? 0}
            </p>
          </CardContent>
        </Card>
      </div>

      {unreadNotifications.length > 0 ? (
        <Card className="border-[#F58220]/40 bg-[#F58220]/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <Bell className="size-4 text-[#F58220]" aria-hidden="true" />
              <span>
                Unread Offboarding Notifications ({unreadNotifications.length})
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {unreadNotifications.map((n) => (
              <div
                key={n.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-background p-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{n.title}</p>
                  <p className="text-muted-foreground">{n.message}</p>
                </div>
                <div className="flex gap-1.5">
                  {n.taskId ? (
                    <Button
                      type="button"
                      size="xs"
                      onClick={() => setSelectedTaskId(n.taskId)}
                    >
                      Open Task
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() => void handleMarkRead(n.id)}
                  >
                    Acknowledge
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader className="gap-3">
          <CardTitle className="text-base">
            Account Deactivation Tasks ({tasksQuery.data?.totalElements ?? 0})
          </CardTitle>
          <div className="grid gap-2 sm:grid-cols-3">
            <Input
              placeholder="Search employee, code, OFF-, DTK-..."
              value={queryText}
              onChange={(e) => {
                setQueryText(e.target.value);
                pag.setPage(0);
              }}
            />
            <Select
              value={statusFilter}
              onValueChange={(v) => {
                if (v) {
                  setStatusFilter(v as "ALL" | DeactivationTaskStatus);
                  pag.setPage(0);
                }
              }}
            >
              <SelectTrigger>
                <SelectValue>
                  {(val: string | null) =>
                    !val || val === "ALL"
                      ? "All Statuses"
                      : val.replaceAll("_", " ")
                  }
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Statuses</SelectItem>
                <SelectItem value="PENDING_DEACTIVATION">
                  PENDING DEACTIVATION
                </SelectItem>
                <SelectItem value="COMPLETED">COMPLETED</SelectItem>
                <SelectItem value="FAILED">FAILED</SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={departmentFilter}
              onValueChange={(v) => {
                setDepartmentFilter(v ?? "ALL");
                pag.setPage(0);
              }}
            >
              <SelectTrigger>
                <SelectValue>
                  {(val: string | null) => {
                    if (!val || val === "ALL") return "All Departments";
                    const d = departments.find((item) => String(item.id) === val);
                    return d ? `${d.code} — ${d.name}` : "All Departments";
                  }}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Departments</SelectItem>
                {departments.map((d) => (
                  <SelectItem key={d.id} value={String(d.id)}>
                    {d.code} — {d.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <DataTable
            columns={columns}
            data={tasksQuery.data?.content ?? []}
            rowKey={(r) => String(r.id)}
            isLoading={tasksQuery.isLoading}
            errorMessage={
              tasksQuery.isError ? formatQueryError(tasksQuery.error) : null
            }
            onRetry={() => void tasksQuery.refetch()}
            emptyTitle="No account deactivation tasks"
            emptyDescription="Tasks appear automatically when an Asset Officer closes an offboarding checklist."
          />
          <Pagination
            page={pag.page}
            pageSize={pag.size}
            totalPages={tasksQuery.data?.totalPages ?? 0}
            totalElements={tasksQuery.data?.totalElements ?? 0}
            onPageChange={pag.setPage}
            onPageSizeChange={pag.setSize}
            itemLabel="tasks"
          />
        </CardContent>
      </Card>

      <Dialog
        open={Boolean(selectedTaskId)}
        onOpenChange={(open) => !open && setSelectedTaskId(null)}
      >
        <DialogContent className="w-[calc(100vw-2rem)] max-h-[88vh] overflow-y-auto overflow-x-hidden rounded-3xl p-5 sm:max-w-2xl sm:p-6">
          <DialogHeader className="pr-8">
            <DialogTitle>
              {detail?.task.taskReference ?? "Deactivation Task"} ·{" "}
              {detail?.task.employeeName ?? ""}
            </DialogTitle>
          </DialogHeader>
          {detail ? (
            <div className="space-y-4 text-xs">
              <div className="grid gap-2.5 sm:grid-cols-2">
                <div className="rounded-lg border p-3">
                  <p className="text-muted-foreground">Employee</p>
                  <p className="font-semibold">
                    {detail.task.employeeName ?? detail.task.keycloakUserId}
                  </p>
                  <p className="font-mono text-muted-foreground">
                    {detail.task.employeeCode ?? "—"} ·{" "}
                    {detail.task.departmentName ??
                      detail.task.departmentCode ??
                      "—"}
                  </p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-muted-foreground">Keycloak Account</p>
                  <p className="font-mono text-xs font-medium">
                    {detail.task.username ?? detail.task.keycloakUserId}
                  </p>
                  <p className="text-muted-foreground">
                    {detail.task.email ?? "No email"}
                  </p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-muted-foreground">Checklist Status</p>
                  <div className="mt-1 flex items-center gap-2">
                    <StatusBadge label={detail.checklist.status} tone="success" />
                    <span className="font-mono">{detail.task.checklistReference}</span>
                  </div>
                  <p className="mt-1 text-muted-foreground">
                    Closed {formatTimestamp(detail.task.checklistClosedAt)}
                  </p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-muted-foreground">
                    Account Deactivation Status
                  </p>
                  <div className="mt-1">
                    <StatusBadge
                      label={detail.task.status.replaceAll("_", " ")}
                      tone={taskTone(detail.task.status)}
                    />
                  </div>
                  {detail.task.completedAt ? (
                    <p className="mt-1 text-muted-foreground">
                      Completed {formatTimestamp(detail.task.completedAt)}
                    </p>
                  ) : null}
                </div>
              </div>

              {detail.task.failureReason ? (
                <FeedbackBanner
                  tone="destructive"
                  title="Last deactivation attempt failed"
                  description={detail.task.failureReason}
                />
              ) : null}

              <div className="space-y-1.5">
                <p className="font-semibold">
                  Offboarding Checklist Summary ({detail.checklist.items.length} item(s))
                </p>
                <div className="max-h-36 space-y-1.5 overflow-y-auto rounded-lg border p-2.5">
                  {detail.checklist.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-2 border-b pb-1 last:border-b-0 last:pb-0"
                    >
                      <span>
                        <span className="font-mono font-medium">
                          {item.resourceIdentifier}
                        </span>{" "}
                        — {item.resourceName}
                      </span>
                      <StatusBadge
                        label={item.status.replaceAll("_", " ")}
                        tone={
                          item.status === "RETURNED" || item.status === "RELEASED"
                            ? "success"
                            : "warning"
                        }
                      />
                    </div>
                  ))}
                </div>
              </div>

              {detail.attempts.length > 0 ? (
                <div className="space-y-1.5">
                  <p className="font-semibold">Deactivation Attempt History</p>
                  <div className="max-h-32 space-y-1.5 overflow-y-auto rounded-lg border p-2.5">
                    {detail.attempts.map((a) => (
                      <div
                        key={a.id}
                        className="flex flex-wrap justify-between gap-2 border-b pb-1 last:border-b-0 last:pb-0"
                      >
                        <div>
                          <p className="font-medium">
                            Attempt #{a.attemptNumber} · {a.outcome}
                          </p>
                          {a.errorMessage ? (
                            <p className="text-muted-foreground">{a.errorMessage}</p>
                          ) : null}
                        </div>
                        <span className="font-mono text-[11px] text-muted-foreground">
                          {formatTimestamp(a.startedAt)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              {detail.task.status !== "COMPLETED" ? (
                <div className="flex justify-end">
                  <ConfirmationDialog
                    title={`Deactivate account for ${detail.task.employeeName ?? detail.task.username}?`}
                    description="This will disable their Keycloak login immediately. Employee, asset, assignment, and audit records will be preserved and never deleted."
                    confirmLabel="Confirm Deactivation"
                    destructive
                    onConfirm={() => void handleDeactivate(detail.task)}
                    trigger={
                      <Button
                        type="button"
                        variant={
                          detail.task.status === "FAILED"
                            ? "default"
                            : "destructive"
                        }
                        disabled={
                          busyTaskId === detail.task.id ||
                          detail.task.inProgress
                        }
                      >
                        {detail.task.status === "FAILED" ? (
                          <RotateCcw className="size-4" aria-hidden="true" />
                        ) : (
                          <ShieldOff className="size-4" aria-hidden="true" />
                        )}
                        <span>
                          {busyTaskId === detail.task.id
                            ? "Deactivating..."
                            : detail.task.status === "FAILED"
                              ? "Retry Deactivation"
                              : "Deactivate Employee Account"}
                        </span>
                      </Button>
                    }
                  />
                </div>
              ) : (
                <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3 text-emerald-700">
                  <CheckCircle2 className="size-4" aria-hidden="true" />
                  <span>
                    {detail.task.alreadyDisabled
                      ? "Account was already disabled in Keycloak and task is reconciled."
                      : "Keycloak account successfully disabled; all records preserved."}
                  </span>
                </div>
              )}
            </div>
          ) : detailQuery.isError ? (
            <FeedbackBanner
              tone="destructive"
              title="Unable to load task details"
              description={formatQueryError(detailQuery.error) ?? "Request failed."}
            />
          ) : (
            <p className="py-4 text-xs text-muted-foreground">
              Loading task details...
            </p>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setSelectedTaskId(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
