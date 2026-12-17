"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { AssetAssignment } from "@/entities/assignment/model/assignment.types";
import type { DisposalRequest } from "@/entities/disposal/model/disposal.types";
import type { MaintenanceRequest } from "@/entities/maintenance/model/maintenance.types";
import type { AssetTransfer } from "@/entities/transfer/model/transfer.types";
import { formatQueryError } from "@/features/dashboards/shared/format-error";
import {
  DataTable,
  type DataTableColumn,
} from "@/shared/components/data-display/data-table";
import {
  Pagination,
  usePagination,
} from "@/shared/components/pagination";
import { WorkflowStatusBadge } from "@/shared/components/workflow/status-helpers";
import {
  useAssignmentsQuery,
  useDisposalRequestsQuery,
  useMaintenanceRequestsQuery,
  useTransfersQuery,
} from "@/shared/hooks/use-dashboard-queries";

export function AuditorHistoriesWorkspace() {
  const [tab, setTab] = useState("assignments");
  const assignPagination = usePagination(10);
  const transferPagination = usePagination(10);
  const disposalPagination = usePagination(10);
  const maintPagination = usePagination(10);

  const assignmentsQuery = useAssignmentsQuery({
    page: assignPagination.page,
    size: assignPagination.size,
  });
  const transfersQuery = useTransfersQuery({
    page: transferPagination.page,
    size: transferPagination.size,
  });
  const disposalsQuery = useDisposalRequestsQuery({
    page: disposalPagination.page,
    size: disposalPagination.size,
  });
  const maintenanceQuery = useMaintenanceRequestsQuery({
    page: maintPagination.page,
    size: maintPagination.size,
  });

  const assignmentCols: readonly DataTableColumn<AssetAssignment>[] = [
    {
      key: "asset",
      header: "Asset",
      cell: (row) => (
        <Link
          href={`/auditor/assets/${row.assetId}`}
          className="font-mono text-xs font-semibold text-primary hover:underline"
        >
          {row.assetTag} — {row.assetName}
        </Link>
      ),
    },
    {
      key: "custodian",
      header: "Dept & Custodian",
      cell: (row) => (
        <span className="text-xs">
          {row.departmentCode} · <span className="font-mono">{row.custodianSubjectId}</span>
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (row) => <WorkflowStatusBadge status={row.status} />,
    },
    {
      key: "dates",
      header: "Timeline",
      cell: (row) => (
        <span className="text-xs text-muted-foreground">
          Assigned {new Date(row.assignedAt).toLocaleDateString()}
          {row.endedAt ? ` · Ended ${new Date(row.endedAt).toLocaleDateString()}` : ""}
        </span>
      ),
    },
  ];

  const transferCols: readonly DataTableColumn<AssetTransfer>[] = [
    {
      key: "asset",
      header: "Asset",
      cell: (row) => (
        <Link
          href={`/auditor/assets/${row.assetId}`}
          className="font-mono text-xs font-semibold text-primary hover:underline"
        >
          #{row.id} · {row.assetTag}
        </Link>
      ),
    },
    {
      key: "route",
      header: "Movement",
      cell: (row) => (
        <span className="text-xs">
          {row.fromDepartmentCode} → {row.toDepartmentCode} ({row.toCustodianSubjectId})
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
        <span className="text-xs text-muted-foreground">
          {row.decisionNotes ?? row.reason}
        </span>
      ),
    },
  ];

  const disposalCols: readonly DataTableColumn<DisposalRequest>[] = [
    {
      key: "asset",
      header: "Asset",
      cell: (row) => (
        <Link
          href={`/auditor/assets/${row.assetId}`}
          className="font-mono text-xs font-semibold text-primary hover:underline"
        >
          #{row.id} · {row.assetTag} — {row.assetName}
        </Link>
      ),
    },
    {
      key: "reason",
      header: "Reason",
      cell: (row) => <span className="text-xs">{row.reason}</span>,
    },
    {
      key: "status",
      header: "Status",
      cell: (row) => <WorkflowStatusBadge status={row.status} />,
    },
    {
      key: "decision",
      header: "Decision Notes",
      cell: (row) => (
        <span className="text-xs text-muted-foreground">
          {row.decisionNotes ?? "—"}
        </span>
      ),
    },
  ];

  const maintenanceCols: readonly DataTableColumn<MaintenanceRequest>[] = [
    {
      key: "ref",
      header: "Request & Asset",
      cell: (row) => (
        <Link
          href={`/auditor/assets/${row.assetId}`}
          className="font-mono text-xs font-semibold text-primary hover:underline"
        >
          {row.requestReference} ({row.assetTagSnapshot})
        </Link>
      ),
    },
    {
      key: "problem",
      header: "Problem Description",
      cell: (row) => <span className="text-xs">{row.problemDescription}</span>,
    },
    {
      key: "priority",
      header: "Priority",
      cell: (row) => <WorkflowStatusBadge status={row.priority} />,
    },
    {
      key: "status",
      header: "Status",
      cell: (row) => <WorkflowStatusBadge status={row.status} />,
    },
  ];

  return (
    <Tabs value={tab} onValueChange={setTab} className="space-y-4">
      <TabsList>
        <TabsTrigger value="assignments">Assignments</TabsTrigger>
        <TabsTrigger value="transfers">Transfers</TabsTrigger>
        <TabsTrigger value="disposals">Disposals</TabsTrigger>
        <TabsTrigger value="maintenance">Maintenance</TabsTrigger>
      </TabsList>

      <TabsContent value="assignments">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Read-Only Assignment History</CardTitle>
            <CardDescription>Click any asset tag to open its full lifecycle audit page.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <DataTable
              columns={assignmentCols}
              data={assignmentsQuery.data?.content ?? []}
              rowKey={(r) => String(r.id)}
              isLoading={assignmentsQuery.isLoading}
              errorMessage={formatQueryError(assignmentsQuery.error)}
              onRetry={() => void assignmentsQuery.refetch()}
              emptyTitle="No assignments recorded"
              emptyDescription="Assignment records will appear here."
            />
            <Pagination
              page={assignPagination.page}
              pageSize={assignPagination.size}
              totalPages={assignmentsQuery.data?.totalPages ?? 0}
              totalElements={assignmentsQuery.data?.totalElements ?? 0}
              onPageChange={assignPagination.setPage}
              onPageSizeChange={assignPagination.setSize}
              itemLabel="assignments"
              isLoading={assignmentsQuery.isFetching}
            />
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="transfers">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Read-Only Transfer History</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <DataTable
              columns={transferCols}
              data={transfersQuery.data?.content ?? []}
              rowKey={(r) => String(r.id)}
              isLoading={transfersQuery.isLoading}
              errorMessage={formatQueryError(transfersQuery.error)}
              onRetry={() => void transfersQuery.refetch()}
              emptyTitle="No transfer records"
              emptyDescription="Inter-departmental transfer records appear here."
            />
            <Pagination
              page={transferPagination.page}
              pageSize={transferPagination.size}
              totalPages={transfersQuery.data?.totalPages ?? 0}
              totalElements={transfersQuery.data?.totalElements ?? 0}
              onPageChange={transferPagination.setPage}
              onPageSizeChange={transferPagination.setSize}
              itemLabel="transfers"
              isLoading={transfersQuery.isFetching}
            />
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="disposals">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Read-Only Disposal History</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <DataTable
              columns={disposalCols}
              data={disposalsQuery.data?.content ?? []}
              rowKey={(r) => String(r.id)}
              isLoading={disposalsQuery.isLoading}
              errorMessage={formatQueryError(disposalsQuery.error)}
              onRetry={() => void disposalsQuery.refetch()}
              emptyTitle="No disposal records"
              emptyDescription="Disposal authorizations and completions appear here."
            />
            <Pagination
              page={disposalPagination.page}
              pageSize={disposalPagination.size}
              totalPages={disposalsQuery.data?.totalPages ?? 0}
              totalElements={disposalsQuery.data?.totalElements ?? 0}
              onPageChange={disposalPagination.setPage}
              onPageSizeChange={disposalPagination.setSize}
              itemLabel="disposals"
              isLoading={disposalsQuery.isFetching}
            />
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="maintenance">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Read-Only Maintenance History</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <DataTable
              columns={maintenanceCols}
              data={maintenanceQuery.data?.content ?? []}
              rowKey={(r) => String(r.id)}
              isLoading={maintenanceQuery.isLoading}
              errorMessage={formatQueryError(maintenanceQuery.error)}
              onRetry={() => void maintenanceQuery.refetch()}
              emptyTitle="No maintenance requests"
              emptyDescription="Internal workshop maintenance history appears here."
            />
            <Pagination
              page={maintPagination.page}
              pageSize={maintPagination.size}
              totalPages={maintenanceQuery.data?.totalPages ?? 0}
              totalElements={maintenanceQuery.data?.totalElements ?? 0}
              onPageChange={maintPagination.setPage}
              onPageSizeChange={maintPagination.setSize}
              itemLabel="maintenance requests"
              isLoading={maintenanceQuery.isFetching}
            />
          </CardContent>
        </Card>
      </TabsContent>
    </Tabs>
  );
}
