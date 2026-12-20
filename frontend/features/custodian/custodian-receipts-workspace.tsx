"use client";

import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { AssetAssignment } from "@/entities/assignment/model/assignment.types";
import type { AssetTransfer } from "@/entities/transfer/model/transfer.types";
import { useAuth } from "@/features/authentication/hooks/use-auth";
import { formatQueryError, resolveErrorMessage } from "@/features/dashboards/shared/format-error";
import { assetServiceClient } from "@/services/asset-service";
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
    status: "PROCESSED",
    page: transferPagination.page,
    size: transferPagination.size,
  });

  const paginatedAssignments = paginateClientItems(
    pendingAssignmentsQuery.data ?? [],
    assignPagination.page,
    assignPagination.size,
  );

  const processedTransfers = myTransfersQuery.data?.content ?? [];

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

  const handleConfirmTransferReceipt = async (transfer: AssetTransfer) => {
    setErrorMsg(null);
    setBusyTransferId(transfer.id);
    try {
      const res = await assetServiceClient.confirmTransferReceipt(transfer.id);
      if (lookedUpTransfer?.id === transfer.id) {
        setLookedUpTransfer(res.data);
      }
      notify({
        tone: "success",
        title: "Transfer receipt confirmed",
        description: `Transfer #${res.data.id} (${res.data.assetTag}) marked RECEIVED and custody activated.`,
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
          <p className="font-mono text-xs font-semibold">{row.assetTag}</p>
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
          <p className="font-mono text-xs font-semibold">
            #{row.id} · {row.assetTag}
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
        row.status === "PROCESSED" &&
        user?.id &&
        row.toCustodianSubjectId === user.id ? (
          <Button
            type="button"
            size="xs"
            disabled={busyTransferId === row.id}
            onClick={() => void handleConfirmTransferReceipt(row)}
          >
            <CheckCircle2 className="size-3.5" aria-hidden="true" />
            <span>
              {busyTransferId === row.id
                ? "Confirming..."
                : "Confirm Transfer Receipt"}
            </span>
          </Button>
        ) : (
          <span className="text-xs text-muted-foreground">
            {row.status === "PROCESSED"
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
          <CardDescription>
            Assignments issued to your Keycloak subject (`{user?.id ?? "—"}`) awaiting confirmation (`GET /api/v1/assignments/my-pending`).
          </CardDescription>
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
            Processed Incoming Transfer Confirmation
          </CardTitle>
          <CardDescription>
            Look up a processed transfer by Transfer ID (`GET /api/v1/transfers/&#123;id&#125;`) when initiated by another user, or confirm directly below.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <FeedbackBanner
            tone="info"
            title="Incoming Transfer Lookup"
            description="Processed transfers addressed to your account appear automatically in the incoming table above. You can also enter a specific Transfer ID below (`GET /api/v1/transfers/{id}`) to inspect and confirm receipt."
          />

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
                <p className="font-mono font-semibold">
                  Transfer #{lookedUpTransfer.id} · {lookedUpTransfer.assetTag}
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
                {lookedUpTransfer.status === "PROCESSED" &&
                lookedUpTransfer.toCustodianSubjectId === user?.id ? (
                  <Button
                    type="button"
                    size="xs"
                    disabled={busyTransferId === lookedUpTransfer.id}
                    onClick={() =>
                      void handleConfirmTransferReceipt(lookedUpTransfer)
                    }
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
            data={processedTransfers}
            rowKey={(row) => String(row.id)}
            isLoading={myTransfersQuery.isLoading}
            errorMessage={
              myTransfersQuery.isError
                ? formatQueryError(myTransfersQuery.error)
                : null
            }
            onRetry={() => void myTransfersQuery.refetch()}
            emptyTitle="No processed transfers in your list"
            emptyDescription="Processed incoming transfers will appear here if requested by your account."
          />
          <Pagination
            page={transferPagination.page}
            pageSize={transferPagination.size}
            totalPages={myTransfersQuery.data?.totalPages ?? 0}
            totalElements={myTransfersQuery.data?.totalElements ?? 0}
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
    </div>
  );
}