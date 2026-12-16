"use client";

import {
  Activity,
  Boxes,
  Building2,
  ClipboardCheck,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ResponsiveCardGrid } from "@/shared/components/data-display/responsive-card-grid";
import { DataTable, type DataTableColumn } from "@/shared/components/data-display/data-table";
import { StatusBadge } from "@/shared/components/data-display/status-badge";
import { FeedbackBanner } from "@/shared/components/feedback/feedback-banner";
import {
  useAssetsQuery,
  useAuditLogsQuery,
  useCategoriesQuery,
  useDepartmentsQuery,
  useEmployeesQuery,
  useMaintenanceRequestsQuery,
  useManagementSummaryQuery,
  usePendingDisposalApprovalsQuery,
  usePendingMaintenanceApprovalsQuery,
  useTransfersQuery,
} from "@/shared/hooks/use-dashboard-queries";
import {
  aggregateAssetCategoryDistribution,
  aggregateAssetConditionDistribution,
  aggregateAssetStatusDistribution,
  aggregateMaintenanceStatusDistribution,
} from "@/shared/utils/dashboard-metrics";
import type { Department } from "@/entities/department/model/department.types";
import { AssetSummaryWidget, RecentAssetsTableWidget } from "@/widgets/asset-summary";
import { DistributionChartWidget } from "@/widgets/charts";
import {
  DashboardSectionHeading,
  QuickActionsPanel,
  StatsOverviewGrid,
  type DashboardStatItem,
} from "@/widgets/dashboard-stats";
import { MaintenanceSummaryWidget } from "@/widgets/maintenance-summary";
import { RecentActivitiesWidget } from "@/widgets/recent-activities";
import {
  formatQueryError,
  formatTimestamp,
} from "@/features/dashboards/shared/format-error";

const DEPT_COLUMNS: readonly DataTableColumn<Department>[] = [
  {
    key: "code",
    header: "Code",
    cell: (row) => <span className="font-mono text-xs font-semibold">{row.code}</span>,
  },
  {
    key: "name",
    header: "Department",
    cell: (row) => row.name,
  },
  {
    key: "status",
    header: "Status",
    cell: (row) => (
      <StatusBadge
        label={row.active ? "ACTIVE" : "INACTIVE"}
        tone={row.active ? "success" : "neutral"}
      />
    ),
  },
];

