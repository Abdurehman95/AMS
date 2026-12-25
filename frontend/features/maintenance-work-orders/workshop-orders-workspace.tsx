"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Plus, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
} from "@/entities/maintenance/model/maintenance.types";
import { useAuth } from "@/features/authentication/hooks/use-auth";
import { hasUserPermission } from "@/features/authentication/utils/roles";
import { formatQueryError, resolveErrorMessage } from "@/features/dashboards/shared/format-error";
import { maintenanceServiceClient } from "@/services/maintenance-service";
import {
  DataTable,
  type DataTableColumn,
} from "@/shared/components/data-display/data-table";
import { FeedbackBanner } from "@/shared/components/feedback/feedback-banner";
import { FormField } from "@/shared/components/forms/form-field";
import {
  Pagination,
  usePagination,
} from "@/shared/components/pagination";
import { WorkflowStatusBadge } from "@/shared/components/workflow/status-helpers";
import {
  useAssetsQuery,
  useMaintenanceRequestsQuery,
} from "@/shared/hooks/use-dashboard-queries";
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

export function WorkshopOrdersWorkspace() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { notify } = useToast();
  const canCreateRequest = hasUserPermission(user, "MAINTENANCE_CREATE");

  const [statusFilter, setStatusFilter] = useState<"ALL" | MaintenanceStatus>(
    "ALL",
  );
  const [priorityFilter, setPriorityFilter] = useState<
    "ALL" | MaintenancePriority
  >("ALL");
  const [onlyMine, setOnlyMine] = useState(false);
  const { page, size: pageSize, setPage, setSize: setPageSize } = usePagination(10);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Create request form (Asset Officer / Custodian)
  const [assetId, setAssetId] = useState("");
  const [priority, setPriority] = useState<MaintenancePriority>("MEDIUM");
  const [majorMaintenance, setMajorMaintenance] = useState(false);
  const [problemDescription, setProblemDescription] = useState("");
  const [creating, setCreating] = useState(false);

  const requestsQuery = useMaintenanceRequestsQuery({
    status: statusFilter === "ALL" ? undefined : statusFilter,
    priority: priorityFilter === "ALL" ? undefined : priorityFilter,
    technician: onlyMine && user?.id ? user.id : undefined,
    page,
    size: pageSize,
  });

  const assetsQuery = useAssetsQuery(
    { page: 0, size: 100 },
    canCreateRequest,
  );
  const openRequestsQuery = useMaintenanceRequestsQuery(
    { page: 0, size: 100 },
    canCreateRequest,
  );
  const openMaintenanceAssetIds = new Set(
    (openRequestsQuery.data?.content ?? [])
      .filter((r) => r.status !== "COMPLETED" && r.status !== "CANCELLED")
      .map((r) => r.assetId),
  );
  const eligibleAssets = (assetsQuery.data?.content ?? []).filter(
    (a) =>
      (a.status === "REGISTERED" ||
        a.status === "AVAILABLE" ||
        a.status === "ASSIGNED") &&
      !openMaintenanceAssetIds.has(a.id),
  );

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault();
    if (!assetId || !problemDescription.trim()) {
      setErrorMsg("Select an asset and describe the maintenance issue.");
      return;
    }
    setErrorMsg(null);
    setCreating(true);
    try {
      const res = await maintenanceServiceClient.createRequest({
        assetId: Number(assetId),
        problemDescription: problemDescription.trim(),
        priority,
        majorMaintenance,
      });
      setAssetId("");
      setProblemDescription("");
      notify({
        tone: "success",
        title: `Request ${res.data.requestReference} created`,
        description: `Internal maintenance request created (${res.data.status}). Open it to assign a technician.`,
      });
      await queryClient.invalidateQueries({
        queryKey: ["dashboard", "maintenance", "requests"],
      });
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setErrorMsg(msg);
      notify({
        tone: "destructive",
        title: "Failed to create maintenance request",
        description: msg,
      });
    } finally {
      setCreating(false);
    }
  };

  const columns: readonly DataTableColumn<MaintenanceRequest>[] = [
    {
      key: "ref",
      header: "Work Order Ref",
      cell: (row) => (
        <div>
          <p className="font-mono text-xs font-semibold">
            {row.requestReference}
          </p>
          <p className="text-xs text-muted-foreground">
            Asset {row.assetTagSnapshot} (#{row.assetId})
          </p>
        </div>
      ),
    },
    {
      key: "problem",
      header: "Problem & Technician",
      cell: (row) => (
        <div className="max-w-sm">
          <p className="truncate text-xs font-medium">{row.problemDescription}</p>
          <p className="font-mono text-[11px] text-muted-foreground">
            Tech: {row.assignedTechnicianSubjectId ?? "Unassigned"}
            {row.majorMaintenance ? " · MAJOR REPAIR" : ""}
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
      header: "Workflow Stage",
      cell: (row) => {
        const nextHint =
          row.status === "REQUESTED"
            ? "Next: Asset Officer assigns technician"
            : row.status === "ASSIGNED"
              ? "Next: Technician inspects & diagnoses"
              : row.status === "INSPECTED"
                ? "Next: Technician records diagnosis"
                : row.status === "DIAGNOSED"
                  ? row.majorMaintenance
                    ? "Next: Submit for Manager Approval"
                    : "Next: Technician logs repair work"
                  : row.status === "PENDING_APPROVAL"
                    ? "Next: Authorized Manager decides"
                    : row.status === "APPROVED" || row.status === "IN_PROGRESS"
                      ? "Next: Log repair work & complete"
                      : null;
        return (
          <div className="space-y-1">
            <WorkflowStatusBadge status={row.status} />
            {nextHint ? (
              <p className="text-[11px] text-muted-foreground">{nextHint}</p>
            ) : null}
          </div>
        );
      },
    },
    {
      key: "action",
      header: "Workflow",
      cell: (row) => (
        <Link
          href={`/maintenance/${row.id}`}
          className="inline-flex items-center gap-1 rounded-md border bg-background px-2.5 py-1 text-xs font-medium hover:bg-accent"
        >
          <span>Manage Order</span>
          <ArrowRight className="size-3" aria-hidden="true" />
        </Link>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {errorMsg ? (
        <FeedbackBanner
          tone="destructive"
          title="Maintenance request error"
          description={errorMsg}
        />
      ) : null}

      {canCreateRequest ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Wrench className="size-4 text-primary" aria-hidden="true" />
              <span>Open Internal Maintenance Request</span>
            </CardTitle>
            <CardDescription>
              Log a maintenance request (`POST /api/v1/maintenance/requests`) for execution by internal workshop technicians only.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {!assetsQuery.isLoading && eligibleAssets.length === 0 ? (
              <FeedbackBanner
                tone="warning"
                title="No maintenance-eligible assets currently available"
                description="Assets must be REGISTERED, AVAILABLE, or ASSIGNED without an open maintenance order."
              />
            ) : null}
            <form onSubmit={handleCreate} className="grid gap-4 md:grid-cols-2">
              <FormField htmlFor="mw-asset" label="Eligible Asset" required>
                <Select
                  value={assetId}
                  onValueChange={(v) => v && setAssetId(v)}
                  disabled={eligibleAssets.length === 0}
                >
                  <SelectTrigger id="mw-asset">
                    <SelectValue
                      placeholder={
                        eligibleAssets.length === 0
                          ? "No eligible assets available"
                          : "Select asset"
                      }
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {eligibleAssets.length === 0 ? (
                      <SelectItem value="__none__" disabled>
                        No eligible assets without open maintenance
                      </SelectItem>
                    ) : (
                      eligibleAssets.map((a) => (
                        <SelectItem key={a.id} value={String(a.id)}>
                          {a.assetTag} — {a.name} ({a.status})
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              </FormField>

              <FormField htmlFor="mw-priority" label="Priority">
                <Select
                  value={priority}
                  onValueChange={(v) => setPriority(v as MaintenancePriority)}
                >
                  <SelectTrigger id="mw-priority">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PRIORITIES.map((p) => (
                      <SelectItem key={p} value={p}>
                        {p}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>

              <FormField
                htmlFor="mw-desc"
                label="Problem Description"
                required
                className="md:col-span-2"
              >
                <Textarea
                  id="mw-desc"
                  value={problemDescription}
                  onChange={(e) => setProblemDescription(e.target.value)}
                  rows={2}
                  required
                />
              </FormField>

              <label className="flex items-center gap-2 text-xs font-medium md:col-span-2">
                <input
                  type="checkbox"
                  checked={majorMaintenance}
                  onChange={(e) => setMajorMaintenance(e.target.checked)}
                />
                <span>Major maintenance (requires Authorized Manager approval)</span>
              </label>

              <div>
                <Button
                  type="submit"
                  disabled={creating || eligibleAssets.length === 0 || !assetId}
                >
                  <Plus className="size-4" aria-hidden="true" />
                  <span>{creating ? "Creating..." : "Create Request"}</span>
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader className="gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">
                Internal Workshop Requests & Work Orders
              </CardTitle>
              <CardDescription>
                Open any request to assign an internal technician, record inspections/diagnoses, log repair work, consume spare parts, or complete maintenance.
              </CardDescription>
            </div>
            {user?.id ? (
              <label className="flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs font-medium">
                <input
                  type="checkbox"
                  checked={onlyMine}
                  onChange={(e) => {
                    setOnlyMine(e.target.checked);
                    setPage(0);
                  }}
                />
                <span>Assigned to me</span>
              </label>
            ) : null}
          </div>

          <div className="flex flex-wrap gap-2">
            <Select
              value={statusFilter}
              onValueChange={(v) => {
                setStatusFilter(v as "ALL" | MaintenanceStatus);
                setPage(0);
              }}
            >
              <SelectTrigger className="w-full sm:w-52">
                <SelectValue />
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
              onValueChange={(v) => {
                setPriorityFilter(v as "ALL" | MaintenancePriority);
                setPage(0);
              }}
            >
              <SelectTrigger className="w-full sm:w-40">
                <SelectValue />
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
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <DataTable
            columns={columns}
            data={requestsQuery.data?.content ?? []}
            rowKey={(row) => String(row.id)}
            isLoading={requestsQuery.isLoading}
            errorMessage={
              requestsQuery.isError ? formatQueryError(requestsQuery.error) : null
            }
            onRetry={() => void requestsQuery.refetch()}
            emptyTitle="No internal maintenance requests found"
            emptyDescription="No workshop orders match the current filter."
          />
          <Pagination
            page={page}
            pageSize={pageSize}
            totalPages={requestsQuery.data?.totalPages ?? 0}
            totalElements={requestsQuery.data?.totalElements ?? 0}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            itemLabel="work orders"
            isLoading={requestsQuery.isFetching}
          />
        </CardContent>
      </Card>
    </div>
  );
}