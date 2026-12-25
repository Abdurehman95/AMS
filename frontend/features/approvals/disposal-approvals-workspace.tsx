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
import type { DisposalRequest } from "@/entities/disposal/model/disposal.types";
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
import {
  useDisposalRequestsQuery,
  usePendingDisposalApprovalsQuery,
} from "@/shared/hooks/use-dashboard-queries";
import { useToast } from "@/shared/providers/ToastProvider";

export function DisposalApprovalsWorkspace() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { notify } = useToast();
  const canDecide = hasUserPermission(user, "DISPOSAL_APPROVE");

  const [notesById, setNotesById] = useState<Record<number, string>>({});
  const [busyId, setBusyId] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const pendingPagination = usePagination(10);
  const historyPagination = usePagination(10);

  const pendingQuery = usePendingDisposalApprovalsQuery({
    page: pendingPagination.page,
    size: pendingPagination.size,
  });
  const allDisposalsQuery = useDisposalRequestsQuery({ page: 0, size: 50 });

  const history = (allDisposalsQuery.data?.content ?? []).filter(
    (d) => d.status !== "PENDING_APPROVAL" && d.status !== "DRAFT",
  );
  const paginatedHistory = paginateClientItems(
    history,
    historyPagination.page,
    historyPagination.size,
  );

  const handleDecision = async (req: DisposalRequest, approve: boolean) => {
    if (req.status !== "PENDING_APPROVAL") {
      setErrorMsg(`Disposal request #${req.id} is no longer pending approval.`);
      return;
    }
    const notes = (notesById[req.id] ?? "").trim();
    if (!approve && !notes) {
      setErrorMsg(`Rejection notes are required for Disposal #${req.id}.`);
      return;
    }

    setErrorMsg(null);
    setBusyId(req.id);
    try {
      const res = approve
        ? await assetServiceClient.approveDisposal(req.id, notes || undefined)
        : await assetServiceClient.rejectDisposal(req.id, notes);
      notify({
        tone: approve ? "success" : "warning",
        title: approve
          ? `Disposal #${res.data.id} approved`
          : `Disposal #${res.data.id} rejected`,
        description: approve
          ? `${res.data.assetTag} ready for Asset Officer disposal completion.`
          : `${res.data.assetTag} restored to pool status.`,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["dashboard", "disposals"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard", "assets"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard", "asset"] }),
      ]);
    } catch (err) {
      const msg = formatQueryError(err);
      setErrorMsg(msg);
      notify({
        tone: "destructive",
        title: "Disposal decision failed",
        description: msg,
      });
    } finally {
      setBusyId(null);
    }
  };

  const pendingColumns: readonly DataTableColumn<DisposalRequest>[] = [
    {
      key: "asset",
      header: "Asset & Request",
      cell: (row) => (
        <div>
          <p className="font-mono text-xs font-semibold">
            #{row.id} · {row.assetTag}
          </p>
          <p className="text-xs text-muted-foreground">{row.assetName}</p>
          <p className="font-mono text-[11px] text-muted-foreground">
            Requested date: {row.requestedDate}
          </p>
        </div>
      ),
    },
    {
      key: "reason",
      header: "Reason & Requester",
      cell: (row) => (
        <div className="text-xs max-w-sm">
          <p>{row.reason}</p>
          <p className="mt-1 font-mono text-[11px] text-muted-foreground">
            By: {row.requestedBySubjectId}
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
        const isSelf = user?.id === row.requestedBySubjectId;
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
            {isSelf ? (
              <p className="text-[11px] text-warning">
                Self-approval blocked by backend policy for your own request.
              </p>
            ) : null}
            <div className="flex flex-wrap gap-1.5">
              <ConfirmationDialog
                title={`Approve Disposal #${row.id} (${row.assetTag})?`}
                description="Approving authorizes the Asset Officer to complete disposal and transition the asset to DISPOSED."
                confirmLabel="Approve Disposal"
                onConfirm={() => void handleDecision(row, true)}
                trigger={
                  <Button type="button" size="xs" disabled={busy || isSelf}>
                    <CheckCircle2 className="size-3.5" aria-hidden="true" />
                    <span>Approve</span>
                  </Button>
                }
              />
              <ConfirmationDialog
                title={`Reject Disposal #${row.id}?`}
                description="Rejecting returns the asset from PENDING_DISPOSAL back to ASSIGNED or AVAILABLE."
                confirmLabel="Reject Disposal"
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

  const historyColumns: readonly DataTableColumn<DisposalRequest>[] = [
    {
      key: "asset",
      header: "Disposal Request",
      cell: (row) => (
        <span className="font-mono text-xs font-semibold">
          #{row.id} · {row.assetTag} — {row.assetName}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (row) => <WorkflowStatusBadge status={row.status} />,
    },
    {
      key: "notes",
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
          title="Disposal decision failed"
          description={errorMsg}
        />
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Pending Disposal Approvals ({pendingQuery.data?.totalElements ?? 0})
          </CardTitle>
          <CardDescription>
            Inspect disposal details and reason before approving or rejecting.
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
            emptyTitle="No pending disposal approvals"
            emptyDescription="Disposal requests submitted by an Asset Officer from Asset Disposals (with 'Submit immediately' or submitted from Draft) appear here for manager review."
          />
          <Pagination
            page={pendingPagination.page}
            pageSize={pendingPagination.size}
            totalPages={pendingQuery.data?.totalPages ?? 0}
            totalElements={pendingQuery.data?.totalElements ?? 0}
            onPageChange={pendingPagination.setPage}
            onPageSizeChange={pendingPagination.setSize}
            itemLabel="pending disposals"
            isLoading={pendingQuery.isFetching}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recent Disposal Decisions</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <DataTable
            columns={historyColumns}
            data={paginatedHistory.items}
            rowKey={(row) => `hist-${row.id}`}
            isLoading={allDisposalsQuery.isLoading}
            errorMessage={
              allDisposalsQuery.isError
                ? formatQueryError(allDisposalsQuery.error)
                : null
            }
            onRetry={() => void allDisposalsQuery.refetch()}
            emptyTitle="No prior disposal decisions"
            emptyDescription="Approved, rejected, and completed disposal decisions appear here."
          />
          <Pagination
            page={paginatedHistory.page}
            pageSize={paginatedHistory.size}
            totalPages={paginatedHistory.totalPages}
            totalElements={paginatedHistory.totalElements}
            onPageChange={historyPagination.setPage}
            onPageSizeChange={historyPagination.setSize}
            itemLabel="disposal decisions"
            isLoading={allDisposalsQuery.isFetching}
          />
        </CardContent>
      </Card>
    </div>
  );
}