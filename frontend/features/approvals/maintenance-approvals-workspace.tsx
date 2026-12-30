"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Eye, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import type { MaintenanceApproval } from "@/entities/approval/model/approval.types";
import { useAuth } from "@/features/authentication/hooks/use-auth";
import { hasUserPermission } from "@/features/authentication/utils/roles";
import { resolveErrorMessage as formatQueryError } from "@/features/dashboards/shared/format-error";
import { maintenanceServiceClient } from "@/services/maintenance-service";
import {
  DataTable,
  type DataTableColumn,
} from "@/shared/components/data-display/data-table";
import { FeedbackBanner } from "@/shared/components/feedback/feedback-banner";
import { ConfirmationDialog } from "@/shared/components/overlays/confirmation-dialog";
import {
  Pagination,
  usePagination,
} from "@/shared/components/pagination";
import { WorkflowStatusBadge } from "@/shared/components/workflow/status-helpers";
import { usePendingMaintenanceApprovalsQuery } from "@/shared/hooks/use-dashboard-queries";
import { useToast } from "@/shared/providers/ToastProvider";

export function MaintenanceApprovalsWorkspace() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { notify } = useToast();
  const canDecide = hasUserPermission(user, "MAINTENANCE_APPROVE");

  const [selectedApproval, setSelectedApproval] =
    useState<MaintenanceApproval | null>(null);
  const [remarksById, setRemarksById] = useState<Record<number, string>>({});
  const [busyId, setBusyId] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const { page, size: pageSize, setPage, setSize: setPageSize } = usePagination(10);

  const pendingQuery = usePendingMaintenanceApprovalsQuery({
    page,
    size: pageSize,
  });

  const inspectedRequestId = selectedApproval?.maintenanceRequestId ?? 0;
  const reqDetailQuery = useQuery({
    queryKey: ["dashboard", "maintenance", "request", inspectedRequestId],
    queryFn: async () =>
      (await maintenanceServiceClient.getRequest(inspectedRequestId)).data,
    enabled: inspectedRequestId > 0,
  });
  const inspectionsQuery = useQuery({
    queryKey: [
      "dashboard",
      "maintenance",
      "request",
      inspectedRequestId,
      "inspections",
    ],
    queryFn: async () =>
      (await maintenanceServiceClient.listInspections(inspectedRequestId)).data,
    enabled: inspectedRequestId > 0,
  });
  const diagnosesQuery = useQuery({
    queryKey: [
      "dashboard",
      "maintenance",
      "request",
      inspectedRequestId,
      "diagnoses",
    ],
    queryFn: async () =>
      (await maintenanceServiceClient.listDiagnoses(inspectedRequestId)).data,
    enabled: inspectedRequestId > 0,
  });
  const workRecordsQuery = useQuery({
    queryKey: [
      "dashboard",
      "maintenance",
      "request",
      inspectedRequestId,
      "work-records",
    ],
    queryFn: async () =>
      (await maintenanceServiceClient.listWorkRecords(inspectedRequestId)).data,
    enabled: inspectedRequestId > 0,
  });
  const materialsQuery = useQuery({
    queryKey: [
      "dashboard",
      "maintenance",
      "request",
      inspectedRequestId,
      "materials",
    ],
    queryFn: async () =>
      (await maintenanceServiceClient.listMaterials(inspectedRequestId)).data,
    enabled: inspectedRequestId > 0,
  });

  const handleDecision = async (
    approval: MaintenanceApproval,
    approve: boolean,
  ) => {
    if (approval.approvalStatus !== "PENDING") {
      setErrorMsg(`Approval #${approval.id} has already been finalized.`);
      return;
    }
    const remarks = (remarksById[approval.id] ?? "").trim();
    if (!approve && !remarks) {
      setErrorMsg(
        `Rejection remarks are required for Maintenance Approval #${approval.id}.`,
      );
      return;
    }

    setErrorMsg(null);
    setBusyId(approval.id);
    try {
      const res = approve
        ? await maintenanceServiceClient.approve(
            approval.id,
            remarks || undefined,
          )
        : await maintenanceServiceClient.reject(approval.id, remarks);
      setSelectedApproval(null);
      notify({
        tone: approve ? "success" : "warning",
        title: approve
          ? `Major maintenance #${res.data.maintenanceRequestId} approved`
          : `Major maintenance #${res.data.maintenanceRequestId} rejected`,
        description: approve
          ? "Workshop Technician can now log repair work and complete the order."
          : "Workshop Technician notified of rejection.",
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["dashboard", "maintenance"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard", "asset"] }),
      ]);
    } catch (err) {
      const msg = formatQueryError(err);
      setErrorMsg(msg);
      notify({
        tone: "destructive",
        title: "Maintenance approval decision failed",
        description: msg,
      });
    } finally {
      setBusyId(null);
    }
  };

  const columns: readonly DataTableColumn<MaintenanceApproval>[] = [
    {
      key: "id",
      header: "Asset & Ticket",
      cell: (row) => (
        <div className="space-y-0.5 text-xs">
          <p className="font-medium text-[#04264A] tabular-nums">
            {row.requestReference ?? `Request #${row.maintenanceRequestId}`}
            {row.assetTagSnapshot ? ` · ${row.assetTagSnapshot}` : ""}
          </p>
          <p className="max-w-xs truncate text-foreground">
            {row.problemDescription ?? `Approval #${row.id}`}
          </p>
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            {row.priority ? <WorkflowStatusBadge status={row.priority} /> : null}
            <span className="font-mono text-[11px] text-muted-foreground">
              Approval #{row.id}
            </span>
          </div>
        </div>
      ),
    },
    {
      key: "remarks",
      header: "Diagnosis, Replacement & Cost",
      cell: (row) => (
        <div className="max-w-sm space-y-1 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            {row.repairClassification ? (
              <WorkflowStatusBadge status={row.repairClassification} />
            ) : null}
          </div>
          <p className="font-medium text-foreground">
            {row.faultDescription ?? row.approvalRemarks ?? "No diagnosis summary"}
          </p>
          {row.replacementDetails ? (
            <p className="text-foreground">
              Replacement: {row.replacementDetails}
            </p>
          ) : row.recommendedAction ? (
            <p className="text-muted-foreground">
              Recommended: {row.recommendedAction}
            </p>
          ) : null}
          <p className="text-muted-foreground">
            {row.estimatedCost != null && row.estimatedCost > 0
              ? `Est. cost: ${row.estimatedCost.toLocaleString()} · `
              : ""}
            {row.totalMaterialCost != null && row.totalMaterialCost > 0
              ? `Recorded material cost: ${row.totalMaterialCost.toLocaleString()} · `
              : ""}
            Requested {new Date(row.requestedAt).toLocaleString()}
          </p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (row) => <WorkflowStatusBadge status={row.approvalStatus} />,
    },
    {
      key: "actions",
      header: "Review & Decide",
      cell: (row) => {
        if (!canDecide) {
          return (
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={() => setSelectedApproval(row)}
            >
              <Eye className="size-3.5" aria-hidden="true" />
              <span>Inspect Diagnosis</span>
            </Button>
          );
        }
        const isSelf = user?.id === row.requestedBySubjectId;
        const busy = busyId === row.id;

        return (
          <div className="w-full space-y-2 sm:min-w-60">
            <Textarea
              rows={1}
              value={remarksById[row.id] ?? ""}
              onChange={(e) =>
                setRemarksById((p) => ({ ...p, [row.id]: e.target.value }))
              }
              placeholder="Approval remarks or mandatory rejection reason"
            />
            {isSelf ? (
              <p className="text-[11px] text-warning">
                Self-approval blocked by backend policy.
              </p>
            ) : null}
            <div className="flex flex-wrap gap-1.5">
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={() => setSelectedApproval(row)}
              >
                <Eye className="size-3.5" aria-hidden="true" />
                <span>Diagnosis</span>
              </Button>
              <ConfirmationDialog
                title={`Approve Major Repair for Request #${row.maintenanceRequestId}?`}
                description="Approving clears the repair gate so the Workshop Technician can proceed with internal work."
                confirmLabel="Approve Repair"
                onConfirm={() => void handleDecision(row, true)}
                trigger={
                  <Button type="button" size="xs" disabled={busy || isSelf}>
                    <CheckCircle2 className="size-3.5" aria-hidden="true" />
                    <span>Approve</span>
                  </Button>
                }
              />
              <ConfirmationDialog
                title={`Reject Major Repair for Request #${row.maintenanceRequestId}?`}
                description="Ensure rejection remarks explaining the decision are entered."
                confirmLabel="Reject"
                destructive
                onConfirm={() => void handleDecision(row, false)}
                trigger={
                  <Button
                    type="button"
                    size="xs"
                    variant="destructive"
                    disabled={busy || isSelf}
                  >
                    <XCircle className="size-3.5" aria-hidden="true" />
                    <span>Reject</span>
                  </Button>
                }
              />
            </div>
          </div>
        );
      },
    },
  ];

  const pendingCount = pendingQuery.data?.totalElements ?? 0;

  return (
    <div className="space-y-6">
      {errorMsg ? (
        <FeedbackBanner
          tone="destructive"
          title="Maintenance approval error"
          description={errorMsg}
        />
      ) : null}

      {pendingCount > 0 ? (
        <FeedbackBanner
          tone="warning"
          title={`${pendingCount} major repair approval${pendingCount === 1 ? "" : "s"} awaiting your decision`}
          description="Workshop Technicians automatically routed these major repairs here after completing diagnosis. Review the asset, fault diagnosis, recommended repair, cost, and evidence below before approving or rejecting."
        />
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Pending Major Maintenance Approvals ({pendingCount})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <DataTable
            columns={columns}
            data={pendingQuery.data?.content ?? []}
            rowKey={(row) => String(row.id)}
            isLoading={pendingQuery.isLoading}
            errorMessage={
              pendingQuery.isError ? formatQueryError(pendingQuery.error) : null
            }
            onRetry={() => void pendingQuery.refetch()}
            emptyTitle="No pending major maintenance approvals"
            emptyDescription="Major repair approvals appear here automatically when a Workshop Technician records a diagnosis marked as major repair required."
          />
          <Pagination
            page={page}
            pageSize={pageSize}
            totalPages={pendingQuery.data?.totalPages ?? 0}
            totalElements={pendingQuery.data?.totalElements ?? 0}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            itemLabel="maintenance approvals"
            isLoading={pendingQuery.isFetching}
          />
        </CardContent>
      </Card>

      {selectedApproval ? (
        <Card className="border-primary/40">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base">
                  Supporting Diagnosis · Request #{selectedApproval.maintenanceRequestId}
                </CardTitle>
                <CardDescription>
                  {reqDetailQuery.data
                    ? `${reqDetailQuery.data.requestReference} · Asset ${reqDetailQuery.data.assetTagSnapshot} — ${reqDetailQuery.data.problemDescription}`
                    : "Loading request metadata..."}
                </CardDescription>
              </div>
              {reqDetailQuery.data ? (
                <Link
                  href={`/maintenance/orders/${reqDetailQuery.data.id}`}
                  className="text-xs font-medium text-primary hover:underline"
                >
                  Open Work Order
                </Link>
              ) : null}
            </div>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-lg border p-3">
                <p className="text-muted-foreground">Asset</p>
                <p className="mt-1 font-medium tabular-nums">
                  {selectedApproval.assetTagSnapshot ?? reqDetailQuery.data?.assetTagSnapshot ?? "—"}
                </p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-muted-foreground">Priority</p>
                <p className="mt-1 font-semibold">
                  {selectedApproval.priority ?? reqDetailQuery.data?.priority ?? "—"}
                </p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-muted-foreground">Submitted By</p>
                <p className="mt-1 break-all font-mono">
                  {selectedApproval.requestedBySubjectId}
                </p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-muted-foreground">Recorded Material / Labor Cost</p>
                <p className="mt-1 font-medium tabular-nums">
                  {(
                    (selectedApproval.totalMaterialCost ??
                      reqDetailQuery.data?.totalMaterialCost ??
                      0) +
                    (workRecordsQuery.data ?? []).reduce(
                      (sum, w) => sum + (w.laborCost ?? 0),
                      0,
                    )
                  ).toLocaleString()}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <p className="font-semibold text-foreground">Diagnosis &amp; Recommended Repair</p>
              {(diagnosesQuery.data ?? []).length === 0 ? (
                <p className="text-muted-foreground">
                  No fault diagnoses recorded yet on this request.
                </p>
              ) : (
                diagnosesQuery.data?.map((d) => (
                  <div key={d.id} className="rounded-lg border p-3">
                    <p className="font-semibold text-foreground">
                      Fault: {d.faultDescription}
                    </p>
                    <p className="mt-1 text-muted-foreground">
                      Root cause: {d.rootCause ?? "—"} · Recommended:{" "}
                      {d.recommendedAction ?? "—"}
                    </p>
                  </div>
                ))
              )}
            </div>

            <div className="space-y-2">
              <p className="font-semibold text-foreground">Supporting Inspection Evidence</p>
              {(inspectionsQuery.data ?? []).length === 0 ? (
                <p className="text-muted-foreground">
                  No inspection records attached yet.
                </p>
              ) : (
                inspectionsQuery.data?.map((insp) => (
                  <div key={insp.id} className="rounded-lg border p-3">
                    <p className="font-medium text-foreground">{insp.findings}</p>
                    <p className="mt-1 text-muted-foreground">
                      {insp.conditionAssessment
                        ? `Condition: ${insp.conditionAssessment} · `
                        : ""}
                      {insp.recommendation ?? "No recommendation"}
                    </p>
                  </div>
                ))
              )}
            </div>

            {(materialsQuery.data ?? []).length > 0 ? (
              <div className="space-y-2">
                <p className="font-semibold text-foreground">Materials / Spare Parts</p>
                {materialsQuery.data?.map((m) => (
                  <div key={m.id} className="flex flex-wrap justify-between gap-2 rounded-lg border p-3">
                    <span>
                      {m.partCode} — {m.partName}
                    </span>
                    <span className="font-mono">
                      {m.quantityUsed} {m.unitOfMeasure}
                      {m.unitCostAtUsage != null
                        ? ` · ${(m.quantityUsed * m.unitCostAtUsage).toLocaleString()}`
                        : ""}
                    </span>
                  </div>
                ))}
              </div>
            ) : null}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}