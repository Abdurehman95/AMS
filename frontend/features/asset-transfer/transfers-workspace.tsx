"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ArrowLeftRight, PlayCircle, XCircle } from "lucide-react";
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { AssetAssignment } from "@/entities/assignment/model/assignment.types";
import type {
  AssetTransfer,
  TransferStatus,
} from "@/entities/transfer/model/transfer.types";
import { useAuth } from "@/features/authentication/hooks/use-auth";
import { hasUserPermission } from "@/features/authentication/utils/roles";
import { formatQueryError, resolveErrorMessage } from "@/features/dashboards/shared/format-error";
import { assetServiceClient } from "@/services/asset-service";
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
import { WorkflowStepper } from "@/shared/components/workflow/workflow-stepper";
import {
  useAssetsQuery,
  useAssignmentsQuery,
  useDepartmentCustodiansQuery,
  useDepartmentsQuery,
  useTransfersQuery,
} from "@/shared/hooks/use-dashboard-queries";
import { useToast } from "@/shared/providers/ToastProvider";

export function TransfersWorkspace() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { notify } = useToast();
  const canSubmit = hasUserPermission(user, "TRANSFER_SUBMIT");
  const canProcess = hasUserPermission(user, "TRANSFER_PROCESS");

  const [statusFilter, setStatusFilter] = useState<"ALL" | TransferStatus>(
    "ALL",
  );
  const { page, size: pageSize, setPage, setSize: setPageSize } = usePagination(10);
  const [selectedAssetId, setSelectedAssetId] = useState("");
  const [toDepartmentId, setToDepartmentId] = useState("");
  const [toCustodianSubjectId, setToCustodianSubjectId] = useState("");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [processingId, setProcessingId] = useState<number | null>(null);
  const [cancelTarget, setCancelTarget] = useState<AssetTransfer | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [inspectedTransfer, setInspectedTransfer] =
    useState<AssetTransfer | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const historyQuery = useQuery({
    queryKey: ["dashboard", "transfers", "history", inspectedTransfer?.id ?? 0],
    enabled: Boolean(inspectedTransfer),
    queryFn: async () =>
      (await assetServiceClient.getTransferHistory(inspectedTransfer!.id)).data,
  });

  const transfersQuery = useTransfersQuery({
    status: statusFilter === "ALL" ? undefined : statusFilter,
    page,
    size: pageSize,
  });
  const assignedAssetsQuery = useAssetsQuery({
    status: "ASSIGNED",
    page: 0,
    size: 100,
  });
  const activeAssignmentsQuery = useAssignmentsQuery({
    status: "ACTIVE",
    page: 0,
    size: 100,
  });
  const pendingAssignmentsQuery = useAssignmentsQuery({
    status: "PENDING_CONFIRMATION",
    page: 0,
    size: 100,
  });
  const openTransfersQuery = useTransfersQuery({
    page: 0,
    size: 100,
  });
  const departmentsQuery = useDepartmentsQuery({
    active: true,
    page: 0,
    size: 100,
  });
  const toDeptCustodiansQuery = useDepartmentCustodiansQuery(
    toDepartmentId ? Number(toDepartmentId) : null,
    true,
    Boolean(toDepartmentId),
  );

  const openTransferAssetIds = useMemo(
    () =>
      new Set(
        (openTransfersQuery.data?.content ?? [])
          .filter(
            (t) =>
              t.status === "PENDING_APPROVAL" ||
              t.status === "APPROVED" ||
              t.status === "AWAITING_RECEIPT" ||
              t.status === "PROCESSED",
          )
          .map((t) => t.assetId),
      ),
    [openTransfersQuery.data],
  );
  const activeAssignmentByAssetId = useMemo(() => {
    const map = new Map<number, AssetAssignment>();
    for (const asg of activeAssignmentsQuery.data?.content ?? []) {
      map.set(asg.assetId, asg);
    }
    return map;
  }, [activeAssignmentsQuery.data]);
  const assignedAssets = useMemo(
    () =>
      (assignedAssetsQuery.data?.content ?? []).filter(
        (a) =>
          activeAssignmentByAssetId.has(a.id) && !openTransferAssetIds.has(a.id),
      ),
    [activeAssignmentByAssetId, assignedAssetsQuery.data, openTransferAssetIds],
  );
  const pendingConfirmCount = pendingAssignmentsQuery.data?.totalElements ?? 0;
  const selectedAssignedAsset = useMemo(
    () => assignedAssets.find((a) => String(a.id) === selectedAssetId) ?? null,
    [assignedAssets, selectedAssetId],
  );
  const assetsLoading =
    assignedAssetsQuery.isLoading || activeAssignmentsQuery.isLoading;
  const activeDepartments = (departmentsQuery.data?.content ?? []).filter(
    (d) => d.active,
  );
  const toDeptCustodians = useMemo(
    () => (toDeptCustodiansQuery.data ?? []).filter((c) => c.active),
    [toDeptCustodiansQuery.data],
  );

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedAssetId || !toDepartmentId || !toCustodianSubjectId.trim() || !reason.trim()) {
      setErrorMsg("All transfer fields are required.");
      return;
    }
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await assetServiceClient.submitTransfer({
        assetId: Number(selectedAssetId),
        toDepartmentId: Number(toDepartmentId),
        toCustodianSubjectId: toCustodianSubjectId.trim(),
        reason: reason.trim(),
      });
      setInspectedTransfer(res.data);
      setSelectedAssetId("");
      setToCustodianSubjectId("");
      setReason("");
      notify({
        tone: "success",
        title: "Transfer request submitted",
        description: `Transfer #${res.data.id} for ${res.data.assetTag} sent to Authorized Manager for approval.`,
      });
      await queryClient.invalidateQueries({ queryKey: ["dashboard", "transfers"] });
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setErrorMsg(msg);
      notify({
        tone: "destructive",
        title: "Transfer submission failed",
        description: msg,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleProcess = async (transfer: AssetTransfer) => {
    setErrorMsg(null);
    setProcessingId(transfer.id);
    try {
      const res = await assetServiceClient.processTransfer(transfer.id);
      setInspectedTransfer(res.data);
      notify({
        tone: "success",
        title: "Transfer prepared — awaiting receipt",
        description: `Transfer ${res.data.transferReference} moved to AWAITING RECEIPT. Previous custodian remains ACTIVE and physical location unchanged until confirmation.`,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["dashboard", "transfers"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard", "assets"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard", "asset"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard", "assignments"] }),
      ]);
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setErrorMsg(msg);
      notify({
        tone: "destructive",
        title: "Transfer processing failed",
        description: msg,
      });
    } finally {
      setProcessingId(null);
    }
  };

  const handleCancel = async (event: FormEvent) => {
    event.preventDefault();
    if (!cancelTarget || !cancelReason.trim()) {
      setErrorMsg("Enter a cancellation reason.");
      return;
    }
    setErrorMsg(null);
    setCancelling(true);
    try {
      const res = await assetServiceClient.cancelTransfer(
        cancelTarget.id,
        cancelReason.trim(),
      );
      if (inspectedTransfer?.id === cancelTarget.id) {
        setInspectedTransfer(res.data);
      }
      setCancelTarget(null);
      setCancelReason("");
      notify({
        tone: "warning",
        title: `Transfer ${res.data.transferReference} cancelled`,
        description: "Previous active assignment and original location preserved.",
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["dashboard", "transfers"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard", "assignments"] }),
      ]);
    } catch (err) {
      setErrorMsg(resolveErrorMessage(err));
    } finally {
      setCancelling(false);
    }
  };

  const isAwaitingReceipt = (s: TransferStatus) =>
    s === "AWAITING_RECEIPT" || s === "PROCESSED";

  const columns: readonly DataTableColumn<AssetTransfer>[] = [
    {
      key: "asset",
      header: "Asset & Route",
      cell: (row) => (
        <div>
          <p className="text-xs font-medium tabular-nums">
            {row.transferReference} · {row.assetTag}
          </p>
          <p className="text-xs text-muted-foreground">
            {row.fromDepartmentCode} → {row.toDepartmentCode} (to {row.toCustodianSubjectId})
          </p>
          {row.problemReportReason ? (
            <p className="mt-1 flex items-center gap-1 text-[11px] font-medium text-destructive">
              <AlertTriangle className="size-3" aria-hidden="true" />
              <span>Problem: {row.problemReportReason}</span>
            </p>
          ) : null}
        </div>
      ),
    },
    {
      key: "reason",
      header: "Reason",
      cell: (row) => <p className="text-xs max-w-xs truncate">{row.reason}</p>,
    },
    {
      key: "status",
      header: "Status & Next Step",
      cell: (row) => (
        <div className="space-y-1 text-xs">
          <WorkflowStatusBadge status={row.status} />
          <p className="text-muted-foreground">
            {row.status === "PENDING_APPROVAL"
              ? "Next: Authorized Manager approval"
              : row.status === "APPROVED"
                ? "Next: Asset Officer processing"
                : isAwaitingReceipt(row.status)
                  ? "Next: Destination custodian confirms receipt"
                  : row.status === "CANCELLED"
                    ? row.cancellationReason ?? "Cancelled"
                    : row.decisionNotes ?? "Finalized"}
          </p>
        </div>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      cell: (row) => (
        <div className="flex flex-wrap gap-1.5">
          {canProcess && row.status === "APPROVED" ? (
            <Button
              type="button"
              size="xs"
              disabled={processingId === row.id}
              onClick={() => void handleProcess(row)}
            >
              <PlayCircle className="size-3.5" aria-hidden="true" />
              <span>
                {processingId === row.id ? "Processing..." : "Process Transfer"}
              </span>
            </Button>
          ) : null}
          {canProcess &&
          (row.status === "PENDING_APPROVAL" ||
            row.status === "APPROVED" ||
            isAwaitingReceipt(row.status)) ? (
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={() => {
                setCancelTarget(row);
                setCancelReason("");
                setErrorMsg(null);
              }}
            >
              <XCircle className="size-3.5" aria-hidden="true" />
              <span>Cancel</span>
            </Button>
          ) : null}
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={() => setInspectedTransfer(row)}
          >
            Timeline
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {errorMsg ? (
        <FeedbackBanner
          tone="destructive"
          title="Transfer workflow error"
          description={errorMsg}
        />
      ) : null}

      {inspectedTransfer ? (
        <div className="space-y-3">
          <WorkflowStepper
            title={`Transfer ${inspectedTransfer.transferReference} · ${inspectedTransfer.assetTag}`}
            reference={`${inspectedTransfer.fromDepartmentCode} → ${inspectedTransfer.toDepartmentCode}`}
            currentStatusLabel={inspectedTransfer.status}
            nextStepSummary={
              inspectedTransfer.status === "PENDING_APPROVAL"
                ? "Authorized Manager must approve or reject in Manager Approvals."
                : inspectedTransfer.status === "APPROVED"
                  ? "Asset Officer processes to prepare a pending assignment (previous assignment stays ACTIVE)."
                  : isAwaitingReceipt(inspectedTransfer.status)
                    ? `Destination Custodian (${inspectedTransfer.toCustodianSubjectId}) confirms physical receipt of ${inspectedTransfer.transferReference}.`
                    : inspectedTransfer.status === "REJECTED"
                      ? `Rejected: ${inspectedTransfer.decisionNotes ?? "No reason recorded"}`
                      : inspectedTransfer.status === "CANCELLED"
                        ? `Cancelled: ${inspectedTransfer.cancellationReason ?? "No reason recorded"}`
                        : "Transfer completed and new custody confirmed."
            }
            steps={[
              {
                key: "submit",
                label: "Transfer Submitted",
                actor: "ASSET_OFFICER / CUSTODIAN",
                state: "completed",
                timestamp: inspectedTransfer.requestedAt,
              },
              {
                key: "approve",
                label: "Manager Approval",
                actor: "AUTHORIZED_MANAGER",
                state:
                  inspectedTransfer.status === "PENDING_APPROVAL"
                    ? "current"
                    : inspectedTransfer.status === "REJECTED"
                      ? "rejected"
                      : "completed",
                timestamp: inspectedTransfer.decidedAt,
                detail: inspectedTransfer.decisionNotes,
              },
              {
                key: "process",
                label: "Officer Processing",
                actor: "ASSET_OFFICER",
                state:
                  inspectedTransfer.status === "APPROVED"
                    ? "current"
                    : isAwaitingReceipt(inspectedTransfer.status) ||
                        inspectedTransfer.status === "RECEIVED"
                      ? "completed"
                      : inspectedTransfer.status === "CANCELLED"
                        ? "rejected"
                        : "upcoming",
                timestamp: inspectedTransfer.processedAt,
              },
              {
                key: "receive",
                label: "Custodian Receipt",
                actor: "DEPARTMENT_CUSTODIAN",
                state: isAwaitingReceipt(inspectedTransfer.status)
                  ? "current"
                  : inspectedTransfer.status === "RECEIVED"
                    ? "completed"
                    : inspectedTransfer.status === "CANCELLED"
                      ? "rejected"
                      : "upcoming",
                timestamp: inspectedTransfer.receivedAt,
                detail: inspectedTransfer.confirmedLocationName ?? undefined,
              },
            ]}
          />
          {(historyQuery.data?.length ?? 0) > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Transfer Audit History</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                {historyQuery.data!.map((h) => (
                  <div
                    key={h.id}
                    className="flex flex-wrap justify-between gap-2 border-b pb-1.5 last:border-b-0 last:pb-0"
                  >
                    <div>
                      <p className="font-medium">{h.action.replaceAll("_", " ")}</p>
                      {h.remarks ? (
                        <p className="text-muted-foreground">{h.remarks}</p>
                      ) : null}
                    </div>
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {new Date(h.occurredAt).toLocaleString()}
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : null}
        </div>
      ) : null}

      {canSubmit ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ArrowLeftRight className="size-4 text-primary" aria-hidden="true" />
              <span>Submit Departmental Asset Transfer</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {!assetsLoading && assignedAssets.length === 0 ? (
              <div className="space-y-2.5">
                <FeedbackBanner
                  tone="warning"
                  title="No assets with ACTIVE custody ready to transfer"
                  description={
                    pendingConfirmCount > 0
                      ? `${pendingConfirmCount} asset assignment(s) are still PENDING_CONFIRMATION. The assigned Department Custodian must confirm receipt before a transfer request can be submitted.`
                      : (assignedAssetsQuery.data?.content?.length ?? 0) > 0
                        ? "All currently assigned assets already have an open transfer request in progress."
                        : "No fixed assets are currently ASSIGNED with confirmed custody. Register and assign an asset first."
                  }
                />
                <div className="flex flex-wrap gap-2">
                  <Link
                    href="/assets/assignments"
                    className="inline-flex items-center rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                  >
                    Go to Assignments
                  </Link>
                  <Link
                    href="/assets/registration"
                    className="inline-flex items-center rounded-md border bg-background px-3 py-1.5 text-xs font-medium hover:bg-accent"
                  >
                    Qualify &amp; Register Assets
                  </Link>
                </div>
              </div>
            ) : null}
            <form onSubmit={handleSubmit} className="grid gap-4 md:grid-cols-2">
              <FormField htmlFor="tr-asset" label="Assigned Asset" required>
                <Select
                  value={selectedAssetId}
                  onValueChange={(v) => v && setSelectedAssetId(v)}
                  disabled={assignedAssets.length === 0}
                >
                  <SelectTrigger id="tr-asset">
                    <SelectValue
                      placeholder={
                        assetsLoading
                          ? "Loading assigned assets..."
                          : assignedAssets.length === 0
                            ? "No confirmed ASSIGNED assets found"
                            : "Select assigned asset"
                      }
                    >
                      {(val: string | null) => {
                        const match = assignedAssets.find(
                          (a) => String(a.id) === val,
                        );
                        if (match) {
                          return `${match.assetTag} — ${match.name} (${match.currentDepartmentCode ?? "Assigned"})`;
                        }
                        return assetsLoading
                          ? "Loading assigned assets..."
                          : assignedAssets.length === 0
                            ? "No confirmed ASSIGNED assets found"
                            : "Select assigned asset";
                      }}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {assignedAssets.length === 0 ? (
                      <SelectItem value="__none__" disabled>
                        No ACTIVE assigned assets available for transfer
                      </SelectItem>
                    ) : (
                      assignedAssets.map((a) => (
                        <SelectItem key={a.id} value={String(a.id)}>
                          {a.assetTag} — {a.name} ({a.currentDepartmentCode ?? "Assigned"})
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              </FormField>

              <FormField htmlFor="tr-dept" label="Destination Department" required>
                <Select
                  value={toDepartmentId}
                  onValueChange={(v) => {
                    if (v) {
                      setToDepartmentId(v);
                      setToCustodianSubjectId("");
                    }
                  }}
                >
                  <SelectTrigger id="tr-dept">
                    <SelectValue placeholder="Select destination department">
                      {(val: string | null) => {
                        const match = activeDepartments.find(
                          (d) => String(d.id) === val,
                        );
                        return match
                          ? `${match.code} — ${match.name}`
                          : "Select destination department";
                      }}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {activeDepartments
                      .filter(
                        (d) =>
                          !selectedAssignedAsset?.currentDepartmentId ||
                          d.id !== selectedAssignedAsset.currentDepartmentId,
                      )
                      .map((d) => (
                        <SelectItem key={d.id} value={String(d.id)}>
                          {d.code} — {d.name}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </FormField>

              <div className="md:col-span-2">
                <FormField
                  htmlFor="tr-custodian"
                  label="Destination Custodian"
                  required
                  helperText={
                    toDepartmentId
                      ? "Showing active custodians associated with the destination department."
                      : "Select a destination department first to load its eligible custodians."
                  }
                >
                  <Select
                    value={toCustodianSubjectId}
                    onValueChange={(v) => v && setToCustodianSubjectId(v)}
                    disabled={!toDepartmentId || toDeptCustodiansQuery.isLoading}
                  >
                    <SelectTrigger id="tr-custodian">
                      <SelectValue
                        placeholder={
                          !toDepartmentId
                            ? "Select destination department first..."
                            : toDeptCustodiansQuery.isLoading
                              ? "Loading custodians..."
                              : toDeptCustodians.length === 0
                                ? "No active custodians in destination department"
                                : "Select destination custodian"
                        }
                      >
                        {(val: string | null) => {
                          const match = toDeptCustodians.find(
                            (c) => c.keycloakUserId === val,
                          );
                          if (match) {
                            return `${match.fullName} (${match.employeeCode}) — ${match.activeAssignedAssetCount} active asset(s)`;
                          }
                          if (!toDepartmentId) {
                            return "Select destination department first...";
                          }
                          if (toDeptCustodiansQuery.isLoading) {
                            return "Loading custodians...";
                          }
                          return toDeptCustodians.length === 0
                            ? "No active custodians in destination department"
                            : "Select destination custodian";
                        }}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {toDeptCustodians.length === 0 ? (
                        <SelectItem value="__none__" disabled>
                          No active custodians associated with this department
                        </SelectItem>
                      ) : (
                        toDeptCustodians.map((c) => (
                          <SelectItem
                            key={c.keycloakUserId}
                            value={c.keycloakUserId}
                          >
                            {c.fullName} ({c.employeeCode}) —{" "}
                            {c.activeAssignedAssetCount} active asset(s)
                          </SelectItem>
                        ))
                      )}
                    </SelectContent>
                  </Select>
                </FormField>
              </div>

              <FormField
                htmlFor="tr-reason"
                label="Transfer Justification"
                required
                className="md:col-span-2"
              >
                <Textarea
                  id="tr-reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  rows={2}
                  placeholder="Business reason for departmental transfer"
                  required
                />
              </FormField>

              <div>
                <Button type="submit" disabled={submitting || assignedAssets.length === 0}>
                  {submitting ? "Submitting..." : "Submit"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">Transfer Requests</CardTitle>
          </div>
          <Select
            value={statusFilter}
            onValueChange={(v) => {
              setStatusFilter(v as "ALL" | TransferStatus);
              setPage(0);
            }}
          >
            <SelectTrigger className="w-full sm:w-52">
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
              <SelectItem value="PENDING_APPROVAL">PENDING APPROVAL</SelectItem>
              <SelectItem value="APPROVED">APPROVED</SelectItem>
              <SelectItem value="AWAITING_RECEIPT">AWAITING RECEIPT</SelectItem>
              <SelectItem value="RECEIVED">RECEIVED</SelectItem>
              <SelectItem value="REJECTED">REJECTED</SelectItem>
              <SelectItem value="CANCELLED">CANCELLED</SelectItem>
            </SelectContent>
          </Select>
        </CardHeader>
        <CardContent className="space-y-4">
          <DataTable
            columns={columns}
            data={transfersQuery.data?.content ?? []}
            rowKey={(row) => String(row.id)}
            isLoading={transfersQuery.isLoading}
            errorMessage={
              transfersQuery.isError ? formatQueryError(transfersQuery.error) : null
            }
            onRetry={() => void transfersQuery.refetch()}
            emptyTitle="No transfer requests found"
            emptyDescription="Submit a departmental transfer request above."
          />
          <Pagination
            page={page}
            pageSize={pageSize}
            totalPages={transfersQuery.data?.totalPages ?? 0}
            totalElements={transfersQuery.data?.totalElements ?? 0}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            itemLabel="transfers"
            isLoading={transfersQuery.isFetching}
          />
        </CardContent>
      </Card>

      <Dialog
        open={Boolean(cancelTarget)}
        onOpenChange={(open) => !open && setCancelTarget(null)}
      >
        <DialogContent className="w-[calc(100vw-2rem)] overflow-x-hidden rounded-3xl sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              Cancel Transfer {cancelTarget?.transferReference}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCancel} className="space-y-4">
            <FormField htmlFor="tr-cancel-reason" label="Cancellation Reason" required>
              <Textarea
                id="tr-cancel-reason"
                rows={3}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Explain why this transfer is being cancelled..."
                required
              />
            </FormField>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCancelTarget(null)}
              >
                Close
              </Button>
              <Button type="submit" variant="destructive" disabled={cancelling}>
                {cancelling ? "Cancelling..." : "Confirm Cancel"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}