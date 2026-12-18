"use client";

import { useMemo, useState } from "react";
import {
  Activity,
  Archive,
  ArrowLeftRight,
  Boxes,
  FileSearch,
  Wrench,
} from "lucide-react";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { AuditLog, ReportRecord } from "@/entities/reporting/model/reporting.types";
import type { DisposalRequest } from "@/entities/disposal/model/disposal.types";
import type { AssetTransfer } from "@/entities/transfer/model/transfer.types";
import {
  DataTable,
  type DataTableColumn,
} from "@/shared/components/data-display/data-table";
import { ResponsiveCardGrid } from "@/shared/components/data-display/responsive-card-grid";
import { StatusBadge } from "@/shared/components/data-display/status-badge";
import { FilterToolbar } from "@/shared/components/forms/filter-toolbar";
import { SearchInput } from "@/shared/components/forms/search-input";
import {
  Pagination,
  usePagination,
} from "@/shared/components/pagination";
import {
  useAssetsQuery,
  useAssignmentsQuery,
  useAuditLogsQuery,
  useDisposalRequestsQuery,
  useMaintenanceRequestsQuery,
  useManagementSummaryQuery,
  useReportHistoryQuery,
  useTransfersQuery,
} from "@/shared/hooks/use-dashboard-queries";
import {
  aggregateAssetConditionDistribution,
  aggregateAssetStatusDistribution,
  aggregateDepartmentAssetDistribution,
} from "@/shared/utils/dashboard-metrics";
import { DepartmentAssetSummaryWidget } from "@/widgets/asset-summary";
import { DistributionChartWidget } from "@/widgets/charts";
import {
  DashboardSectionHeading,
  QuickActionsPanel,
  StatsOverviewGrid,
  type DashboardStatItem,
} from "@/widgets/dashboard-stats";
import { WorkOrdersTableWidget } from "@/widgets/maintenance-summary";
import {
  formatQueryError,
  formatTimestamp,
} from "@/features/dashboards/shared/format-error";

const AUDIT_COLUMNS: readonly DataTableColumn<AuditLog>[] = [
  {
    key: "action",
    header: "Action",
    cell: (row) => (
      <div>
        <div className="font-mono text-xs font-semibold">{row.action}</div>
        <div className="text-xs text-muted-foreground">
          {row.entityType} #{row.entityId}
        </div>
      </div>
    ),
  },
  {
    key: "service",
    header: "Service",
    cell: (row) => (
      <span className="font-mono text-xs">{row.serviceName}</span>
    ),
  },
  {
    key: "actor",
    header: "Performed By",
    cell: (row) => (
      <span className="font-mono text-xs text-muted-foreground">
        {row.performedBySubjectId}
      </span>
    ),
  },
  {
    key: "result",
    header: "Result",
    cell: (row) => (
      <StatusBadge
        label={row.result}
        tone={row.result === "SUCCESS" ? "success" : "warning"}
      />
    ),
  },
  {
    key: "time",
    header: "Timestamp",
    cell: (row) => (
      <span className="text-xs text-muted-foreground">
        {formatTimestamp(row.eventTimestamp)}
      </span>
    ),
  },
];

const REPORT_HISTORY_COLUMNS: readonly DataTableColumn<ReportRecord>[] = [
  {
    key: "ref",
    header: "Reference",
    cell: (row) => (
      <span className="font-mono text-xs font-semibold">
        {row.reportReference}
      </span>
    ),
  },
  {
    key: "type",
    header: "Report Type",
    cell: (row) => row.reportType,
  },
  {
    key: "count",
    header: "Records",
    cell: (row) => <span className="font-mono text-xs">{row.recordCount}</span>,
  },
  {
    key: "status",
    header: "Status",
    cell: (row) => (
      <StatusBadge
        label={row.status}
        tone={row.status === "GENERATED" ? "success" : "danger"}
      />
    ),
  },
  {
    key: "generatedAt",
    header: "Generated",
    cell: (row) => (
      <span className="text-xs text-muted-foreground">
        {formatTimestamp(row.generatedAt)}
      </span>
    ),
  },
];