export function AdminDashboard() {
  const summaryQuery = useManagementSummaryQuery();
  const departmentsQuery = useDepartmentsQuery({ page: 0, size: 50 });
  const employeesQuery = useEmployeesQuery({ page: 0, size: 100 });
  const categoriesQuery = useCategoriesQuery({ page: 0, size: 50 });
  const assetsQuery = useAssetsQuery({ page: 0, size: 100 });
  const maintenanceQuery = useMaintenanceRequestsQuery({ page: 0, size: 100 });
  const pendingTransfersQuery = useTransfersQuery({
    status: "PENDING_APPROVAL",
    page: 0,
    size: 5,
  });
  const pendingMaintApprovalsQuery = usePendingMaintenanceApprovalsQuery({
    page: 0,
    size: 5,
  });
  const pendingDisposalApprovalsQuery = usePendingDisposalApprovalsQuery({
    page: 0,
    size: 5,
  });
  const auditLogsQuery = useAuditLogsQuery({ page: 0, size: 8 });

  const assets = assetsQuery.data?.content ?? [];
  const maintenanceRequests = maintenanceQuery.data?.content ?? [];
  const departments = departmentsQuery.data?.content ?? [];
  const employees = employeesQuery.data?.content ?? [];
  const categories = categoriesQuery.data?.content ?? [];

  const totalPendingApprovals =
    (pendingTransfersQuery.data?.totalElements ?? 0) +
    (pendingMaintApprovalsQuery.data?.totalElements ?? 0) +
    (pendingDisposalApprovalsQuery.data?.totalElements ?? 0);

  const activeWorkOrders = maintenanceRequests.filter((r) =>
    ["ASSIGNED", "INSPECTED", "DIAGNOSED", "APPROVED", "IN_PROGRESS"].includes(
      r.status,
    ),
  ).length;

  const activeDeptsCount = departments.filter((d) => d.active).length;
  const activeEmployeesCount = employees.filter((e) => e.active).length;
  const activeCategoriesCount = categories.filter((c) => c.active).length;

  const stats: DashboardStatItem[] = [
    {
      id: "total-assets",
      title: "Total Registered Assets",
      value:
        summaryQuery.data?.totalAssets ?? assetsQuery.data?.totalElements ?? 0,
      description: "Across all active departments",
      icon: <Boxes className="size-4" aria-hidden="true" />,
      href: "/assets",
    },
    {
      id: "total-departments",
      title: "Departments & Classifications",
      value: `${activeDeptsCount} / ${activeCategoriesCount}`,
      description: `${departmentsQuery.data?.totalElements ?? 0} depts · ${categoriesQuery.data?.totalElements ?? 0} categories`,
      icon: <Building2 className="size-4" aria-hidden="true" />,
      href: "/admin/departments",
    },
    {
      id: "active-work-orders",
      title: "Active Workshop Orders",
      value: activeWorkOrders,
      description: `${summaryQuery.data?.totalMaintenanceRequests ?? maintenanceQuery.data?.totalElements ?? 0} total requests`,
      icon: <Wrench className="size-4" aria-hidden="true" />,
      href: "/maintenance",
    },
    {
      id: "pending-approvals",
      title: "Pending Approvals",
      value: totalPendingApprovals,
      description: "Transfers, major repairs, disposals",
      icon: <ClipboardCheck className="size-4" aria-hidden="true" />,
      href: "/manager",
    },
  ];

  const statusDist = aggregateAssetStatusDistribution(assets);
  const categoryDist = aggregateAssetCategoryDistribution(assets);
  const conditionDist = aggregateAssetConditionDistribution(assets);
  const maintenanceDist =
    aggregateMaintenanceStatusDistribution(maintenanceRequests);

  const activities = (auditLogsQuery.data?.content ?? []).map((log) => ({
    id: String(log.id),
    title: `${log.action} · ${log.entityType} #${log.entityId}`,
    actor: log.performedBySubjectId,
    serviceName: log.serviceName,
    result: log.result,
    timestamp: formatTimestamp(log.eventTimestamp),
  }));

  const statsLoading =
    summaryQuery.isLoading &&
    assetsQuery.isLoading &&
    departmentsQuery.isLoading;

  return (
    <div className="space-y-8">
      <DashboardSectionHeading
        id="overview"
        title="System Overview"
        description="Consolidated enterprise metrics across Asset, Maintenance, and Reporting microservices."
      />

      {summaryQuery.isError ? (
        <FeedbackBanner
          tone="warning"
          title="Executive summary partially unavailable"
          description={
            formatQueryError(summaryQuery.error) ??
            "Reporting summary service could not be reached."
          }
        />
      ) : null}

      <StatsOverviewGrid items={stats} loading={statsLoading} columns={4} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="size-4 text-primary" aria-hidden="true" />
              <span>Enterprise Lifecycle Counters</span>
            </CardTitle>
            <CardDescription>
              Authoritative totals reported by reporting-service.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg border p-3">
              <p className="text-xs text-muted-foreground">Assignments</p>
              <p className="mt-1 font-mono text-lg font-semibold">
                {summaryQuery.data?.totalAssignments ?? "—"}
              </p>
            </div>
            <div className="rounded-lg border p-3">
              <p className="text-xs text-muted-foreground">Transfers</p>
              <p className="mt-1 font-mono text-lg font-semibold">
                {summaryQuery.data?.totalTransfers ?? "—"}
              </p>
            </div>
            <div className="rounded-lg border p-3">
              <p className="text-xs text-muted-foreground">Disposals</p>
              <p className="mt-1 font-mono text-lg font-semibold">
                {summaryQuery.data?.totalDisposals ?? "—"}
              </p>
            </div>
            <div className="rounded-lg border p-3">
              <p className="text-xs text-muted-foreground">Audit Events</p>
              <p className="mt-1 font-mono text-lg font-semibold">
                {summaryQuery.data?.totalAuditEvents ?? "—"}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-dashed">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Activity className="size-4 text-muted-foreground" aria-hidden="true" />
              <span>Configuration &amp; User Directory Status</span>
            </CardTitle>
            <CardDescription>
              Readiness &amp; backend endpoint coverage
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-xs text-muted-foreground">
            <p className="text-foreground">
              <span className="font-semibold">Registered Employees:</span>{" "}
              {employeesQuery.data?.totalElements ?? 0} total (
              {activeEmployeesCount} active) via{" "}
              <code>/api/v1/employees</code>.
            </p>
            <p className="text-foreground">
              <span className="font-semibold">System Readiness:</span>{" "}
              {activeDeptsCount > 0 && activeCategoriesCount > 0
                ? "Active departments and classifications configured."
                : "Configure active departments & classifications to onboard assets."}
            </p>
            <p>
              Keycloak Admin API user provisioning (<code>/api/v1/users</code>)
              and cross-user realm role mutations remain managed in Keycloak (7
              realm roles active in config).
            </p>
          </CardContent>
        </Card>
      </div>

      <DashboardSectionHeading
        id="departments"
        title="Departments & Asset Overview"
        description="Organizational departments, categories, and asset distribution."
      />

      <ResponsiveCardGrid columns={2}>
        <DistributionChartWidget
          title="Asset Status Distribution"
          description="Live status breakdown from /api/v1/assets."
          data={statusDist}
          variant="donut"
          loading={assetsQuery.isLoading}
          error={formatQueryError(assetsQuery.error)}
          onRetry={() => void assetsQuery.refetch()}
        />
        <DistributionChartWidget
          title="Assets by Category"
          description={`${categories.length} configured categories across registered assets.`}
          data={categoryDist}
          variant="bar"
          loading={assetsQuery.isLoading}
          error={formatQueryError(assetsQuery.error)}
          onRetry={() => void assetsQuery.refetch()}
        />
      </ResponsiveCardGrid>

      <ResponsiveCardGrid columns={2}>
        <AssetSummaryWidget
          title="Asset Condition Summary"
          description="Physical condition distribution across registered assets."
          items={conditionDist.map((item) => ({
            status: item.label,
            count: item.count,
            tone: item.tone,
          }))}
          loading={assetsQuery.isLoading}
          error={formatQueryError(assetsQuery.error)}
          onRetry={() => void assetsQuery.refetch()}
        />
        <Card>
          <CardHeader>
            <CardTitle>Departments Overview</CardTitle>
            <CardDescription>
              Configured organizational departments from /api/v1/departments.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <DataTable
              columns={DEPT_COLUMNS}
              data={departments.slice(0, 6)}
              rowKey={(d) => d.id}
              loading={departmentsQuery.isLoading}
              error={formatQueryError(departmentsQuery.error)}
              onRetry={() => void departmentsQuery.refetch()}
              emptyTitle="No departments configured"
              emptyDescription="No department records returned from asset-service."
              caption="Departments overview"
            />
          </CardContent>
        </Card>
      </ResponsiveCardGrid>

      <RecentAssetsTableWidget
        title="Recently Registered Assets"
        description="Most recent records returned by /api/v1/assets."
        assets={assets.slice(0, 5)}
        loading={assetsQuery.isLoading}
        error={formatQueryError(assetsQuery.error)}
        onRetry={() => void assetsQuery.refetch()}
      />

      <DashboardSectionHeading
        id="maintenance"
        title="Workshop & Operational Activity"
        description="Internal maintenance stages and immutable system audit trail."
      />

      <ResponsiveCardGrid columns={2}>
        <MaintenanceSummaryWidget
          items={maintenanceDist.map((item) => ({
            label: item.label,
            count: item.count,
            tone: item.tone,
          }))}
          loading={maintenanceQuery.isLoading}
          error={formatQueryError(maintenanceQuery.error)}
          onRetry={() => void maintenanceQuery.refetch()}
        />
        <RecentActivitiesWidget
          items={activities}
          loading={auditLogsQuery.isLoading}
          error={formatQueryError(auditLogsQuery.error)}
          onRetry={() => void auditLogsQuery.refetch()}
        />
      </ResponsiveCardGrid>

      <QuickActionsPanel
        actions={[
          {
            id: "qa-admin-depts",
            label: "Departments",
            description: "Register, edit, view details, and deactivate departments",
            href: "/admin/departments",
          },
          {
            id: "qa-admin-cls",
            label: "Asset Classifications",
            description: "Create, update, and deactivate asset classifications",
            href: "/admin/classifications",
          },
          {
            id: "qa-admin-master",
            label: "Master Data Catalog",
            description: "Manage spare parts catalog and inspect domain enums",
            href: "/admin/master-data",
          },
          {
            id: "qa-admin-roles",
            label: "Role Management",
            description: "Inspect all seven Asset-ERP realm roles & permissions",
            href: "/admin/roles",
          },
          {
            id: "qa-admin-audit",
            label: "Audit Logs",
            description: "Filter immutable events and user activity trails",
            href: "/admin/audit",
          },
          {
            id: "qa-admin-sysinfo",
            label: "System Information",
            description: "Check live gateway, Eureka, services, and Keycloak health",
            href: "/admin/system-info",
          },
        ]}
        unavailableActions={[
          {
            id: "ua-employees",
            label: "Employee & User Account CRUD",
            note: "No backend /api/v1/employees, /api/v1/users, or Keycloak Admin proxy exists",
          },
        ]}
      />
    </div>
  );
}

