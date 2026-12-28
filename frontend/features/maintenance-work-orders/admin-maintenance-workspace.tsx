"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, Laptop, UserCheck, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
import { Textarea } from "@/components/ui/textarea";
import type {
  MaintenancePriority,
  MaintenanceRequest,
  MaintenanceStatus,
  TechnicianAvailability,
} from "@/entities/maintenance/model/maintenance.types";
import type { SoftwareRequest } from "@/entities/software/model/software-request.types";
import {
  formatQueryError,
  formatTimestamp,
  resolveErrorMessage,
} from "@/features/dashboards/shared/format-error";
import { SoftwareRequestStatusBadge } from "@/features/software/software-request-timeline";
import { maintenanceServiceClient } from "@/services/maintenance-service";
import { softwareRequestClient } from "@/services/software-service/software-requests";
import {
  DataTable,
  type DataTableColumn,
} from "@/shared/components/data-display/data-table";
import { StatusBadge } from "@/shared/components/data-display/status-badge";
import { FeedbackBanner } from "@/shared/components/feedback/feedback-banner";
import { FormField } from "@/shared/components/forms/form-field";
import { Pagination, usePagination } from "@/shared/components/pagination";
import { WorkflowStatusBadge } from "@/shared/components/workflow/status-helpers";
import { useDepartmentsQuery } from "@/shared/hooks/use-dashboard-queries";
import { useToast } from "@/shared/providers/ToastProvider";

const STATUSES: readonly MaintenanceStatus[] = [
  "REQUESTED",
  "ASSIGNED",
  "INSPECTED",
  "DIAGNOSED",
  "PENDING_APPROVAL",
  "APPROVED",
  "APPROVAL_REJECTED",
  "IN_PROGRESS",
  "READY_FOR_COLLECTION",
  "CLOSED",
  "COMPLETED",
  "CANCELLED",
];

const PRIORITIES: readonly MaintenancePriority[] = [
  "LOW",
  "MEDIUM",
  "HIGH",
  "CRITICAL",
];

const REASSIGNABLE = new Set<MaintenanceStatus>([
  "REQUESTED",
  "ASSIGNED",
  "INSPECTED",
  "DIAGNOSED",
  "APPROVED",
  "IN_PROGRESS",
]);

