"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import type { AssetTransfer } from "@/entities/transfer/model/transfer.types";
import { useAuth } from "@/features/authentication/hooks/use-auth";
import { hasUserPermission } from "@/features/authentication/utils/roles";
import { resolveErrorMessage as formatQueryError } from "@/features/dashboards/shared/format-error";
import { assetServiceClient } from "@/services/asset-service";
import {
  DataTable,
  type DataTableColumn,
} from "@/shared/components/data-display/data-table";
import { FeedbackBanner } from "@/shared/components/feedback/feedback-banner";
import { ConfirmationDialog } from "@/shared/components/overlays/confirmation-dialog";
import {
  Pagination,
  paginateClientItems,
  usePagination,
} from "@/shared/components/pagination";
import { WorkflowStatusBadge } from "@/shared/components/workflow/status-helpers";
import { useTransfersQuery } from "@/shared/hooks/use-dashboard-queries";
import { useToast } from "@/shared/providers/ToastProvider";

export function TransferApprovalsWorkspace() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { notify } = useToast();
  const canDecide = hasUserPermission(user, "TRANSFER_APPROVE");

  const [notesById, setNotesById] = useState<Record<number, string>>({});
  const [busyId, setBusyId] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const pendingPagination = usePagination(10);
  const historyPagination = usePagination(10);

  const pendingQuery = useTransfersQuery({
    status: "PENDING_APPROVAL",
    page: pendingPagination.page,
    size: pendingPagination.size,
  });
  const historyQuery = useTransfersQuery({ page: 0, size: 50 });

  const decidedTransfers = (historyQuery.data?.content ?? []).filter(
    (tr) => tr.status !== "PENDING_APPROVAL",
  );
  const paginatedHistory = paginateClientItems(
    decidedTransfers,
    historyPagination.page,
    historyPagination.size,
  );

  const handleDecision = async (transfer: AssetTransfer, approved: boolean) => {
    if (transfer.status !== "PENDING_APPROVAL") {
      setErrorMsg(`Transfer #${transfer.id} is no longer pending approval.`);
      return;
    }
    const notes = (notesById[transfer.id] ?? "").trim();
    if (!approved && !notes) {
      setErrorMsg(
        `Decision notes are required when rejecting Transfer #${transfer.id}.`,
      );
      return;
    }

    setErrorMsg(null);
    setBusyId(transfer.id);
    try {
      const res = await assetServiceClient.decideTransfer(transfer.id, {
        approved,
        notes: notes || undefined,
      });
      notify({
        tone: approved ? "success" : "warning",
        title: approved
          ? `Transfer #${res.data.id} approved`
          : `Transfer #${res.data.id} rejected`,
        description: approved
          ? `${res.data.assetTag} ready for Asset Officer processing.`
          : `${res.data.assetTag} transfer rejected.`,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["dashboard", "transfers"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard", "assets"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard", "asset"] }),
      ]);
    } catch (err) {
      const msg = formatQueryError(err);
      setErrorMsg(msg);
      notify({
        tone: "destructive",
        title: "Transfer decision failed",
        description: msg,
      });
    } finally {
      setBusyId(null);
    }
  };

  const pendingColumns: readonly DataTableColumn<AssetTransfer>[] = [
    {
      key: "asset",
      header: "Transfer & Asset",
      cell: (row) => (
        <div>
          <p className="text-xs font-medium tabular-nums">
            {row.transferReference} · {row.assetTag}
          </p>
          <p className="text-xs text-muted-foreground">
            {row.fromDepartmentCode} → {row.toDepartmentCode}
          </p>
          <p className="font-mono text-[11px] text-muted-foreground">
            To custodian: {row.toCustodianSubjectId}
          </p>
        </div>
      ),
    },
    {
      key: "reason",
      header: "Justification & Requester",
      cell: (row) => (
        <div className="text-xs max-w-sm">
          <p className="text-foreground">{row.reason}</p>
          <p className="mt-1 font-mono text-[11px] text-muted-foreground">
            By: {row.requestedBySubjectId} ·{" "}
            {new Date(row.requestedAt).toLocaleString()}
          </p>
        </div>
      ),
    },
    {
      key: "decide",
      header: "Manager Decision",
      cell: (row) => {
        if (!canDecide) {
          return (
            <span className="text-xs text-muted-foreground">
              Requires AUTHORIZED_MANAGER
            </span>
          );
        }
        const isSelfRequest = user?.id === row.requestedBySubjectId;
        const busy = busyId === row.id;

        return (
          <div className="w-full space-y-2 sm:min-w-60">
            <Textarea
              rows={1}
              value={notesById[row.id] ?? ""}
              onChange={(e) =>
                setNotesById((p) => ({ ...p, [row.id]: e.target.value }))
              }
              placeholder="Approval remarks or mandatory rejection reason"
            />
            {isSelfRequest ? (
              <p className="text-[11px] text-warning">
                Self-approval blocked by backend policy for your own request.
              </p>
            ) : null}
            <div className="flex flex-wrap gap-1.5">
              <ConfirmationDialog
                title={`Approve Transfer ${row.transferReference} (${row.assetTag})?`}
                description={`Approving moves Transfer ${row.transferReference} to Asset Officer for physical handover processing.`}
                confirmLabel="Approve Transfer"
                onConfirm={() => void handleDecision(row, true)}
                trigger={
                  <Button type="button" size="xs" disabled={busy || isSelfRequest}>
                    <CheckCircle2 className="size-3.5" aria-hidden="true" />
                    <span>{busy ? "Submitting..." : "Approve"}</span>
                  </Button>
                }
              />
              <ConfirmationDialog
                title={`Reject Transfer ${row.transferReference}?`}
                description="Rejection closes this transfer request without changing department custody. Ensure decision notes are entered."
                confirmLabel="Reject Transfer"
                destructive
                onConfirm={() => void handleDecision(row, false)}
                trigger={
                  <Button
                    type="button"
                    size="xs"
                    variant="destructive"
                    disabled={busy || isSelfRequest}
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

  const historyColumns: readonly DataTableColumn<AssetTransfer>[] = [
    {
      key: "asset",
      header: "Transfer",
      cell: (row) => (
        <span className="text-xs font-medium tabular-nums">
          {row.transferReference} · {row.assetTag} ({row.fromDepartmentCode} → {row.toDepartmentCode})
        </span>
      ),
    },
    {
      key: "status",
      header: "Outcome",
      cell: (row) => <WorkflowStatusBadge status={row.status} />,
    },
    {
      key: "decided",
      header: "Decision Detail",
      cell: (row) => (
        <div className="text-xs">
          <p>{row.decisionNotes ?? "No notes"}</p>
          <p className="font-mono text-[11px] text-muted-foreground">
            {row.decidedBySubjectId ?? "—"}{" "}
            {row.decidedAt ? `· ${new Date(row.decidedAt).toLocaleString()}` : ""}
          </p>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {errorMsg ? (
        <FeedbackBanner
          tone="destructive"
          title="Transfer decision failed"
          description={errorMsg}
        />
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Pending Transfer Approvals ({pendingQuery.data?.totalElements ?? 0})
          </CardTitle>
          <CardDescription>
            Approved transfers hand off to the Asset Officer for processing.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <DataTable
            columns={pendingColumns}
            data={pendingQuery.data?.content ?? []}
            rowKey={(row) => String(row.id)}
            isLoading={pendingQuery.isLoading}
            errorMessage={
              pendingQuery.isError ? formatQueryError(pendingQuery.error) : null
            }
            onRetry={() => void pendingQuery.refetch()}
            emptyTitle="No pending transfer approvals"
            emptyDescription="Submitted departmental transfers (from Asset Officer Transfers or Department Custodian Requests after assignment confirmation) appear here for manager authorization."
          />
          <Pagination
            page={pendingPagination.page}
            pageSize={pendingPagination.size}
            totalPages={pendingQuery.data?.totalPages ?? 0}
            totalElements={pendingQuery.data?.totalElements ?? 0}
            onPageChange={pendingPagination.setPage}
            onPageSizeChange={pendingPagination.setSize}
            itemLabel="pending transfers"
            isLoading={pendingQuery.isFetching}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recent Transfer Decision History</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <DataTable
            columns={historyColumns}
            data={paginatedHistory.items}
            rowKey={(row) => `hist-${row.id}`}
            isLoading={historyQuery.isLoading}
            errorMessage={
              historyQuery.isError ? formatQueryError(historyQuery.error) : null
            }
            onRetry={() => void historyQuery.refetch()}
            emptyTitle="No prior transfer decisions"
            emptyDescription="Decided transfers will appear here."
          />
          <Pagination
            page={paginatedHistory.page}
            pageSize={paginatedHistory.size}
            totalPages={paginatedHistory.totalPages}
            totalElements={paginatedHistory.totalElements}
            onPageChange={historyPagination.setPage}
            onPageSizeChange={historyPagination.setSize}
            itemLabel="transfer decisions"
            isLoading={historyQuery.isFetching}
          />
        </CardContent>
      </Card>
    </div>
  );
}