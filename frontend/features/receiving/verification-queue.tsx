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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type {
  ReceivedItem,
  VerificationStatus,
} from "@/entities/receiving/model/receiving.types";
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
import { SearchInput } from "@/shared/components/forms/search-input";
import { ConfirmationDialog } from "@/shared/components/overlays/confirmation-dialog";
import {
  Pagination,
  usePagination,
} from "@/shared/components/pagination";
import { WorkflowStatusBadge } from "@/shared/components/workflow/status-helpers";
import { useReceivedItemsQuery } from "@/shared/hooks/use-dashboard-queries";
import { useToast } from "@/shared/providers/ToastProvider";

export function VerificationQueue() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { notify } = useToast();
  const canVerify = hasUserPermission(user, "RECEIVING_VERIFY");

  const [statusFilter, setStatusFilter] = useState<
    "ALL" | VerificationStatus
  >("PENDING");
  const [search, setSearch] = useState("");
  const { page, size: pageSize, setPage, setSize: setPageSize } = usePagination(10);
  const [notesByItem, setNotesByItem] = useState<Record<number, string>>({});
  const [busyId, setBusyId] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const itemsQuery = useReceivedItemsQuery({
    verificationStatus: statusFilter === "ALL" ? undefined : statusFilter,
    query: search.trim() || undefined,
    page,
    size: pageSize,
  });

  const handleDecision = async (
    item: ReceivedItem,
    outcome: "VERIFIED" | "REJECTED",
  ) => {
    const notes = (notesByItem[item.id] ?? "").trim();
    if (outcome === "REJECTED" && !notes) {
      setErrorMsg(
        `Rejection notes are required before rejecting "${item.itemName}".`,
      );
      return;
    }

    setErrorMsg(null);
    setBusyId(item.id);
    try {
      await assetServiceClient.verifyReceivedItem(item.id, {
        outcome,
        notes: notes || undefined,
      });
      notify({
        tone: outcome === "VERIFIED" ? "success" : "warning",
        title: `Item ${outcome.toLowerCase()}`,
        description:
          outcome === "VERIFIED"
            ? `${item.itemName} verified. Ready for Asset Officer qualification.`
            : `${item.itemName} rejected during store verification.`,
      });
      await queryClient.invalidateQueries({
        queryKey: ["dashboard", "received-items"],
      });
      await queryClient.invalidateQueries({
        queryKey: ["dashboard", "receiving-records"],
      });
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setErrorMsg(msg);
      notify({
        tone: "destructive",
        title: "Verification action failed",
        description: msg,
      });
    } finally {
      setBusyId(null);
    }
  };

  const columns: readonly DataTableColumn<ReceivedItem>[] = [
    {
      key: "item",
      header: "Item & Receipt",
      cell: (row) => (
        <div>
          <p className="font-medium">{row.itemName}</p>
          <p className="font-mono text-xs text-muted-foreground">
            {row.receivingReference} · {row.receivingType} · Qty {row.quantity}
          </p>
        </div>
      ),
    },
    {
      key: "source",
      header: "Source / Date",
      cell: (row) => (
        <div className="text-xs">
          <p>{row.sourceName}</p>
          <p className="text-muted-foreground">{row.receivedDate}</p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status & Next Step",
      cell: (row) => (
        <div className="space-y-1 text-xs">
          <div className="flex flex-wrap gap-1">
            <WorkflowStatusBadge status={row.verificationStatus} />
            <WorkflowStatusBadge status={row.qualificationStatus} />
          </div>
          <p className="text-muted-foreground">
            {row.verificationStatus === "PENDING"
              ? "Awaiting store/asset verification"
              : row.verificationStatus === "VERIFIED" &&
                  row.qualificationStatus === "PENDING"
                ? "Next: Asset Officer qualification"
                : row.qualifiedAssetId
                  ? `Registered as Asset #${row.qualifiedAssetId}`
                  : row.verificationNotes ?? "Processed"}
          </p>
        </div>
      ),
    },
    {
      key: "action",
      header: "Verification Decision",
      cell: (row) => {
        if (row.verificationStatus !== "PENDING") {
          return (
            <span className="text-xs text-muted-foreground">
              Verified by {row.verifiedBy ?? "—"}
            </span>
          );
        }
        if (!canVerify) {
          return (
            <span className="text-xs text-muted-foreground">
              Requires STORE_OFFICER or ASSET_OFFICER
            </span>
          );
        }

        const isBusy = busyId === row.id;
        return (
          <div className="w-full space-y-2 sm:min-w-56">
            <FormField
              htmlFor={`verify-notes-${row.id}`}
              label="Verification / Rejection Notes"
            >
              <Textarea
                id={`verify-notes-${row.id}`}
                rows={1}
                value={notesByItem[row.id] ?? ""}
                onChange={(e) =>
                  setNotesByItem((prev) => ({
                    ...prev,
                    [row.id]: e.target.value,
                  }))
                }
                placeholder="Optional note (required to reject)"
              />
            </FormField>
            <div className="flex flex-wrap gap-1.5">
              <Button
                type="button"
                size="xs"
                disabled={isBusy}
                onClick={() => void handleDecision(row, "VERIFIED")}
              >
                <CheckCircle2 className="size-3.5" aria-hidden="true" />
                <span>{isBusy ? "Saving..." : "Verify Item"}</span>
              </Button>
              <ConfirmationDialog
                title={`Reject "${row.itemName}"?`}
                description="Rejection cannot be undone and sets item qualification to REJECTED. Ensure rejection notes are entered."
                confirmLabel="Reject Item"
                destructive
                onConfirm={() => void handleDecision(row, "REJECTED")}
                trigger={
                  <Button type="button" size="xs" variant="destructive" disabled={isBusy}>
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

  return (
    <div className="space-y-4">
      {errorMsg ? (
        <FeedbackBanner
          tone="destructive"
          title="Verification validation error"
          description={errorMsg}
        />
      ) : null}

      <Card>
        <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">Received Item Verification Queue</CardTitle>
            <CardDescription>
              Verify intake quantity/quality (`POST /api/v1/received-items/&#123;id&#125;/verification`) before Fixed Asset qualification.
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Select
              value={statusFilter}
              onValueChange={(v) => {
                setStatusFilter(v as "ALL" | VerificationStatus);
                setPage(0);
              }}
            >
              <SelectTrigger className="w-full sm:w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="PENDING">PENDING</SelectItem>
                <SelectItem value="VERIFIED">VERIFIED</SelectItem>
                <SelectItem value="REJECTED">REJECTED</SelectItem>
                <SelectItem value="ALL">All Statuses</SelectItem>
              </SelectContent>
            </Select>
            <SearchInput
              value={search}
              onChange={(value) => {
                setSearch(value);
                setPage(0);
              }}
              placeholder="Search items..."
              className="w-full sm:w-56"
            />
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <DataTable
            columns={columns}
            data={itemsQuery.data?.content ?? []}
            rowKey={(row) => String(row.id)}
            isLoading={itemsQuery.isLoading}
            errorMessage={
              itemsQuery.isError ? formatQueryError(itemsQuery.error) : null
            }
            onRetry={() => void itemsQuery.refetch()}
            emptyTitle="No matching items"
            emptyDescription="No received items match the current verification filter."
          />
          <Pagination
            page={page}
            pageSize={pageSize}
            totalPages={itemsQuery.data?.totalPages ?? 0}
            totalElements={itemsQuery.data?.totalElements ?? 0}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            itemLabel="received items"
            isLoading={itemsQuery.isFetching}
          />
        </CardContent>
      </Card>
    </div>
  );
}