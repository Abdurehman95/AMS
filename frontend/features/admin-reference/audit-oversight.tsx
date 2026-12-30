"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Activity, Eye, FileSearch, GitCommitHorizontal, RefreshCw, UserSearch } from "lucide-react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { AuditLog } from "@/entities/reporting/model/reporting.types";
import { useAuth } from "@/features/authentication/hooks/use-auth";
import { hasAnyRole, hasUserPermission } from "@/features/authentication/utils/roles";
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
  const queryClient = useQueryClient();
  const { user, roles } = useAuth();
  const canQueryUserTrail = hasUserPermission(user, "AUDIT_USER_TRAIL_VIEW");
  const isSystemAdmin = hasAnyRole(roles, ["SYSTEM_ADMIN"]);

  const [serviceName, setServiceName] = useState("");
  const [entityType, setEntityType] = useState("");
  const [entityId, setEntityId] = useState("");
  const [action, setAction] = useState("");
  const [performedBy, setPerformedBy] = useState("");
  const [employeeId, setEmployeeId] = useState("");
  const [businessReference, setBusinessReference] = useState("");
  const [assetTag, setAssetTag] = useState("");
  const [resultFilter, setResultFilter] = useState("ALL");
  const [correlationFilter, setCorrelationFilter] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const { page, size: pageSize, setPage, setSize: setPageSize } = usePagination(10);
  const userTrailPagination = usePagination(10);
  const [selectedEvent, setSelectedEvent] = useState<AuditLog | null>(null);
  const [activeCorrelationId, setActiveCorrelationId] = useState<string | null>(null);

  const [userLookupInput, setUserLookupInput] = useState("");
  const [activeUserTrailSubject, setActiveUserTrailSubject] = useState("");

  const logsQuery = useAuditLogsQuery({
    serviceName: serviceName.trim() || undefined,
    entityType: entityType.trim() || undefined,
    entityId: entityId.trim() || undefined,
    action: action.trim() || undefined,
    performedBy: performedBy.trim() || undefined,
    employeeId: employeeId.trim() || undefined,
    businessReference: businessReference.trim() || undefined,
    assetTag: assetTag.trim() || undefined,
    result: resultFilter === "ALL" ? undefined : resultFilter,
    correlationId: correlationFilter.trim() || undefined,
    fromTimestamp: fromDate ? `${fromDate}T00:00:00Z` : undefined,
    toTimestamp: toDate ? `${toDate}T23:59:59Z` : undefined,
    page,
    size: pageSize,
  });

  const correlationQuery = useQuery({
    queryKey: ["dashboard", "audit", "correlation", activeCorrelationId],
    enabled: Boolean(activeCorrelationId),
    queryFn: async () =>
      (await reportingServiceClient.getCorrelatedAuditEvents(activeCorrelationId!)).data,
  });

  const assetOutboxQuery = useQuery({
    queryKey: ["dashboard", "audit-outbox", "asset"],
    queryFn: async () => (await reportingServiceClient.getAssetOutboxSummary()).data,
  });

  const maintenanceOutboxQuery = useQuery({
    queryKey: ["dashboard", "audit-outbox", "maintenance"],
    queryFn: async () =>
      (await reportingServiceClient.getMaintenanceOutboxSummary()).data,
  });

  const failedAssetOutboxQuery = useQuery({
    queryKey: ["dashboard", "audit-outbox", "asset-failed"],
    enabled: isSystemAdmin && (assetOutboxQuery.data?.failed ?? 0) > 0,
    queryFn: async () =>
      (await reportingServiceClient.listAssetOutboxEvents({ status: "FAILED", page: 0, size: 10 })).data,
  });

  const failedMaintOutboxQuery = useQuery({
    queryKey: ["dashboard", "audit-outbox", "maint-failed"],
    enabled: isSystemAdmin && (maintenanceOutboxQuery.data?.failed ?? 0) > 0,
    queryFn: async () =>
      (await reportingServiceClient.listMaintenanceOutboxEvents({ status: "FAILED", page: 0, size: 10 })).data,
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
            {row.businessReference ? `${row.businessReference} · ` : ""}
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
            <FormField htmlFor="audit-actor" label="Actor / Subject">
              <Input
                id="audit-actor"
                value={performedBy}
                onChange={(e) => {
                  setPerformedBy(e.target.value);
                  setPage(0);
                }}
                placeholder="Subject or EMP code"
              />
            </FormField>
            <FormField htmlFor="audit-employee-id" label="Employee ID">
              <Input
                id="audit-employee-id"
                value={employeeId}
                onChange={(e) => {
                  setEmployeeId(e.target.value);
                  setPage(0);
                }}
                placeholder="EMP-0001"
              />
            </FormField>
            <FormField htmlFor="audit-ref" label="Business Ref">
              <Input
                id="audit-ref"
                value={businessReference}
                onChange={(e) => {
                  setBusinessReference(e.target.value);
                  setPage(0);
                }}
                placeholder="TRF-0001, SWR-0001"
              />
            </FormField>
            <FormField htmlFor="audit-asset-tag" label="Asset Tag">
              <Input
                id="audit-asset-tag"
                value={assetTag}
                onChange={(e) => {
                  setAssetTag(e.target.value);
                  setPage(0);
                }}
                placeholder="AST-0001"
              />
            </FormField>
            <FormField htmlFor="audit-result" label="Result">
              <Select
                value={resultFilter}
                onValueChange={(v) => {
                  setResultFilter(v ?? "ALL");
                  setPage(0);
                }}
              >
                <SelectTrigger id="audit-result">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Results</SelectItem>
                  <SelectItem value="SUCCESS">SUCCESS</SelectItem>
                  <SelectItem value="FAILED">FAILED</SelectItem>
                  <SelectItem value="REJECTED">REJECTED</SelectItem>
                </SelectContent>
              </Select>
            </FormField>
            <FormField htmlFor="audit-correlation" label="Correlation ID">
              <Input
                id="audit-correlation"
                value={correlationFilter}
                onChange={(e) => {
                  setCorrelationFilter(e.target.value);
                  setPage(0);
                }}
                placeholder="Trace correlation ID"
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
                <p className="mt-1 text-xs font-medium tabular-nums">
                  {selectedEvent.businessReference ? `${selectedEvent.businessReference} · ` : ""}
                  {selectedEvent.entityType} #{selectedEvent.entityId}
                </p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-muted-foreground">Actor &amp; Role</p>
                <p className="mt-1 break-all text-xs font-medium">
                  {selectedEvent.employeeId ? `${selectedEvent.employeeId} · ` : ""}
                  {selectedEvent.performedBySubjectId}
                </p>
                {selectedEvent.actorRole ? (
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    Role: {selectedEvent.actorRole}
                  </p>
                ) : null}
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-muted-foreground">Outcome &amp; Time</p>
                <p className="mt-1 font-medium tabular-nums">
                  {selectedEvent.result} · {formatTimestamp(selectedEvent.eventTimestamp)}
                </p>
              </div>
            </div>

            {selectedEvent.reason ? (
              <div className="rounded-lg border bg-muted/20 p-3">
                <p className="text-[10.5px] font-semibold uppercase tracking-[0.07em] text-muted-foreground/85">
                  Reason / Remarks
                </p>
                <p className="mt-1 text-foreground">{selectedEvent.reason}</p>
              </div>
            ) : null}

            {(selectedEvent.previousValues && Object.keys(selectedEvent.previousValues).length > 0) ||
            (selectedEvent.newValues && Object.keys(selectedEvent.newValues).length > 0) ? (
              <div className="rounded-lg border p-3">
                <p className="mb-2 text-[10.5px] font-semibold uppercase tracking-[0.07em] text-muted-foreground/85">
                  Before / After Changes
                </p>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b text-muted-foreground">
                        <th className="py-1.5 pr-3 font-medium">Field</th>
                        <th className="py-1.5 pr-3 font-medium">Previous Value</th>
                        <th className="py-1.5 font-medium">New Value</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Array.from(
                        new Set([
                          ...Object.keys(selectedEvent.previousValues ?? {}),
                          ...Object.keys(selectedEvent.newValues ?? {}),
                        ]),
                      ).map((field) => (
                        <tr key={field} className="border-b last:border-b-0">
                          <td className="py-1.5 pr-3 font-medium text-foreground">{field}</td>
                          <td className="py-1.5 pr-3 text-muted-foreground">
                            {JSON.stringify(selectedEvent.previousValues?.[field] ?? "—")}
                          </td>
                          <td className="py-1.5 text-foreground">
                            {JSON.stringify(selectedEvent.newValues?.[field] ?? "—")}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}

            {selectedEvent.correlationId ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/20 p-3">
                <span className="font-mono text-[11px] text-muted-foreground">
                  Correlation: {selectedEvent.correlationId}
                </span>
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() => setActiveCorrelationId(selectedEvent.correlationId)}
                >
                  <GitCommitHorizontal className="size-3.5" aria-hidden="true" />
                  <span>Trace Related</span>
                </Button>
              </div>
            ) : null}

            {activeCorrelationId && correlationQuery.data ? (
              <div className="space-y-1.5 rounded-lg border border-primary/30 p-3">
                <div className="flex items-center justify-between">
                  <p className="font-medium text-foreground">
                    Correlated Events ({correlationQuery.data.length})
                  </p>
                  <Button
                    type="button"
                    size="xs"
                    variant="ghost"
                    onClick={() => setActiveCorrelationId(null)}
                  >
                    Hide
                  </Button>
                </div>
                <div className="space-y-1">
                  {correlationQuery.data.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex flex-wrap items-center justify-between gap-2 border-b pb-1 text-[11px] last:border-b-0"
                    >
                      <span>
                        <span className="font-medium">{formatActionLabel(ev.action)}</span> ·{" "}
                        {ev.serviceName} · {ev.businessReference ?? `${ev.entityType} #${ev.entityId}`}
                      </span>
                      <span className="tabular-nums text-muted-foreground">
                        {ev.result} · {formatTimestamp(ev.eventTimestamp)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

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

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <Activity className="size-4 text-primary" aria-hidden="true" />
            <span>Audit Event Delivery Health</span>
          </CardTitle>
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={() => {
              void assetOutboxQuery.refetch();
              void maintenanceOutboxQuery.refetch();
            }}
          >
            <RefreshCw className="size-3.5" aria-hidden="true" />
            <span>Refresh</span>
          </Button>
        </CardHeader>
        <CardContent className="space-y-3 text-xs">
          <div className="grid gap-3 sm:grid-cols-2">
            {[assetOutboxQuery.data, maintenanceOutboxQuery.data].map((summary, idx) => (
              <div key={summary?.serviceName ?? idx} className="rounded-lg border p-3">
                <p className="font-medium text-foreground">
                  {summary?.serviceName ?? (idx === 0 ? "asset-service" : "maintenance-service")}
                </p>
                <div className="mt-2 flex flex-wrap gap-3 text-muted-foreground tabular-nums">
                  <span>Pending: <strong className="text-foreground">{summary?.pending ?? 0}</strong></span>
                  <span>Delivered: <strong className="text-foreground">{summary?.delivered ?? 0}</strong></span>
                  <span>Failed: <strong className={(summary?.failed ?? 0) > 0 ? "text-destructive" : "text-foreground"}>{summary?.failed ?? 0}</strong></span>
                </div>
              </div>
            ))}
          </div>
          {isSystemAdmin &&
          ((failedAssetOutboxQuery.data?.content.length ?? 0) > 0 ||
            (failedMaintOutboxQuery.data?.content.length ?? 0) > 0) ? (
            <div className="space-y-1.5 rounded-lg border border-destructive/30 p-3">
              <p className="font-medium text-destructive">Failed Deliveries</p>
              {(failedAssetOutboxQuery.data?.content ?? []).map((ev) => (
                <div key={`a-${ev.id}`} className="flex items-center justify-between gap-2">
                  <span className="truncate">{ev.serviceName} · {ev.action} ({ev.lastError ?? "error"})</span>
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={async () => {
                      await reportingServiceClient.retryAssetOutboxEvent(ev.id);
                      await queryClient.invalidateQueries({ queryKey: ["dashboard", "audit-outbox"] });
                    }}
                  >
                    Retry
                  </Button>
                </div>
              ))}
              {(failedMaintOutboxQuery.data?.content ?? []).map((ev) => (
                <div key={`m-${ev.id}`} className="flex items-center justify-between gap-2">
                  <span className="truncate">{ev.serviceName} · {ev.action} ({ev.lastError ?? "error"})</span>
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={async () => {
                      await reportingServiceClient.retryMaintenanceOutboxEvent(ev.id);
                      await queryClient.invalidateQueries({ queryKey: ["dashboard", "audit-outbox"] });
                    }}
                  >
                    Retry
                  </Button>
                </div>
              ))}
            </div>
          ) : null}
        </CardContent>
      </Card>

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