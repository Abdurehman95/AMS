"use client";

import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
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
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { AssetCondition } from "@/entities/asset/model/asset.types";
import type { AssetAssignment } from "@/entities/assignment/model/assignment.types";
import type { AssetTransfer } from "@/entities/transfer/model/transfer.types";
import { useAuth } from "@/features/authentication/hooks/use-auth";
import { formatQueryError, resolveErrorMessage } from "@/features/dashboards/shared/format-error";
import { assetServiceClient } from "@/services/asset-service";
import { itamOpsServiceClient } from "@/services/itam-ops-service";
import {
  DataTable,
  type DataTableColumn,
} from "@/shared/components/data-display/data-table";
import { FeedbackBanner } from "@/shared/components/feedback/feedback-banner";
import { FormField } from "@/shared/components/forms/form-field";
import { ConfirmationDialog } from "@/shared/components/overlays/confirmation-dialog";
import {
  Pagination,
  paginateClientItems,
  usePagination,
} from "@/shared/components/pagination";
import { WorkflowStatusBadge } from "@/shared/components/workflow/status-helpers";
import {
  useMyAssignmentHistoryQuery,
  useMyPendingAssignmentsQuery,
  useTransfersQuery,
} from "@/shared/hooks/use-dashboard-queries";
import { useToast } from "@/shared/providers/ToastProvider";