export function AdminMaintenanceWorkspace() {
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const { page, size: pageSize, setPage, setSize: setPageSize } = usePagination(10);

  const [statusFilter, setStatusFilter] = useState<"ALL" | MaintenanceStatus>("ALL");
  const [priorityFilter, setPriorityFilter] = useState<"ALL" | MaintenancePriority>("ALL");
  const [departmentFilter, setDepartmentFilter] = useState<string>("ALL");
  const [submittedFrom, setSubmittedFrom] = useState("");
  const [submittedTo, setSubmittedTo] = useState("");

  const [activeRequest, setActiveRequest] = useState<MaintenanceRequest | null>(null);
  const [selectedTechId, setSelectedTechId] = useState("");
  const [reason, setReason] = useState("");
  const [assigning, setAssigning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [activeSwTask, setActiveSwTask] = useState<SoftwareRequest | null>(null);
  const [swTechId, setSwTechId] = useState("");
  const [swReason, setSwReason] = useState("");
  const [swAssigning, setSwAssigning] = useState(false);
  const [swErrorMsg, setSwErrorMsg] = useState<string | null>(null);

  const departmentsQuery = useDepartmentsQuery({ page: 0, size: 100 });
  const techniciansQuery = useQuery({
    queryKey: ["dashboard", "maintenance", "technicians"],
    queryFn: async () => (await maintenanceServiceClient.listTechnicians()).data,
  });

  const softwareTasksQuery = useQuery({
    queryKey: ["software-requests", "admin-tasks"],
    queryFn: async () => {
      const res = await softwareRequestClient.search({ page: 0, size: 50 });
      return res.data.content.filter(
        (r) =>
          r.status === "APPROVED_FOR_INSTALLATION" ||
          r.status === "INSTALLATION_IN_PROGRESS" ||
          r.status === "INSTALLED_PENDING_LICENSE" ||
          r.status === "ACTIVATION_PENDING",
      );
    },
  });

  const requestsQuery = useQuery({
    queryKey: [
      "dashboard",
      "maintenance",
      "admin-requests",
      {
        statusFilter,
        priorityFilter,
        departmentFilter,
        submittedFrom,
        submittedTo,
        page,
        pageSize,
      },
    ],
    queryFn: async () => {
      const res = await maintenanceServiceClient.listRequests({
        status: statusFilter === "ALL" ? undefined : statusFilter,
        priority: priorityFilter === "ALL" ? undefined : priorityFilter,
        departmentId:
          departmentFilter === "ALL" ? undefined : Number(departmentFilter),
        submittedFrom: submittedFrom
          ? new Date(`${submittedFrom}T00:00:00.000Z`).toISOString()
          : undefined,
        submittedTo: submittedTo
          ? new Date(`${submittedTo}T23:59:59.999Z`).toISOString()
          : undefined,
        page,
        size: pageSize,
      });
      return res.data;
    },
  });

  const historyQuery = useQuery({
    queryKey: [
      "dashboard",
      "maintenance",
      "assignment-history",
      activeRequest?.id ?? 0,
    ],
    enabled: Boolean(activeRequest),
    queryFn: async () =>
      (await maintenanceServiceClient.listAssignmentHistory(activeRequest!.id))
        .data,
  });

  const technicians = techniciansQuery.data ?? [];
  const activeTechnicians = technicians.filter((t) => t.available);
  const departments = departmentsQuery.data?.content ?? [];
  const techNameById = new Map(
    technicians.map((t) => [t.keycloakUserId, t.fullName]),
  );

  const isReassignment = Boolean(activeRequest?.assignedTechnicianSubjectId);
  const isSwReassignment = Boolean(activeSwTask?.assignedTechnicianSubjectId);
  const softwareTasks = softwareTasksQuery.data ?? [];

  const openSwAssignDialog = (task: SoftwareRequest) => {
    setSwErrorMsg(null);
    setActiveSwTask(task);
    setSwTechId("");
    setSwReason("");
  };

  const handleSwAssignSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeSwTask || !swTechId) {
      setSwErrorMsg("Select an active WORKSHOP_TECHNICIAN account.");
      return;
    }
    if (isSwReassignment && !swReason.trim()) {
      setSwErrorMsg("A reason is required when reassigning a technician.");
      return;
    }
    setSwErrorMsg(null);
    setSwAssigning(true);
    try {
      await softwareRequestClient.assignTechnician(activeSwTask.id, {
        technicianSubjectId: swTechId,
        reason: swReason.trim() || undefined,
      });
      notify({
        tone: "success",
        title: isSwReassignment ? "Technician reassigned" : "Technician assigned",
        description: `${activeSwTask.requestNumber} updated successfully.`,
      });
      setActiveSwTask(null);
      await queryClient.invalidateQueries({ queryKey: ["software-requests"] });
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setSwErrorMsg(msg);
      notify({ tone: "destructive", title: "Assignment failed", description: msg });
    } finally {
      setSwAssigning(false);
    }
  };

  const swTaskColumns: readonly DataTableColumn<SoftwareRequest>[] = [
    {
      key: "ref",
      header: "Request",
      cell: (row) => (
        <div>
          <p className="font-mono text-xs font-medium text-[#04264A]">
            {row.requestNumber}
          </p>
          <p className="text-xs text-muted-foreground">
            {row.assetTag} · {row.departmentCode}
          </p>
        </div>
      ),
    },
    {
      key: "software",
      header: "Software",
      cell: (row) => (
        <div>
          <p className="text-xs font-medium">{row.productName}</p>
          <p className="text-[11px] text-muted-foreground">
            {row.employeeName ?? row.requesterSubjectId}
          </p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (row) => (
        <div className="flex flex-wrap gap-1">
          <SoftwareRequestStatusBadge status={row.status} />
          {row.installationTaskStatus ? (
            <StatusBadge
              tone="neutral"
              label={row.installationTaskStatus.replaceAll("_", " ")}
            />
          ) : null}
        </div>
      ),
    },
    {
      key: "technician",
      header: "Assigned Technician",
      cell: (row) =>
        row.assignedTechnicianSubjectId ? (
          <span className="text-xs font-medium">
            {techNameById.get(row.assignedTechnicianSubjectId) ??
              row.assignedTechnicianSubjectId}
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">Unassigned</span>
        ),
    },
    {
      key: "actions",
      header: "Actions",
      cell: (row) =>
        row.status === "APPROVED_FOR_INSTALLATION" ||
        row.status === "INSTALLATION_IN_PROGRESS" ? (
          <Button
            type="button"
            size="xs"
            onClick={() => openSwAssignDialog(row)}
          >
            <UserCheck className="size-3" aria-hidden="true" />
            <span>{row.assignedTechnicianSubjectId ? "Reassign" : "Assign"}</span>
          </Button>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        ),
    },
  ];

  const openAssignDialog = (req: MaintenanceRequest) => {
    setErrorMsg(null);
    setActiveRequest(req);
    setSelectedTechId("");
    setReason("");
  };

  const handleAssignSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeRequest || !selectedTechId) {
      setErrorMsg("Select an active WORKSHOP_TECHNICIAN account.");
      return;
    }
    if (isReassignment && !reason.trim()) {
      setErrorMsg("A reason is required when reassigning a maintenance request.");
      return;
    }
    setErrorMsg(null);
    setAssigning(true);
    try {
      await maintenanceServiceClient.assignTechnician(
        activeRequest.id,
        selectedTechId,
        reason.trim() || undefined,
      );
      notify({
        tone: "success",
        title: isReassignment ? "Technician reassigned" : "Technician assigned",
        description: `${activeRequest.requestReference} updated successfully.`,
      });
      setActiveRequest(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["dashboard", "maintenance"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard", "assets"] }),
      ]);
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setErrorMsg(msg);
      notify({ tone: "destructive", title: "Assignment failed", description: msg });
    } finally {
      setAssigning(false);
    }
  };

  const technicianColumns: readonly DataTableColumn<TechnicianAvailability>[] = [
    {
      key: "name",
      header: "Technician",
      cell: (row) => (
        <div>
          <p className="font-medium">{row.fullName}</p>
          <p className="text-xs text-muted-foreground">
            {row.username}
            {row.email ? ` · ${row.email}` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "department",
      header: "Department",
      cell: (row) => row.departmentName ?? row.departmentCode ?? "—",
    },
    {
      key: "workload",
      header: "Active Workload",
      cell: (row) => (
        <span className="font-mono text-xs font-medium text-foreground">
          {row.activeWorkloadCount} open order(s)
        </span>
      ),
    },
    {
      key: "status",
      header: "Availability",
      cell: (row) => (
        <StatusBadge
          tone={row.available ? "success" : "danger"}
          label={row.available ? "AVAILABLE (ACTIVE)" : row.status}
        />
      ),
    },
  ];

  const requestColumns: readonly DataTableColumn<MaintenanceRequest>[] = [
    {
      key: "ref",
      header: "Reference",
      cell: (row) => (
        <div>
          <p className="font-mono text-xs font-medium text-[#04264A]">
            {row.requestReference}
          </p>
          <p className="text-xs text-muted-foreground">
            {row.assetTagSnapshot}
            {row.departmentCode ? ` · ${row.departmentCode}` : ""}
          </p>
          {row.reopenedFromRequestId ? (
            <p className="text-[11px] text-[#9A4802]">
              Reopened from #{row.reopenedFromRequestId}
            </p>
          ) : null}
        </div>
      ),
    },
    {
      key: "problem",
      header: "Reported Problem",
      cell: (row) => (
        <div className="max-w-xs">
          <p className="truncate text-xs">{row.problemDescription}</p>
          <p className="text-[11px] text-muted-foreground">
            Submitted {formatTimestamp(row.requestDate)}
          </p>
        </div>
      ),
    },
    {
      key: "priority",
      header: "Priority",
      cell: (row) => <WorkflowStatusBadge status={row.priority} />,
    },
    {
      key: "status",
      header: "Status",
      cell: (row) => (
        <div className="flex flex-wrap gap-1">
          <WorkflowStatusBadge status={row.status} />
          {row.majorMaintenance ? (
            <WorkflowStatusBadge status="MAJOR_MAINTENANCE" />
          ) : null}
        </div>
      ),
    },
    {
      key: "technician",
      header: "Assigned Technician",
      cell: (row) =>
        row.assignedTechnicianSubjectId ? (
          <span className="text-xs font-medium">
            {techNameById.get(row.assignedTechnicianSubjectId) ??
              row.assignedTechnicianSubjectId}
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">Unassigned</span>
        ),
    },
    {
      key: "actions",
      header: "Actions",
      cell: (row) => (
        <div className="flex flex-wrap gap-1.5">
          {REASSIGNABLE.has(row.status) ? (
            <Button
              type="button"
              size="xs"
              onClick={() => openAssignDialog(row)}
            >
              <UserCheck className="size-3" aria-hidden="true" />
              <span>{row.assignedTechnicianSubjectId ? "Reassign" : "Assign"}</span>
            </Button>
          ) : null}
          <Link
            href={`/maintenance/orders/${row.id}`}
            className="inline-flex items-center gap-1 rounded-[20px] border bg-background px-2.5 py-1 text-xs font-medium hover:bg-accent"
          >
            <Eye className="size-3" aria-hidden="true" />
            <span>Inspect</span>
          </Link>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {errorMsg && !activeRequest ? (
        <FeedbackBanner
          tone="destructive"
          title="Maintenance coordination error"
          description={errorMsg}
        />
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Users className="size-4 text-[#04264A]" aria-hidden="true" />
            <span>Workshop Technician Availability &amp; Workload</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            columns={technicianColumns}
            data={technicians}
            rowKey={(row) => row.keycloakUserId}
            isLoading={techniciansQuery.isLoading}
            errorMessage={
              techniciansQuery.isError
                ? formatQueryError(techniciansQuery.error)
                : null
            }
            onRetry={() => void techniciansQuery.refetch()}
            emptyTitle="No technicians found"
            emptyDescription="Assign the WORKSHOP_TECHNICIAN role in User Role Assignments to enable assignment."
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="gap-3">
          <div>
            <CardTitle className="text-base">
              Submitted Maintenance Requests ({requestsQuery.data?.totalElements ?? 0})
            </CardTitle>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
            <Select
              value={statusFilter}
              onValueChange={(val) => {
                setStatusFilter(val as "ALL" | MaintenanceStatus);
                setPage(0);
              }}
            >
              <SelectTrigger aria-label="Filter by status">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Statuses</SelectItem>
                {STATUSES.map((st) => (
                  <SelectItem key={st} value={st}>
                    {st.replaceAll("_", " ")}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={priorityFilter}
              onValueChange={(val) => {
                setPriorityFilter(val as "ALL" | MaintenancePriority);
                setPage(0);
              }}
            >
              <SelectTrigger aria-label="Filter by priority">
                <SelectValue placeholder="Priority" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Priorities</SelectItem>
                {PRIORITIES.map((p) => (
                  <SelectItem key={p} value={p}>
                    {p}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={departmentFilter}
              onValueChange={(val) => {
                setDepartmentFilter(val ?? "ALL");
                setPage(0);
              }}
            >
              <SelectTrigger aria-label="Filter by department">
                <SelectValue placeholder="All Departments">
                  {(val: string | null) => {
                    if (!val || val === "ALL") return "All Departments";
                    const dept = departments.find((d) => String(d.id) === val);
                    return dept ? `${dept.code} — ${dept.name}` : "All Departments";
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
            <Input
              type="date"
              aria-label="Submitted from date"
              value={submittedFrom}
              onChange={(e) => {
                setSubmittedFrom(e.target.value);
                setPage(0);
              }}
            />
            <Input
              type="date"
              aria-label="Submitted to date"
              value={submittedTo}
              onChange={(e) => {
                setSubmittedTo(e.target.value);
                setPage(0);
              }}
            />
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <DataTable
            columns={requestColumns}
            data={requestsQuery.data?.content ?? []}
            rowKey={(row) => String(row.id)}
            isLoading={requestsQuery.isLoading}
            errorMessage={
              requestsQuery.isError ? formatQueryError(requestsQuery.error) : null
            }
            onRetry={() => void requestsQuery.refetch()}
            emptyTitle="No matching maintenance requests"
            emptyDescription="Adjust filters or wait for custodians to report equipment faults."
          />
          <Pagination
            page={page}
            pageSize={pageSize}
            totalPages={requestsQuery.data?.totalPages ?? 1}
            totalElements={requestsQuery.data?.totalElements ?? 0}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            itemLabel="requests"
            isLoading={requestsQuery.isFetching}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Laptop className="size-4 text-[#04264A]" aria-hidden="true" />
            <span>Software Installation Tasks ({softwareTasks.length})</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            columns={swTaskColumns}
            data={softwareTasks}
            rowKey={(row) => String(row.id)}
            isLoading={softwareTasksQuery.isLoading}
            errorMessage={
              softwareTasksQuery.isError
                ? formatQueryError(softwareTasksQuery.error)
                : null
            }
            onRetry={() => void softwareTasksQuery.refetch()}
            emptyTitle="No software installation tasks"
            emptyDescription="Approved software requests appear here for technician assignment."
          />
        </CardContent>
      </Card>

      <Dialog
        open={Boolean(activeSwTask)}
        onOpenChange={(open) => {
          if (!open) setActiveSwTask(null);
        }}
      >
        <DialogContent className="w-[calc(100vw-2rem)] overflow-x-hidden rounded-3xl sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {isSwReassignment ? "Reassign Technician" : "Assign Technician"} —{" "}
              {activeSwTask?.requestNumber}
            </DialogTitle>
            <DialogDescription>
              {activeSwTask?.productName} on {activeSwTask?.assetTag}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSwAssignSubmit} className="space-y-4">
            {swErrorMsg ? (
              <FeedbackBanner
                tone="destructive"
                title="Assignment error"
                description={swErrorMsg}
              />
            ) : null}
            <FormField
              htmlFor="admin-sw-tech-select"
              label="Active Workshop Technician"
              required
            >
              <Select
                value={swTechId}
                onValueChange={(v) => setSwTechId(v ?? "")}
              >
                <SelectTrigger
                  id="admin-sw-tech-select"
                  aria-label="Active Workshop Technician"
                >
                  <SelectValue placeholder="Select active technician...">
                    {(val: string | null) => {
                      const t = activeTechnicians.find(
                        (item) => item.keycloakUserId === val,
                      );
                      return t
                        ? `${t.fullName} (${t.activeWorkloadCount} open)`
                        : "Select active technician...";
                    }}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {activeTechnicians.filter(
                    (t) =>
                      t.keycloakUserId !==
                      activeSwTask?.assignedTechnicianSubjectId,
                  ).length === 0 ? (
                    <SelectItem value="__none__" disabled>
                      No other active WORKSHOP_TECHNICIAN accounts available
                    </SelectItem>
                  ) : (
                    activeTechnicians
                      .filter(
                        (t) =>
                          t.keycloakUserId !==
                          activeSwTask?.assignedTechnicianSubjectId,
                      )
                      .map((t) => (
                        <SelectItem
                          key={t.keycloakUserId}
                          value={t.keycloakUserId}
                        >
                          {t.fullName} ({t.username}) · {t.activeWorkloadCount}{" "}
                          open
                        </SelectItem>
                      ))
                  )}
                </SelectContent>
              </Select>
            </FormField>
            <FormField
              htmlFor="admin-sw-assign-reason"
              label={isSwReassignment ? "Reassignment Reason" : "Notes"}
              required={isSwReassignment}
            >
              <Textarea
                id="admin-sw-assign-reason"
                value={swReason}
                onChange={(e) => setSwReason(e.target.value)}
                placeholder={
                  isSwReassignment
                    ? "Reason for reassignment..."
                    : "Optional notes"
                }
                rows={2}
              />
            </FormField>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setActiveSwTask(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={swAssigning || !swTechId}>
                {swAssigning
                  ? "Saving..."
                  : isSwReassignment
                    ? "Confirm Reassignment"
                    : "Assign Technician"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(activeRequest)}
        onOpenChange={(open) => {
          if (!open) setActiveRequest(null);
        }}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {isReassignment ? "Reassign Technician" : "Assign Technician"} —{" "}
              {activeRequest?.requestReference}
            </DialogTitle>
            <DialogDescription>
              Asset {activeRequest?.assetTagSnapshot} · {activeRequest?.problemDescription}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAssignSubmit} className="space-y-4">
            {errorMsg ? (
              <FeedbackBanner
                tone="destructive"
                title="Assignment error"
                description={errorMsg}
              />
            ) : null}
            <FormField
              htmlFor="admin-tech-select"
              label="Active Workshop Technician"
              required
            >
              <Select
                value={selectedTechId}
                onValueChange={(v) => setSelectedTechId(v ?? "")}
              >
                <SelectTrigger id="admin-tech-select" aria-label="Active Workshop Technician">
                  <SelectValue placeholder="Select active technician...">
                    {(val: string | null) => {
                      const t = activeTechnicians.find(
                        (item) => item.keycloakUserId === val,
                      );
                      return t
                        ? `${t.fullName} (${t.activeWorkloadCount} open)`
                        : "Select active technician...";
                    }}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {activeTechnicians.filter(
                    (t) =>
                      t.keycloakUserId !==
                      activeRequest?.assignedTechnicianSubjectId,
                  ).length === 0 ? (
                    <SelectItem value="__none__" disabled>
                      No other active WORKSHOP_TECHNICIAN accounts available
                    </SelectItem>
                  ) : (
                    activeTechnicians
                      .filter(
                        (t) =>
                          t.keycloakUserId !==
                          activeRequest?.assignedTechnicianSubjectId,
                      )
                      .map((t) => (
                        <SelectItem
                          key={t.keycloakUserId}
                          value={t.keycloakUserId}
                        >
                          {t.fullName} ({t.username}) · {t.activeWorkloadCount}{" "}
                          open
                        </SelectItem>
                      ))
                  )}
                </SelectContent>
              </Select>
            </FormField>
            <FormField
              htmlFor="admin-assign-reason"
              label={isReassignment ? "Reassignment Reason" : "Assignment Notes"}
              required={isReassignment}
            >
              <Textarea
                id="admin-assign-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={
                  isReassignment
                    ? "Explain why this request is being reassigned..."
                    : "Optional coordination notes"
                }
                rows={2}
              />
            </FormField>
            {(historyQuery.data?.length ?? 0) > 0 ? (
              <div className="space-y-1.5 rounded-lg border bg-muted/30 p-3 text-xs">
                <p className="font-semibold text-foreground">
                  Assignment History
                </p>
                {historyQuery.data!.map((h) => (
                  <div key={h.id} className="border-t pt-1.5 first:border-t-0 first:pt-0">
                    <p className="font-medium">
                      {techNameById.get(h.assignedTechnicianSubjectId) ??
                        h.assignedTechnicianSubjectId}
                      {h.previousTechnicianSubjectId
                        ? ` (from ${techNameById.get(h.previousTechnicianSubjectId) ?? h.previousTechnicianSubjectId})`
                        : ""}
                    </p>
                    <p className="text-muted-foreground">
                      By {h.assignedBySubjectId} · {formatTimestamp(h.assignedAt)}
                      {h.reason ? ` — ${h.reason}` : ""}
                    </p>
                  </div>
                ))}
              </div>
            ) : null}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setActiveRequest(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={assigning || !selectedTechId}>
                {assigning
                  ? "Saving..."
                  : isReassignment
                    ? "Confirm Reassignment"
                    : "Assign Technician"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