const TRANSFER_COLUMNS: readonly DataTableColumn<AssetTransfer>[] = [
  {
    key: "tag",
    header: "Asset",
    cell: (row) => (
      <span className="font-mono text-xs font-semibold">{row.assetTag}</span>
    ),
  },
  {
    key: "route",
    header: "Department Transfer",
    cell: (row) => (
      <span className="text-xs">
        {row.fromDepartmentCode} → {row.toDepartmentCode}
      </span>
    ),
  },
  {
    key: "status",
    header: "Status",
    cell: (row) => (
      <StatusBadge label={row.status.replaceAll("_", " ")} tone="info" />
    ),
  },
];

const DISPOSAL_COLUMNS: readonly DataTableColumn<DisposalRequest>[] = [
  {
    key: "tag",
    header: "Asset",
    cell: (row) => (
      <span className="font-mono text-xs font-semibold">{row.assetTag}</span>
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
    cell: (row) => (
      <StatusBadge label={row.status.replaceAll("_", " ")} tone="neutral" />
    ),
  },
];

export function AuditorDashboard() {
  const [serviceFilter, setServiceFilter] = useState("ALL");
  const [actionFilter, setActionFilter] = useState("");
  const auditPagination = usePagination(10);
  const transferPagination = usePagination(10);
  const disposalPagination = usePagination(10);
  const maintenancePagination = usePagination(10);
  const reportHistoryPagination = usePagination(10);

  const summaryQuery = useManagementSummaryQuery();
  const assetsQuery = useAssetsQuery({ page: 0, size: 100 });
  const assignmentsQuery = useAssignmentsQuery({ page: 0, size: 1 });
  const transfersQuery = useTransfersQuery({
    page: transferPagination.page,
    size: transferPagination.size,
  });
  const disposalsQuery = useDisposalRequestsQuery({
    page: disposalPagination.page,
    size: disposalPagination.size,
  });
  const maintenanceQuery = useMaintenanceRequestsQuery({
    page: maintenancePagination.page,
    size: maintenancePagination.size,
  });
  const auditLogsQuery = useAuditLogsQuery({
    serviceName: serviceFilter === "ALL" ? undefined : serviceFilter,
    action: actionFilter.trim() || undefined,
    page: auditPagination.page,
    size: auditPagination.size,
  });
  const reportHistoryQuery = useReportHistoryQuery({
    page: reportHistoryPagination.page,
    size: reportHistoryPagination.size,
  });

  const assets = useMemo(
    () => assetsQuery.data?.content ?? [],
    [assetsQuery.data],
  );

  const stats: DashboardStatItem[] = [
    {
      id: "aud-assets",
      title: "Registered Assets",
      value:
        summaryQuery.data?.totalAssets ?? assetsQuery.data?.totalElements ?? 0,
      description: `${summaryQuery.data?.totalAssignments ?? assignmentsQuery.data?.totalElements ?? 0} total assignments`,
      icon: <Boxes className="size-4" aria-hidden="true" />,
      href: "#accountability",
    },
    {
      id: "aud-transfers",
      title: "Asset Transfers",
      value:
        summaryQuery.data?.totalTransfers ??
        transfersQuery.data?.totalElements ??
        0,
      description: "Tracked inter-department movements",
      icon: <ArrowLeftRight className="size-4" aria-hidden="true" />,
      href: "#lifecycle-history",
    },
    {
      id: "aud-maintenance",
      title: "Maintenance & Disposals",
      value: `${summaryQuery.data?.totalMaintenanceRequests ?? maintenanceQuery.data?.totalElements ?? 0} / ${summaryQuery.data?.totalDisposals ?? disposalsQuery.data?.totalElements ?? 0}`,
      description: "Workshop jobs / disposal records",
      icon: <Wrench className="size-4" aria-hidden="true" />,
      href: "#lifecycle-history",
    },
    {
      id: "aud-events",
      title: "Immutable Audit Events",
      value:
        summaryQuery.data?.totalAuditEvents ??
        auditLogsQuery.data?.totalElements ??
        0,
      description: "Read-only centralized audit log",
      icon: <Activity className="size-4" aria-hidden="true" />,
      accent: "orange",
      href: "#audit-logs",
    },
  ];

  return (
    <div className="space-y-8">
      <DashboardSectionHeading
        id="accountability"
        title="Audit & Asset Accountability Overview"
        description="Read-only compliance monitoring across asset statuses, conditions, departments, transfers, disposals, and immutable audit logs."
      />

      <StatsOverviewGrid items={stats} loading={summaryQuery.isLoading} columns={4} />

      <ResponsiveCardGrid columns={3}>
        <DistributionChartWidget
          title="Asset Status Accountability"
          description="Current status counts across asset registry."
          data={aggregateAssetStatusDistribution(assets)}
          variant="donut"
          loading={assetsQuery.isLoading}
          error={formatQueryError(assetsQuery.error)}
          onRetry={() => void assetsQuery.refetch()}
        />
        <DistributionChartWidget
          title="Asset Condition Review"
          description="Condition classification breakdown."
          data={aggregateAssetConditionDistribution(assets)}
          variant="bar"
          loading={assetsQuery.isLoading}
          error={formatQueryError(assetsQuery.error)}
          onRetry={() => void assetsQuery.refetch()}
        />
        <DepartmentAssetSummaryWidget
          title="Department Distribution"
          description="Registered asset count by department."
          items={aggregateDepartmentAssetDistribution(assets)}
          loading={assetsQuery.isLoading}
          error={formatQueryError(assetsQuery.error)}
          onRetry={() => void assetsQuery.refetch()}
        />
      </ResponsiveCardGrid>

      <div id="audit-logs" className="scroll-mt-20">
        <Card>
          <CardHeader className="space-y-3">
            <CardTitle className="flex items-center gap-2">
              <FileSearch className="size-4 text-primary" aria-hidden="true" />
              <span>Immutable Audit Log Trail</span>
            </CardTitle>
            <CardDescription>
              Read-only audit stream from /api/v1/audit/logs. Filter by origin service or action name.
            </CardDescription>
            <FilterToolbar>
              <div className="w-full sm:max-w-xs">
                <SearchInput
                  value={actionFilter}
                  onChange={(value) => {
                    setActionFilter(value);
                    auditPagination.resetPage();
                  }}
                  placeholder="Filter by action (e.g. REGISTER_ASSET)..."
                  label="Filter audit logs by action"
                />
              </div>
              <Select
                value={serviceFilter}
                onValueChange={(v) => {
                  setServiceFilter(v ?? "ALL");
                  auditPagination.resetPage();
                }}
              >
                <SelectTrigger aria-label="Filter by microservice" className="w-full sm:w-52">
                  <SelectValue placeholder="All services" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Services</SelectItem>
                  <SelectItem value="asset-service">asset-service</SelectItem>
                  <SelectItem value="maintenance-service">
                    maintenance-service
                  </SelectItem>
                  <SelectItem value="reporting-service">
                    reporting-service
                  </SelectItem>
                </SelectContent>
              </Select>
            </FilterToolbar>
          </CardHeader>
          <CardContent className="space-y-4">
            <DataTable
              columns={AUDIT_COLUMNS}
              data={auditLogsQuery.data?.content ?? []}
              rowKey={(log) => log.id}
              loading={auditLogsQuery.isLoading}
              error={formatQueryError(auditLogsQuery.error)}
              onRetry={() => void auditLogsQuery.refetch()}
              emptyTitle="No matching audit events"
              emptyDescription="No audit logs matched the selected filters."
              caption="Audit logs"
            />
            <Pagination
              page={auditPagination.page}
              pageSize={auditPagination.size}
              totalPages={auditLogsQuery.data?.totalPages ?? 0}
              totalElements={auditLogsQuery.data?.totalElements ?? 0}
              onPageChange={auditPagination.setPage}
              onPageSizeChange={auditPagination.setSize}
              itemLabel="audit events"
              isLoading={auditLogsQuery.isFetching}
            />
          </CardContent>
        </Card>
      </div>

      <div id="lifecycle-history" className="scroll-mt-20 space-y-4">
        <DashboardSectionHeading
          title="Lifecycle Accountability Records"
          description="Read-only inspection of recent transfers, disposals, and internal workshop activity."
        />
        <Tabs defaultValue="transfers" className="space-y-4">
          <TabsList>
            <TabsTrigger value="transfers">Transfers</TabsTrigger>
            <TabsTrigger value="disposals">Disposals</TabsTrigger>
            <TabsTrigger value="maintenance">Maintenance</TabsTrigger>
          </TabsList>

          <TabsContent value="transfers">
            <Card>
              <CardHeader>
                <CardTitle>Transfer History</CardTitle>
                <CardDescription>Read-only transfer audit records.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <DataTable
                  columns={TRANSFER_COLUMNS}
                  data={transfersQuery.data?.content ?? []}
                  rowKey={(t) => t.id}
                  loading={transfersQuery.isLoading}
                  error={formatQueryError(transfersQuery.error)}
                  onRetry={() => void transfersQuery.refetch()}
                  emptyTitle="No transfer history"
                  emptyDescription="No transfer records returned."
                  caption="Transfer history"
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
                <CardTitle className="flex items-center gap-2 text-base">
                  <Archive className="size-4 text-primary" aria-hidden="true" />
                  <span>Disposal Records</span>
                </CardTitle>
                <CardDescription>Read-only disposal request history.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <DataTable
                  columns={DISPOSAL_COLUMNS}
                  data={disposalsQuery.data?.content ?? []}
                  rowKey={(d) => d.id}
                  loading={disposalsQuery.isLoading}
                  error={formatQueryError(disposalsQuery.error)}
                  onRetry={() => void disposalsQuery.refetch()}
                  emptyTitle="No disposal records"
                  emptyDescription="No disposal requests returned."
                  caption="Disposal history"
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
            <WorkOrdersTableWidget
              title="Maintenance History"
              description="Read-only internal workshop maintenance log."
              requests={maintenanceQuery.data?.content ?? []}
              loading={maintenanceQuery.isLoading}
              error={formatQueryError(maintenanceQuery.error)}
              onRetry={() => void maintenanceQuery.refetch()}
              footer={
                <Pagination
                  page={maintenancePagination.page}
                  pageSize={maintenancePagination.size}
                  totalPages={maintenanceQuery.data?.totalPages ?? 0}
                  totalElements={maintenanceQuery.data?.totalElements ?? 0}
                  onPageChange={maintenancePagination.setPage}
                  onPageSizeChange={maintenancePagination.setSize}
                  itemLabel="maintenance requests"
                  isLoading={maintenanceQuery.isFetching}
                />
              }
            />
          </TabsContent>
        </Tabs>
      </div>

      <div id="reports" className="scroll-mt-20">
        <Card>
          <CardHeader>
            <CardTitle>Generated Report History</CardTitle>
            <CardDescription>
              Audit log of compliance reports recorded in /api/v1/reports/history.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <DataTable
              columns={REPORT_HISTORY_COLUMNS}
              data={reportHistoryQuery.data?.content ?? []}
              rowKey={(r) => r.id}
              loading={reportHistoryQuery.isLoading}
              error={formatQueryError(reportHistoryQuery.error)}
              onRetry={() => void reportHistoryQuery.refetch()}
              emptyTitle="No generated reports yet"
              emptyDescription="Compliance report execution records will appear here."
              caption="Report generation history"
            />
            <Pagination
              page={reportHistoryPagination.page}
              pageSize={reportHistoryPagination.size}
              totalPages={reportHistoryQuery.data?.totalPages ?? 0}
              totalElements={reportHistoryQuery.data?.totalElements ?? 0}
              onPageChange={reportHistoryPagination.setPage}
              onPageSizeChange={reportHistoryPagination.setSize}
              itemLabel="report runs"
              isLoading={reportHistoryQuery.isFetching}
            />
          </CardContent>
        </Card>
      </div>

      <QuickActionsPanel
        title="Read-Only Audit Workspaces"
        description="Navigate across read-only asset accountability, operational histories, and compliance reports."
        actions={[
          {
            id: "qa-aud-assets",
            label: "Asset Register & Lifecycle",
            description: "Inspect read-only register and asset lifecycle reports",
            href: "/auditor/assets",
          },
          {
            id: "qa-aud-histories",
            label: "Operational Histories",
            description: "Review assignment, transfer, disposal, and maintenance trails",
            href: "/auditor/histories",
          },
          {
            id: "qa-aud-reports",
            label: "Compliance Reports & Audit Trail",
            description: "Run inventory/condition/disposal reports and audit queries",
            href: "/auditor/reports",
          },
        ]}
        unavailableActions={[
          {
            id: "ua-aud-export",
            label: "PDF / CSV File Download",
            note: "Reporting Service returns JSON tables; no file export endpoint exists",
          },
        ]}
      />
    </div>
  );
}

