"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, ShieldAlert, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type {
  AssignmentExceptionStatus,
  AssignmentLimitException,
} from "@/entities/assignment/model/assignment.types";
import { useAuth } from "@/features/authentication/hooks/use-auth";
import { hasUserPermission } from "@/features/authentication/utils/roles";
import { resolveErrorMessage } from "@/features/dashboards/shared/format-error";
import { assetServiceClient } from "@/services/asset-service";
import {
  DataTable,
  type DataTableColumn,
} from "@/shared/components/data-display/data-table";
import { StatusBadge } from "@/shared/components/data-display/status-badge";
import { FeedbackBanner } from "@/shared/components/feedback/feedback-banner";
import { Pagination, usePagination } from "@/shared/components/pagination";
import { useCustodiansQuery } from "@/shared/hooks/use-dashboard-queries";
import { useToast } from "@/shared/providers/ToastProvider";

function statusTone(status: AssignmentExceptionStatus) {
  switch (status) {
    case "APPROVED":
    case "CONSUMED":
      return "success" as const;
    case "PENDING_APPROVAL":
      return "warning" as const;
    case "REJECTED":
      return "danger" as const;
    default:
      return "neutral" as const;
  }
}

export function AssignmentExceptionsWorkspace() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { notify } = useToast();
  const canApprove = hasUserPermission(user, "ASSIGNMENT_EXCEPTION_APPROVE");

  const [statusFilter, setStatusFilter] = useState<
    "ALL" | AssignmentExceptionStatus
  >("PENDING_APPROVAL");
  const { page, size, setPage, setSize } = usePagination(10);
  const [notesById, setNotesById] = useState<Record<number, string>>({});
  const [busyId, setBusyId] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const exceptionsQuery = useQuery({
    queryKey: [
      "dashboard",
      "assignment-exceptions",
      { status: statusFilter, page, size },
    ],
    queryFn: async () => {
      const res =
        statusFilter === "PENDING_APPROVAL" && canApprove
          ? await assetServiceClient.listPendingAssignmentExceptions({
              page,
              size,
            })
          : await assetServiceClient.listAssignmentExceptions({
              status: statusFilter === "ALL" ? undefined : statusFilter,
              page,
              size,
            });
      return res.data;
    },
  });

  const custodiansQuery = useCustodiansQuery({ page: 0, size: 100 });
  const custodianBySubject = new Map(
    (custodiansQuery.data?.content ?? []).map((c) => [c.keycloakUserId, c]),
  );

  const handleDecision = async (
    row: AssignmentLimitException,
    approved: boolean,
  ) => {
    const notes = (notesById[row.id] ?? "").trim();
    if (!approved && !notes) {
      setErrorMsg(
        `Enter rejection remarks before rejecting ${row.exceptionReference}.`,
      );
      return;
    }
    setErrorMsg(null);
    setBusyId(row.id);
    try {
      await assetServiceClient.decideAssignmentException(row.id, {
        approved,
        notes: notes || undefined,
      });
      notify({
        tone: "success",
        title: approved ? "Exception approved" : "Exception rejected",
        description: `${row.exceptionReference} updated for ${row.assetCategoryName}.`,
      });
      setNotesById((prev) => {
        const next = { ...prev };
        delete next[row.id];
        return next;
      });
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["dashboard", "assignment-exceptions"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["dashboard", "custodian-summary"],
        }),
      ]);
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setErrorMsg(msg);
      notify({
        tone: "destructive",
        title: "Decision failed",
        description: msg,
      });
    } finally {
      setBusyId(null);
    }
  };

  const columns: readonly DataTableColumn<AssignmentLimitException>[] = [
    {
      key: "ref",
      header: "Reference",
      cell: (row) => (
        <div className="space-y-0.5 text-xs">
          <p className="font-medium text-foreground tabular-nums">
            {row.exceptionReference}
          </p>
          <p className="text-muted-foreground">
            {new Date(row.createdAt).toLocaleDateString()}
          </p>
        </div>
      ),
    },
    {
      key: "employee",
      header: "Employee & Dept",
      cell: (row) => {
        const cust = custodianBySubject.get(row.custodianSubjectId);
        return (
          <div className="space-y-0.5 text-xs">
            <p className="font-medium text-foreground">
              {cust
                ? `${cust.fullName} (${cust.employeeCode})`
                : row.custodianSubjectId}
            </p>
            <p className="text-muted-foreground">
              {row.departmentCode} — {row.departmentName}
            </p>
          </div>
        );
      },
    },
    {
      key: "category",
      header: "Category & Limit",
      cell: (row) => (
        <div className="space-y-0.5 text-xs">
          <p className="font-medium text-foreground">
            {row.assetCategoryName}
            {row.assetTag ? ` · ${row.assetTag}` : ""}
          </p>
          <p className="text-muted-foreground">
            Active: {row.currentActiveCount} / Limit: {row.policyLimit}
          </p>
        </div>
      ),
    },
    {
      key: "reason",
      header: "Reason",
      cell: (row) => (
        <div className="max-w-xs space-y-0.5 text-xs">
          <p className="line-clamp-2 text-foreground" title={row.reason}>
            {row.reason}
          </p>
          {row.decisionNotes ? (
            <p
              className="line-clamp-1 text-muted-foreground"
              title={row.decisionNotes}
            >
              Remarks: {row.decisionNotes}
            </p>
          ) : null}
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (row) => (
        <StatusBadge tone={statusTone(row.status)} label={row.status} />
      ),
    },
    {
      key: "actions",
      header: "Actions",
      cell: (row) => {
        if (!canApprove || row.status !== "PENDING_APPROVAL") {
          return (
            <span className="text-xs text-muted-foreground">
              {row.consumedAssignmentId
                ? `Used #${row.consumedAssignmentId}`
                : row.decidedAt
                  ? new Date(row.decidedAt).toLocaleDateString()
                  : "—"}
            </span>
          );
        }
        const busy = busyId === row.id;
        return (
          <div className="w-full space-y-1.5 sm:min-w-52">
            <Input
              value={notesById[row.id] ?? ""}
              onChange={(e) =>
                setNotesById((p) => ({ ...p, [row.id]: e.target.value }))
              }
              placeholder="Remarks (required to reject)"
              className="h-7 text-xs"
            />
            <div className="flex gap-1.5">
              <Button
                type="button"
                size="xs"
                disabled={busy}
                onClick={() => void handleDecision(row, true)}
              >
                <CheckCircle2 className="size-3.5" aria-hidden="true" />
                <span>Approve</span>
              </Button>
              <Button
                type="button"
                size="xs"
                variant="destructive"
                disabled={busy}
                onClick={() => void handleDecision(row, false)}
              >
                <XCircle className="size-3.5" aria-hidden="true" />
                <span>Reject</span>
              </Button>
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
          title="Decision error"
          description={errorMsg}
        />
      ) : null}

      <Card>
        <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldAlert className="size-4 text-primary" aria-hidden="true" />
            <span>Assignment Limit Exceptions</span>
          </CardTitle>
          <Select
            value={statusFilter}
            onValueChange={(v) => {
              setStatusFilter(v as "ALL" | AssignmentExceptionStatus);
              setPage(0);
            }}
          >
            <SelectTrigger className="w-full sm:w-52">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="PENDING_APPROVAL">Pending Approval</SelectItem>
              <SelectItem value="APPROVED">Approved</SelectItem>
              <SelectItem value="CONSUMED">Consumed</SelectItem>
              <SelectItem value="REJECTED">Rejected</SelectItem>
              <SelectItem value="ALL">All Statuses</SelectItem>
            </SelectContent>
          </Select>
        </CardHeader>
        <CardContent className="space-y-4">
          <DataTable
            columns={columns}
            data={exceptionsQuery.data?.content ?? []}
            rowKey={(row) => String(row.id)}
            isLoading={exceptionsQuery.isLoading}
            errorMessage={
              exceptionsQuery.isError
                ? resolveErrorMessage(exceptionsQuery.error)
                : null
            }
            onRetry={() => void exceptionsQuery.refetch()}
            emptyTitle="No exceptions found"
            emptyDescription="Requests exceeding category assignment limits appear here for approval."
          />
          <Pagination
            page={page}
            pageSize={size}
            totalPages={exceptionsQuery.data?.totalPages ?? 0}
            totalElements={exceptionsQuery.data?.totalElements ?? 0}
            onPageChange={setPage}
            onPageSizeChange={setSize}
            itemLabel="exceptions"
            isLoading={exceptionsQuery.isFetching}
          />
        </CardContent>
      </Card>
    </div>
  );
}

