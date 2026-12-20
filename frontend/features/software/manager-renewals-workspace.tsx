"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, KeyRound, XCircle } from "lucide-react";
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
  RenewalRequestStatus,
  SoftwareLicenseRenewal,
} from "@/entities/software/model/software.types";
import { useAuth } from "@/features/authentication/hooks/use-auth";
import { hasUserPermission } from "@/features/authentication/utils/roles";
import {
  formatQueryError,
  formatTimestamp,
  resolveErrorMessage,
} from "@/features/dashboards/shared/format-error";
import { softwareServiceClient } from "@/services/software-service";
import {
  DataTable,
  type DataTableColumn,
} from "@/shared/components/data-display/data-table";
import { StatusBadge } from "@/shared/components/data-display/status-badge";
import { FeedbackBanner } from "@/shared/components/feedback/feedback-banner";
import { ConfirmationDialog } from "@/shared/components/overlays/confirmation-dialog";
import { Pagination, usePagination } from "@/shared/components/pagination";
import { useLicenseRenewalsQuery } from "@/shared/hooks/use-dashboard-queries";
import { useToast } from "@/shared/providers/ToastProvider";

export function ManagerRenewalsWorkspace() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { notify } = useToast();
  const canApprove = hasUserPermission(user, "SOFTWARE_RENEWAL_APPROVE");

  const pag = usePagination(10);
  const [statusFilter, setStatusFilter] = useState<"ALL" | RenewalRequestStatus>(
    "PENDING_APPROVAL",
  );
  const [notesById, setNotesById] = useState<Record<number, string>>({});
  const [busyId, setBusyId] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const renewalsQuery = useLicenseRenewalsQuery({
    status: statusFilter === "ALL" ? undefined : statusFilter,
    page: pag.page,
    size: pag.size,
  });

  const handleDecision = async (
    renewal: SoftwareLicenseRenewal,
    approve: boolean,
  ) => {
    const notes = (notesById[renewal.id] ?? "").trim();
    if (!approve && !notes) {
      setErrorMsg(
        `Decision notes are required when rejecting renewal ${renewal.renewalCode}.`,
      );
      return;
    }
    setErrorMsg(null);
    setBusyId(renewal.id);
    try {
      if (approve) {
        await softwareServiceClient.approveRenewal(
          renewal.id,
          notes || undefined,
        );
      } else {
        await softwareServiceClient.rejectRenewal(renewal.id, notes);
      }
      notify({
        tone: approve ? "success" : "warning",
        title: approve ? "Renewal approved" : "Renewal rejected",
        description: approve
          ? `${renewal.renewalCode} approved. Asset Officer may now complete the renewal.`
          : `${renewal.renewalCode} rejected.`,
      });
      await queryClient.invalidateQueries({
        queryKey: ["dashboard", "software"],
      });
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setErrorMsg(msg);
      notify({
        tone: "destructive",
        title: "Renewal decision failed",
        description: msg,
      });
    } finally {
      setBusyId(null);
    }
  };

  const columns: readonly DataTableColumn<SoftwareLicenseRenewal>[] = [
    {
      key: "ref",
      header: "Renewal Request",
      cell: (r) => (
        <div>
          <p className="font-mono text-xs font-semibold">{r.renewalCode}</p>
          <p className="text-xs font-medium">
            {r.licenseCode} — {r.licenseName}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {r.productName} · By {r.requestedBySubjectId}
          </p>
        </div>
      ),
    },
    {
      key: "delta",
      header: "Proposed Changes",
      cell: (r) => (
        <div className="text-xs">
          <p>
            Seats: {r.previousQuantity} → <strong>{r.requestedQuantity}</strong>
          </p>
          <p>
            Expiry: {r.previousExpirationDate ?? "None"} →{" "}
            {r.proposedExpirationDate ?? "Perpetual"}
          </p>
          {r.estimatedCost !== null ? (
            <p className="font-mono text-muted-foreground">
              Est. Cost: {r.estimatedCost.toLocaleString()}
            </p>
          ) : null}
        </div>
      ),
    },
    {
      key: "justification",
      header: "Justification",
      cell: (r) => <p className="max-w-xs text-xs">{r.justification}</p>,
    },
    {
      key: "status",
      header: "Status",
      cell: (r) => (
        <StatusBadge
          label={r.status.replaceAll("_", " ")}
          tone={
            r.status === "APPROVED" || r.status === "COMPLETED"
              ? "success"
              : r.status === "REJECTED"
                ? "danger"
                : "warning"
          }
        />
      ),
    },
    {
      key: "actions",
      header: "Authorization Decision",
      cell: (r) => {
        if (r.status !== "PENDING_APPROVAL") {
          return (
            <span className="text-xs text-muted-foreground">
              {r.decisionNotes ?? formatTimestamp(r.decidedAt ?? r.completedAt)}
            </span>
          );
        }
        if (!canApprove) {
          return (
            <span className="text-xs text-muted-foreground">
              Requires AUTHORIZED_MANAGER
            </span>
          );
        }
        const isSelfRequested = user?.id === r.requestedBySubjectId;
        const busy = busyId === r.id;
        return (
          <div className="w-full space-y-1.5 sm:min-w-56">
            <Textarea
              rows={1}
              value={notesById[r.id] ?? ""}
              onChange={(e) =>
                setNotesById((p) => ({ ...p, [r.id]: e.target.value }))
              }
              placeholder="Decision notes (required to reject)"
            />
            {isSelfRequested ? (
              <p className="text-[11px] text-amber-700">
                Separation of duties: requester cannot self-approve.
              </p>
            ) : null}
            <div className="flex flex-wrap gap-1.5">
              <Button
                type="button"
                size="xs"
                disabled={busy || isSelfRequested}
                onClick={() => void handleDecision(r, true)}
              >
                <CheckCircle2 className="size-3.5" aria-hidden="true" />
                <span>Approve</span>
              </Button>
              <ConfirmationDialog
                title={`Reject renewal ${r.renewalCode}?`}
                description="Rejection stops this renewal request and preserves audit history."
                confirmLabel="Reject"
                destructive
                onConfirm={() => void handleDecision(r, false)}
                trigger={
                  <Button
                    type="button"
                    size="xs"
                    variant="destructive"
                    disabled={busy || isSelfRequested}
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

  return (
    <div className="space-y-6">
      {errorMsg ? (
        <FeedbackBanner
          tone="destructive"
          title="Renewal approval error"
          description={errorMsg}
        />
      ) : null}

      <Card>
        <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <KeyRound className="size-4 text-primary" aria-hidden="true" />
              <span>Software License Renewal Approvals</span>
            </CardTitle>
            <CardDescription>
              Approve or reject pending software license renewal requests with separation-of-duties checks.
            </CardDescription>
          </div>
          <Select
            value={statusFilter}
            onValueChange={(v) => {
              if (v) {
                setStatusFilter(v as "ALL" | RenewalRequestStatus);
                pag.setPage(0);
              }
            }}
          >
            <SelectTrigger className="w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Renewals</SelectItem>
              <SelectItem value="PENDING_APPROVAL">PENDING_APPROVAL</SelectItem>
              <SelectItem value="APPROVED">APPROVED</SelectItem>
              <SelectItem value="REJECTED">REJECTED</SelectItem>
              <SelectItem value="COMPLETED">COMPLETED</SelectItem>
            </SelectContent>
          </Select>
        </CardHeader>
        <CardContent className="space-y-4">
          <DataTable
            columns={columns}
            data={renewalsQuery.data?.content ?? []}
            rowKey={(r) => String(r.id)}
            isLoading={renewalsQuery.isLoading}
            errorMessage={
              renewalsQuery.isError
                ? formatQueryError(renewalsQuery.error)
                : null
            }
            emptyTitle="No license renewal approvals"
            emptyDescription="Pending software license renewals submitted by Asset Officers appear here."
          />
          <Pagination
            page={pag.page}
            pageSize={pag.size}
            totalPages={renewalsQuery.data?.totalPages ?? 0}
            totalElements={renewalsQuery.data?.totalElements ?? 0}
            onPageChange={pag.setPage}
            onPageSizeChange={pag.setSize}
            itemLabel="renewals"
          />
        </CardContent>
      </Card>
    </div>
  );
}

