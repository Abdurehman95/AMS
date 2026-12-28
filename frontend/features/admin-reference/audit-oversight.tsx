"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Eye, FileSearch, UserSearch } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { AuditLog } from "@/entities/reporting/model/reporting.types";
import { useAuth } from "@/features/authentication/hooks/use-auth";
import { hasUserPermission } from "@/features/authentication/utils/roles";
import {
  formatQueryError,
  formatTimestamp,
} from "@/features/dashboards/shared/format-error";
import { reportingServiceClient } from "@/services/reporting-service";
import {
  DataTable,
  type DataTableColumn,
} from "@/shared/components/data-display/data-table";
import { FormField } from "@/shared/components/forms/form-field";
import {
  Pagination,
  usePagination,
} from "@/shared/components/pagination";
import { WorkflowStatusBadge } from "@/shared/components/workflow/status-helpers";
import { useAuditLogsQuery } from "@/shared/hooks/use-dashboard-queries";

function formatActionLabel(raw: string): string {
  return raw
    .toLowerCase()
    .split("_")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function formatShortSubject(subjectId: string): string {
  if (!subjectId) return "—";
  if (subjectId.length <= 16) return subjectId;
  return `${subjectId.slice(0, 8)}…${subjectId.slice(-4)}`;
}

export function AuditOversightExplorer() {
  const { user } = useAuth();
  const canQueryUserTrail = hasUserPermission(user, "AUDIT_USER_TRAIL_VIEW");

  const [serviceName, setServiceName] = useState("");
  const [entityType, setEntityType] = useState("");
  const [entityId, setEntityId] = useState("");
  const [action, setAction] = useState("");
  const [performedBy, setPerformedBy] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const { page, size: pageSize, setPage, setSize: setPageSize } = usePagination(10);
  const userTrailPagination = usePagination(10);
  const [selectedEvent, setSelectedEvent] = useState<AuditLog | null>(null);

  const [userLookupInput, setUserLookupInput] = useState("");
  const [activeUserTrailSubject, setActiveUserTrailSubject] = useState("");

  const logsQuery = useAuditLogsQuery({
    serviceName: serviceName.trim() || undefined,
    entityType: entityType.trim() || undefined,
    entityId: entityId.trim() || undefined,
    action: action.trim() || undefined,
    performedBy: performedBy.trim() || undefined,
    fromTimestamp: fromDate ? `${fromDate}T00:00:00Z` : undefined,
    toTimestamp: toDate ? `${toDate}T23:59:59Z` : undefined,
    page,
    size: pageSize,
  });

  const userTrailQuery = useQuery({
    queryKey: [
      "dashboard",
      "audit",
      "user-trail",
      activeUserTrailSubject,
      userTrailPagination.page,
      userTrailPagination.size,
    ],
    queryFn: async () =>
      (
        await reportingServiceClient.getUserAuditActivity(
          activeUserTrailSubject,
          {
            page: userTrailPagination.page,
            size: userTrailPagination.size,
          },
        )
      ).data,
    enabled: canQueryUserTrail && activeUserTrailSubject.trim().length > 0,
  });

  const auditColumns: readonly DataTableColumn<AuditLog>[] = [
    {
      key: "time",
      header: "Timestamp",
      cell: (row) => (
        <span className="text-[12px] tabular-nums text-muted-foreground">
          {formatTimestamp(row.eventTimestamp)}
        </span>
      ),
    },
    {
      key: "service",
      header: "Service",
      cell: (row) => (
        <Badge variant="outline" className="text-[10.5px] font-medium">
          {row.serviceName}
        </Badge>
      ),
    },
    {
      key: "action",
      header: "Action & Resource",
      cell: (row) => (
        <div className="min-w-0">
          <p
            className="truncate text-[13px] font-medium text-foreground"
            title={row.action}
          >
            {formatActionLabel(row.action)}
          </p>
          <p className="truncate text-[11.5px] text-muted-foreground">
            {formatActionLabel(row.entityType)} #{row.entityId}
          </p>
        </div>
      ),
    },
    {
      key: "actor",
      header: "Actor",
      cell: (row) => (
        <span
          className="font-mono text-[11.5px] text-muted-foreground"
          title={row.performedBySubjectId}
        >
          {formatShortSubject(row.performedBySubjectId)}
        </span>
      ),
    },
    {
      key: "result",
      header: "Outcome",
      cell: (row) => <WorkflowStatusBadge status={row.result} />,
    },
    {
      key: "inspect",
      header: "Details",
      cell: (row) => (
        <Button
          type="button"
          size="xs"
          variant={selectedEvent?.id === row.id ? "default" : "outline"}
          onClick={() => setSelectedEvent(row)}
        >
          <Eye className="size-3.5" aria-hidden="true" />
          <span>Inspect</span>
        </Button>
      ),
    },
  ];

  const totalPages = logsQuery.data?.totalPages ?? 1;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <FileSearch className="size-4 text-primary" aria-hidden="true" />
            <span>Immutable Cross-Service Audit Logs (Read-Only)</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <FormField htmlFor="audit-service" label="Service Name">
              <Input
                id="audit-service"
                value={serviceName}
                onChange={(e) => {
                  setServiceName(e.target.value);
                  setPage(0);
                }}
                placeholder="asset-service"
              />
            </FormField>
            <FormField htmlFor="audit-entity-type" label="Entity Type">
              <Input
                id="audit-entity-type"
                value={entityType}
                onChange={(e) => {
                  setEntityType(e.target.value);
                  setPage(0);
                }}
                placeholder="ASSET, DEPARTMENT"
              />
            </FormField>
            <FormField htmlFor="audit-entity-id" label="Entity ID">
              <Input
                id="audit-entity-id"
                value={entityId}
                onChange={(e) => {
                  setEntityId(e.target.value);
                  setPage(0);
                }}
                placeholder="101"
              />
            </FormField>
            <FormField htmlFor="audit-action" label="Action">
              <Input
                id="audit-action"
                value={action}
                onChange={(e) => {
                  setAction(e.target.value);
                  setPage(0);
                }}
                placeholder="REGISTER_ASSET"
              />
            </FormField>
            <FormField htmlFor="audit-actor" label="Performed By User">
              <Input
                id="audit-actor"
                value={performedBy}
                onChange={(e) => {
                  setPerformedBy(e.target.value);
                  setPage(0);
                }}
                placeholder="Filter by user reference..."
              />
            </FormField>
            <FormField htmlFor="audit-from" label="From Date">
              <Input
                id="audit-from"
                type="date"
                value={fromDate}
                onChange={(e) => {
                  setFromDate(e.target.value);
                  setPage(0);
                }}
              />
            </FormField>
            <FormField htmlFor="audit-to" label="To Date">
              <Input
                id="audit-to"
                type="date"
                value={toDate}
                onChange={(e) => {
                  setToDate(e.target.value);
                  setPage(0);
                }}
              />
            </FormField>
          </div>

          <DataTable
            columns={auditColumns}
            data={logsQuery.data?.content ?? []}
            rowKey={(row) => String(row.id)}
            loading={logsQuery.isLoading}
            error={
              logsQuery.isError ? formatQueryError(logsQuery.error) : null
            }
            onRetry={() => void logsQuery.refetch()}
            emptyTitle="No matching audit events"
            emptyDescription="Adjust filters or perform operations in Asset, Maintenance, or Reporting services."
          />

          <Pagination
            page={page}
            pageSize={pageSize}
            totalPages={totalPages}
            totalElements={logsQuery.data?.totalElements ?? 0}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            itemLabel="audit events"
            isLoading={logsQuery.isFetching}
          />
        </CardContent>
      </Card>

      {selectedEvent ? (
        <Card className="border-primary/40">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">
                Audit Event #{selectedEvent.id} · {selectedEvent.action}
              </CardTitle>
              <CardDescription className="font-mono text-xs">
                Event UUID: {selectedEvent.eventId} · Correlation: {selectedEvent.correlationId ?? "—"}
              </CardDescription>
            </div>
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={() => setSelectedEvent(null)}
            >
              Close
            </Button>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-lg border p-3">
                <p className="text-muted-foreground">Service</p>
                <p className="mt-1 font-mono text-xs font-medium">{selectedEvent.serviceName}</p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-muted-foreground">Affected Resource</p>
                <p className="mt-1 font-mono text-xs font-medium">
                  {selectedEvent.entityType} #{selectedEvent.entityId}
                </p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-muted-foreground">Actor Subject</p>
                <p className="mt-1 break-all font-mono text-xs font-medium">
                  {selectedEvent.performedBySubjectId}
                </p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-muted-foreground">Outcome & Time</p>
                <p className="mt-1 font-semibold">
                  {selectedEvent.result} · {formatTimestamp(selectedEvent.eventTimestamp)}
                </p>
              </div>
            </div>
            <div className="rounded-lg border bg-muted/30 p-3">
              <p className="mb-1 text-[10.5px] font-semibold uppercase tracking-[0.07em] text-muted-foreground/85">
                Event Metadata Payload
              </p>
              <pre className="overflow-x-auto font-mono text-[11px]">
                {JSON.stringify(selectedEvent.details ?? {}, null, 2)}
              </pre>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {canQueryUserTrail ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <UserSearch className="size-4 text-primary" aria-hidden="true" />
              <span>User Activity Investigation</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-end gap-3">
              <FormField
                htmlFor="user-audit-id"
                label="Keycloak Subject ID"
                className="w-full min-w-0 flex-1 sm:min-w-64"
              >
                <Input
                  id="user-audit-id"
                  value={userLookupInput}
                  onChange={(e) => setUserLookupInput(e.target.value)}
                  placeholder="Enter user Keycloak subject ID"
                  className="font-mono text-xs"
                />
              </FormField>
              <Button
                type="button"
                disabled={!userLookupInput.trim()}
                onClick={() => {
                  userTrailPagination.resetPage();
                  setActiveUserTrailSubject(userLookupInput.trim());
                }}
              >
                Query Activity
              </Button>
            </div>

            {activeUserTrailSubject ? (
              <div className="space-y-3">
                <DataTable
                  columns={auditColumns}
                  data={userTrailQuery.data?.content ?? []}
                  rowKey={(row) => `user-${row.id}`}
                  loading={userTrailQuery.isLoading}
                  error={
                    userTrailQuery.isError
                      ? formatQueryError(userTrailQuery.error)
                      : null
                  }
                  onRetry={() => void userTrailQuery.refetch()}
                  emptyTitle="No activity recorded for user"
                  emptyDescription={`No audit entries found for subject ${activeUserTrailSubject}.`}
                />
                <Pagination
                  page={userTrailPagination.page}
                  pageSize={userTrailPagination.size}
                  totalPages={userTrailQuery.data?.totalPages ?? 0}
                  totalElements={userTrailQuery.data?.totalElements ?? 0}
                  onPageChange={userTrailPagination.setPage}
                  onPageSizeChange={userTrailPagination.setSize}
                  itemLabel="user audit events"
                  isLoading={userTrailQuery.isFetching}
                />
              </div>
            ) : null}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}