export function CustodianReceiptsWorkspace() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { notify } = useToast();

  const [busyAssignmentId, setBusyAssignmentId] = useState<number | null>(null);
  const [busyTransferId, setBusyTransferId] = useState<number | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<AssetTransfer | null>(null);
  const [receiptRemarks, setReceiptRemarks] = useState("");
  const [confirmedLocationId, setConfirmedLocationId] = useState("");
  const [observedCondition, setObservedCondition] = useState<string>("");
  const [problemTarget, setProblemTarget] = useState<AssetTransfer | null>(null);
  const [problemReason, setProblemReason] = useState("");
  const [lookupTransferId, setLookupTransferId] = useState("");
  const [lookedUpTransfer, setLookedUpTransfer] =
    useState<AssetTransfer | null>(null);
  const [lookingUp, setLookingUp] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const assignPagination = usePagination(10);
  const transferPagination = usePagination(10);
  const historyPagination = usePagination(10);

  const pendingAssignmentsQuery = useMyPendingAssignmentsQuery();
  const assignmentHistoryQuery = useMyAssignmentHistoryQuery({
    page: historyPagination.page,
    size: historyPagination.size,
  });
  const myTransfersQuery = useTransfersQuery({
    page: 0,
    size: 50,
  });
  const locationsQuery = useQuery({
    queryKey: ["itam-ops", "locations", "transfer-receipt"],
    queryFn: async () =>
      (await itamOpsServiceClient.listLocations({ active: true, page: 0, size: 100 })).data,
  });
  const activeLocations = (locationsQuery.data?.content ?? []).filter((l) => l.active);

  const paginatedAssignments = paginateClientItems(
    (pendingAssignmentsQuery.data ?? []).filter((a) => !a.transferRequestId),
    assignPagination.page,
    assignPagination.size,
  );

  const processedTransfers = (myTransfersQuery.data?.content ?? []).filter(
    (t) => t.status === "AWAITING_RECEIPT" || t.status === "PROCESSED",
  );
  const paginatedTransfers = paginateClientItems(
    processedTransfers,
    transferPagination.page,
    transferPagination.size,
  );

  const handleConfirmAssignment = async (assignment: AssetAssignment) => {
    setErrorMsg(null);
    setBusyAssignmentId(assignment.id);
    try {
      const res = await assetServiceClient.confirmAssignment(assignment.id);
      notify({
        tone: "success",
        title: "Custody confirmed",
        description: `${res.data.assetTag} assignment is now ACTIVE under your custody.`,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["dashboard", "assignments"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard", "assets"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard", "asset"] }),
      ]);
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setErrorMsg(msg);
      notify({
        tone: "destructive",
        title: "Confirmation failed",
        description: msg,
      });
    } finally {
      setBusyAssignmentId(null);
    }
  };

  const handleConfirmTransferReceipt = async (
    transfer: AssetTransfer,
    opts?: {
      receiptRemarks?: string;
      confirmedLocationId?: number;
      observedCondition?: string;
    },
  ) => {
    setErrorMsg(null);
    setBusyTransferId(transfer.id);
    try {
      const res = await assetServiceClient.confirmTransferReceipt(
        transfer.id,
        opts,
      );
      if (lookedUpTransfer?.id === transfer.id) {
        setLookedUpTransfer(res.data);
      }
      setConfirmTarget(null);
      setReceiptRemarks("");
      setConfirmedLocationId("");
      setObservedCondition("");
      notify({
        tone: "success",
        title: "Transfer receipt confirmed",
        description: `Transfer ${res.data.transferReference} (${res.data.assetTag}) marked RECEIVED and custody activated.`,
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
        title: "Transfer confirmation failed",
        description: msg,
      });
    } finally {
      setBusyTransferId(null);
    }
  };

  const handleReportProblem = async (event: FormEvent) => {
    event.preventDefault();
    if (!problemTarget || !problemReason.trim()) {
      setErrorMsg("Describe the handover problem.");
      return;
    }
    setErrorMsg(null);
    setBusyTransferId(problemTarget.id);
    try {
      const res = await assetServiceClient.reportTransferProblem(
        problemTarget.id,
        problemReason.trim(),
      );
      if (lookedUpTransfer?.id === problemTarget.id) {
        setLookedUpTransfer(res.data);
      }
      setProblemTarget(null);
      setProblemReason("");
      notify({
        tone: "warning",
        title: `Problem reported on ${res.data.transferReference}`,
        description: "Asset Officer notified to investigate before handover closes.",
      });
      await queryClient.invalidateQueries({ queryKey: ["dashboard", "transfers"] });
    } catch (err) {
      setErrorMsg(resolveErrorMessage(err));
    } finally {
      setBusyTransferId(null);
    }
  };

  const handleLookupTransfer = async (event: FormEvent) => {
    event.preventDefault();
    const numericId = Number.parseInt(lookupTransferId.trim(), 10);
    if (!Number.isFinite(numericId) || numericId <= 0) {
      setErrorMsg("Enter a valid numeric Transfer ID.");
      return;
    }
    setErrorMsg(null);
    setLookingUp(true);
    try {
      const res = await assetServiceClient.getTransfer(numericId);
      setLookedUpTransfer(res.data);
    } catch (err) {
      setLookedUpTransfer(null);
      setErrorMsg(formatQueryError(err));
    } finally {
      setLookingUp(false);
    }
  };

  const assignmentColumns: readonly DataTableColumn<AssetAssignment>[] = [
    {
      key: "asset",
      header: "Asset",
      cell: (row) => (
        <div>
          <p className="text-xs font-medium tabular-nums">{row.assetTag}</p>
          <p className="text-xs text-muted-foreground">{row.assetName}</p>
        </div>
      ),
    },
    {
      key: "dept",
      header: "Department",
      cell: (row) => (
        <span className="text-xs">
          {row.departmentCode} — {row.departmentName}
        </span>
      ),
    },
    {
      key: "assigned",
      header: "Assigned By / Date",
      cell: (row) => (
        <div className="text-xs">
          <p className="font-mono">{row.assignedBy}</p>
          <p className="text-muted-foreground">
            {new Date(row.assignedAt).toLocaleString()}
          </p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (row) => <WorkflowStatusBadge status={row.status} />,
    },
    {
      key: "action",
      header: "Action",
      cell: (row) => (
        <ConfirmationDialog
          title={`Confirm physical receipt of ${row.assetTag}?`}
          description="Confirming custody activates accountability for this asset under your department."
          confirmLabel="Confirm Receipt"
          onConfirm={() => void handleConfirmAssignment(row)}
          trigger={
            <Button
              type="button"
              size="xs"
              disabled={busyAssignmentId === row.id}
            >
              <CheckCircle2 className="size-3.5" aria-hidden="true" />
              <span>
                {busyAssignmentId === row.id
                  ? "Confirming..."
                  : "Confirm Receipt"}
              </span>
            </Button>
          }
        />
      ),
    },
  ];

  const transferColumns: readonly DataTableColumn<AssetTransfer>[] = [
    {
      key: "id",
      header: "Transfer",
      cell: (row) => (
        <div>
          <p className="text-xs font-medium tabular-nums">
            {row.transferReference} · {row.assetTag}
          </p>
          <p className="text-xs text-muted-foreground">
            {row.fromDepartmentCode} → {row.toDepartmentCode}
          </p>
        </div>
      ),
    },
    {
      key: "to",
      header: "Destination Custodian",
      cell: (row) => (
        <span className="font-mono text-xs">{row.toCustodianSubjectId}</span>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (row) => <WorkflowStatusBadge status={row.status} />,
    },
    {
      key: "action",
      header: "Receipt Action",
      cell: (row) =>
        (row.status === "AWAITING_RECEIPT" || row.status === "PROCESSED") &&
        user?.id &&
        row.toCustodianSubjectId === user.id ? (
          <div className="flex flex-wrap gap-1.5">
            <Button
              type="button"
              size="xs"
              disabled={busyTransferId === row.id}
              onClick={() => {
                setConfirmTarget(row);
                setReceiptRemarks("");
                setConfirmedLocationId("");
                setObservedCondition("");
                setErrorMsg(null);
              }}
            >
              <CheckCircle2 className="size-3.5" aria-hidden="true" />
              <span>
                {busyTransferId === row.id ? "Confirming..." : "Confirm Receipt"}
              </span>
            </Button>
            <Button
              type="button"
              size="xs"
              variant="outline"
              disabled={busyTransferId === row.id}
              onClick={() => {
                setProblemTarget(row);
                setProblemReason("");
                setErrorMsg(null);
              }}
            >
              <AlertTriangle className="size-3.5" aria-hidden="true" />
              <span>Report Problem</span>
            </Button>
          </div>
        ) : (
          <span className="text-xs text-muted-foreground">
            {row.status === "AWAITING_RECEIPT" || row.status === "PROCESSED"
              ? "Assigned to destination custodian"
              : "Completed / pending prior step"}
          </span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      {errorMsg ? (
        <FeedbackBanner
          tone="destructive"
          title="Receipt confirmation error"
          description={errorMsg}
        />
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Pending Assignment Confirmations
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <DataTable
            columns={assignmentColumns}
            data={paginatedAssignments.items}
            rowKey={(row) => String(row.id)}
            isLoading={pendingAssignmentsQuery.isLoading}
            errorMessage={
              pendingAssignmentsQuery.isError
                ? formatQueryError(pendingAssignmentsQuery.error)
                : null
            }
            onRetry={() => void pendingAssignmentsQuery.refetch()}
            emptyTitle="No assignments awaiting confirmation"
            emptyDescription="When an Asset Officer assigns an asset or processes a transfer to you, confirm receipt here."
          />
          <Pagination
            page={paginatedAssignments.page}
            pageSize={paginatedAssignments.size}
            totalPages={paginatedAssignments.totalPages}
            totalElements={paginatedAssignments.totalElements}
            onPageChange={assignPagination.setPage}
            onPageSizeChange={assignPagination.setSize}
            itemLabel="pending assignments"
            isLoading={pendingAssignmentsQuery.isFetching}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Incoming Transfers Awaiting Receipt
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <form
            onSubmit={handleLookupTransfer}
            className="flex flex-wrap items-end gap-3"
          >
            <FormField
              htmlFor="lookup-transfer-id"
              label="Transfer ID"
              className="w-full min-w-0 sm:w-auto sm:min-w-52"
            >
              <Input
                id="lookup-transfer-id"
                type="number"
                min={1}
                value={lookupTransferId}
                onChange={(e) => setLookupTransferId(e.target.value)}
                placeholder="e.g. 12"
              />
            </FormField>
            <Button type="submit" variant="outline" disabled={lookingUp}>
              <Search className="size-4" aria-hidden="true" />
              <span>{lookingUp ? "Searching..." : "Lookup Transfer"}</span>
            </Button>
          </form>

          {lookedUpTransfer ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 text-xs">
              <div>
                <p className="font-medium tabular-nums">
                  Transfer {lookedUpTransfer.transferReference} · {lookedUpTransfer.assetTag}
                </p>
                <p className="text-muted-foreground">
                  {lookedUpTransfer.fromDepartmentCode} →{" "}
                  {lookedUpTransfer.toDepartmentCode} · Dest custodian:{" "}
                  <span className="font-mono">
                    {lookedUpTransfer.toCustodianSubjectId}
                  </span>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <WorkflowStatusBadge status={lookedUpTransfer.status} />
                {(lookedUpTransfer.status === "AWAITING_RECEIPT" ||
                  lookedUpTransfer.status === "PROCESSED") &&
                lookedUpTransfer.toCustodianSubjectId === user?.id ? (
                  <Button
                    type="button"
                    size="xs"
                    disabled={busyTransferId === lookedUpTransfer.id}
                    onClick={() => {
                      setConfirmTarget(lookedUpTransfer);
                      setReceiptRemarks("");
                      setConfirmedLocationId("");
                      setObservedCondition("");
                    }}
                  >
                    <CheckCircle2 className="size-3.5" aria-hidden="true" />
                    <span>Confirm Receipt</span>
                  </Button>
                ) : null}
              </div>
            </div>
          ) : null}

          <DataTable
            columns={transferColumns}
            data={paginatedTransfers.items}
            rowKey={(row) => String(row.id)}
            isLoading={myTransfersQuery.isLoading}
            errorMessage={
              myTransfersQuery.isError
                ? formatQueryError(myTransfersQuery.error)
                : null
            }
            onRetry={() => void myTransfersQuery.refetch()}
            emptyTitle="No incoming transfers awaiting receipt"
            emptyDescription="Processed incoming transfers addressed to you appear here."
          />
          <Pagination
            page={paginatedTransfers.page}
            pageSize={paginatedTransfers.size}
            totalPages={paginatedTransfers.totalPages}
            totalElements={paginatedTransfers.totalElements}
            onPageChange={transferPagination.setPage}
            onPageSizeChange={transferPagination.setSize}
            itemLabel="transfers"
            isLoading={myTransfersQuery.isFetching}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            My Custody Assignment History
          </CardTitle>
          <CardDescription>
            Confirmed, active, pending, and ended asset custody records for your account.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <DataTable
            columns={assignmentColumns.slice(0, 4)}
            data={assignmentHistoryQuery.data?.content ?? []}
            rowKey={(row) => String(row.id)}
            isLoading={assignmentHistoryQuery.isLoading}
            errorMessage={
              assignmentHistoryQuery.isError
                ? formatQueryError(assignmentHistoryQuery.error)
                : null
            }
            onRetry={() => void assignmentHistoryQuery.refetch()}
            emptyTitle="No custody assignment records"
            emptyDescription="Your asset custody assignments will appear here."
          />
          <Pagination
            page={historyPagination.page}
            pageSize={historyPagination.size}
            totalPages={assignmentHistoryQuery.data?.totalPages ?? 0}
            totalElements={assignmentHistoryQuery.data?.totalElements ?? 0}
            onPageChange={historyPagination.setPage}
            onPageSizeChange={historyPagination.setSize}
            itemLabel="assignments"
            isLoading={assignmentHistoryQuery.isFetching}
          />
        </CardContent>
      </Card>

      <Dialog
        open={Boolean(confirmTarget)}
        onOpenChange={(open) => !open && setConfirmTarget(null)}
      >
        <DialogContent className="w-[calc(100vw-2rem)] overflow-x-hidden rounded-3xl sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              Confirm Physical Receipt — {confirmTarget?.transferReference}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 text-xs">
            <div className="rounded-lg border p-3">
              <p className="font-medium tabular-nums">{confirmTarget?.assetTag}</p>
              <p className="text-muted-foreground">
                From {confirmTarget?.fromDepartmentCode} to {confirmTarget?.toDepartmentCode}
                {confirmTarget?.previousLocationSnapshot
                  ? ` · Current location: ${confirmTarget.previousLocationSnapshot}`
                  : ""}
              </p>
            </div>
            <FormField htmlFor="tr-loc-select" label="Confirmed Physical Location (Optional)">
              <Select
                value={confirmedLocationId}
                onValueChange={(v) => setConfirmedLocationId(v ?? "")}
              >
                <SelectTrigger id="tr-loc-select">
                  <SelectValue placeholder="Keep current location">
                    {(val: string | null) => {
                      const loc = activeLocations.find((l) => String(l.id) === val);
                      return loc ? `${loc.name} (${loc.code})` : "Keep current location";
                    }}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {activeLocations.map((loc) => (
                    <SelectItem key={loc.id} value={String(loc.id)}>
                      {loc.name} ({loc.code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
            <FormField htmlFor="tr-cond-select" label="Observed Condition (Optional)">
              <Select
                value={observedCondition}
                onValueChange={(v) => setObservedCondition(v ?? "")}
              >
                <SelectTrigger id="tr-cond-select">
                  <SelectValue placeholder="Select condition">
                    {(val: string | null) => val || "Select condition"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {(["NEW", "GOOD", "FAIR", "POOR", "DAMAGED"] as AssetCondition[]).map(
                    (c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ),
                  )}
                </SelectContent>
              </Select>
            </FormField>
            <FormField htmlFor="tr-receipt-remarks" label="Receipt Remarks (Optional)">
              <Textarea
                id="tr-receipt-remarks"
                rows={2}
                value={receiptRemarks}
                onChange={(e) => setReceiptRemarks(e.target.value)}
                placeholder="Notes upon physical handover"
              />
            </FormField>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmTarget(null)}>
              Cancel
            </Button>
            <Button
              disabled={Boolean(busyTransferId)}
              onClick={() =>
                confirmTarget &&
                void handleConfirmTransferReceipt(confirmTarget, {
                  receiptRemarks: receiptRemarks.trim() || undefined,
                  confirmedLocationId: confirmedLocationId
                    ? Number(confirmedLocationId)
                    : undefined,
                  observedCondition: observedCondition || undefined,
                })
              }
            >
              <CheckCircle2 className="size-4" aria-hidden="true" />
              <span>Confirm Receipt</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(problemTarget)}
        onOpenChange={(open) => !open && setProblemTarget(null)}
      >
        <DialogContent className="w-[calc(100vw-2rem)] overflow-x-hidden rounded-3xl sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              Report Handover Problem — {problemTarget?.transferReference}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleReportProblem} className="space-y-4">
            <FormField htmlFor="tr-problem-reason" label="Problem Description" required>
              <Textarea
                id="tr-problem-reason"
                rows={3}
                value={problemReason}
                onChange={(e) => setProblemReason(e.target.value)}
                placeholder="Describe damage, missing accessories, or why handover cannot complete..."
                required
              />
            </FormField>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setProblemTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="destructive" disabled={Boolean(busyTransferId)}>
                Submit Problem
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}