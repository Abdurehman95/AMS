"use client";

import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AdminAnalyticsToolbar } from "@/features/dashboards/admin/components/admin-analytics-toolbar";
import { AdminKpiGrid } from "@/features/dashboards/admin/components/admin-kpi-grid";
import { AdminMaintenanceAndLifecyclePanel } from "@/features/dashboards/admin/components/admin-maintenance-panel";
import {
  AdminMonitoringRow,
  type AdminPendingActivityItem,
} from "@/features/dashboards/admin/components/admin-monitoring-row";
import { AdminOrgAccessRow } from "@/features/dashboards/admin/components/admin-org-access-row";
import {
  formatQueryError,
  formatTimestamp,
} from "@/features/dashboards/shared/format-error";
import { fetchKeycloakDirectoryUsers } from "@/services/rbac-service";
import { ResponsiveCardGrid } from "@/shared/components/data-display/responsive-card-grid";
import { FeedbackBanner } from "@/shared/components/feedback/feedback-banner";
import {
  useAssetsQuery,
  useAssignmentsQuery,
  useAuditLogsQuery,
  useCategoriesQuery,
  useDepartmentsQuery,
  useDisposalRequestsQuery,
  useEmployeesQuery,
  useMaintenanceRequestsQuery,
  useManagementSummaryQuery,
  usePendingDisposalApprovalsQuery,
  usePendingMaintenanceApprovalsQuery,
  useSoftwareSummaryQuery,
  useTransfersQuery,
} from "@/shared/hooks/use-dashboard-queries";
import {
  aggregateActorCategoryDistribution,
  aggregateAssetCategoryDistribution,
  aggregateAssetConditionDistribution,
  aggregateAssetStatusDistribution,
  aggregateDepartmentAssetDistribution,
  aggregateMaintenanceStatusDistribution,
  buildDepartmentAnalytics,
  computeMaintenancePerformance,
  isWithinDateRange,
  type AnalyticsDateRange,
  type ChartDatum,
} from "@/shared/utils/dashboard-metrics";
import { RecentAssetsTableWidget } from "@/widgets/asset-summary";
import { DistributionChartWidget } from "@/widgets/charts";
import {
  DashboardSectionHeading,
  QuickActionsPanel,
} from "@/widgets/dashboard-stats";

type ChartFilter =
  | { kind: "category"; value: string; label: string }
  | { kind: "condition"; value: string; label: string }
  | { kind: "status"; value: string; label: string }
  | { kind: "department"; value: string; label: string }
  | null;

interface AdminDashboardProps {
  currentDateLabel?: string;
}

export function AdminDashboard({ currentDateLabel }: AdminDashboardProps) {
  const queryClient = useQueryClient();
  const [departmentFilter, setDepartmentFilter] = useState<string>("ALL");
  const [dateRange, setDateRange] = useState<AnalyticsDateRange>("ALL");
  const [chartFilter, setChartFilter] = useState<ChartFilter>(null);
  const [seenNotificationIds, setSeenNotificationIds] = useState<Set<number>>(
    () => new Set(),
  );

  const fallbackDateLabel = useMemo(
    () =>
      currentDateLabel ??
      new Intl.DateTimeFormat("en-US", {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
      }).format(new Date()),
    [currentDateLabel],
  );

  const summaryQuery = useManagementSummaryQuery();
  const departmentsQuery = useDepartmentsQuery({ page: 0, size: 100 });
  const employeesQuery = useEmployeesQuery({ page: 0, size: 100 });
  const categoriesQuery = useCategoriesQuery({ page: 0, size: 100 });
  const assetsQuery = useAssetsQuery({ page: 0, size: 100 });
  const extraAssetsQuery = useQuery({
    queryKey: [
      "admin",
      "dashboard",
      "assets-extra-pages",
      assetsQuery.data?.totalPages ?? 1,
    ],
    queryFn: async () => {
      const totalPages = Math.min(assetsQuery.data?.totalPages ?? 1, 10);
      const { assetServiceClient } = await import("@/services/asset-service");
      const pages = await Promise.all(
        Array.from({ length: Math.max(0, totalPages - 1) }, (_, idx) =>
          assetServiceClient.listAssets({ page: idx + 1, size: 100 }),
        ),
      );
      return pages.flatMap((res) => res.data.content ?? []);
    },
    enabled: (assetsQuery.data?.totalPages ?? 1) > 1,
    staleTime: 60_000,
  });
  const assignmentsQuery = useAssignmentsQuery({ page: 0, size: 100 });
  const maintenanceQuery = useMaintenanceRequestsQuery({ page: 0, size: 100 });
  const transfersQuery = useTransfersQuery({ page: 0, size: 100 });
  const disposalsQuery = useDisposalRequestsQuery({ page: 0, size: 100 });
  const pendingTransfersQuery = useTransfersQuery({
    status: "PENDING_APPROVAL",
    page: 0,
    size: 10,
  });
  const pendingMaintApprovalsQuery = usePendingMaintenanceApprovalsQuery({
    page: 0,
    size: 10,
  });
  const pendingDisposalApprovalsQuery = usePendingDisposalApprovalsQuery({
    page: 0,
    size: 10,
  });
  const auditLogsQuery = useAuditLogsQuery({ page: 0, size: 12 });
  const softwareSummaryQuery = useSoftwareSummaryQuery();

  const keycloakUsersQuery = useQuery({
    queryKey: ["admin", "dashboard", "keycloak-users"],
    queryFn: () => fetchKeycloakDirectoryUsers(),
    retry: false,
    staleTime: 60_000,
  });

  const departments = useMemo(
    () => departmentsQuery.data?.content ?? [],
    [departmentsQuery.data],
  );
  const employees = useMemo(
    () => employeesQuery.data?.content ?? [],
    [employeesQuery.data],
  );
  const categories = useMemo(
    () => categoriesQuery.data?.content ?? [],
    [categoriesQuery.data],
  );
  const allAssets = useMemo(
    () => [
      ...(assetsQuery.data?.content ?? []),
      ...(extraAssetsQuery.data ?? []),
    ],
    [assetsQuery.data, extraAssetsQuery.data],
  );
  const allAssignments = useMemo(
    () => assignmentsQuery.data?.content ?? [],
    [assignmentsQuery.data],
  );
  const allMaintenance = useMemo(
    () => maintenanceQuery.data?.content ?? [],
    [maintenanceQuery.data],
  );
  const allTransfers = useMemo(
    () => transfersQuery.data?.content ?? [],
    [transfersQuery.data],
  );
  const allDisposals = useMemo(
    () => disposalsQuery.data?.content ?? [],
    [disposalsQuery.data],
  );
  const auditLogs = useMemo(
    () => auditLogsQuery.data?.content ?? [],
    [auditLogsQuery.data],
  );
  const keycloakUsers = useMemo(
    () => keycloakUsersQuery.data ?? [],
    [keycloakUsersQuery.data],
  );

  // Scoped datasets honoring interactive department, date range, and chart filters
  const scopedAssets = useMemo(() => {
    return allAssets.filter((asset) => {
      if (
        departmentFilter !== "ALL" &&
        String(asset.currentDepartmentId ?? "") !== departmentFilter
      ) {
        return false;
      }
      if (!isWithinDateRange(asset.createdAt, dateRange)) {
        return false;
      }
      if (chartFilter) {
        if (
          chartFilter.kind === "category" &&
          (asset.categoryName || asset.categoryCode || "Uncategorized") !==
            chartFilter.value
        ) {
          return false;
        }
        if (
          chartFilter.kind === "condition" &&
          asset.currentCondition !== chartFilter.value
        ) {
          return false;
        }
        if (chartFilter.kind === "status" && asset.status !== chartFilter.value) {
          return false;
        }
        if (
          chartFilter.kind === "department" &&
          (asset.currentDepartmentCode ?? "Unassigned") !== chartFilter.value
        ) {
          return false;
        }
      }
      return true;
    });
  }, [allAssets, chartFilter, dateRange, departmentFilter]);

  const scopedAssetIds = useMemo(
    () => new Set(scopedAssets.map((a) => a.id)),
    [scopedAssets],
  );

  const scopedMaintenance = useMemo(() => {
    const hasAssetFilter = departmentFilter !== "ALL" || chartFilter !== null;
    return allMaintenance.filter((req) => {
      if (!isWithinDateRange(req.createdAt || req.requestDate, dateRange)) {
        return false;
      }
      if (hasAssetFilter && !scopedAssetIds.has(req.assetId)) {
        return false;
      }
      return true;
    });
  }, [allMaintenance, chartFilter, dateRange, departmentFilter, scopedAssetIds]);

  const hasFiltersActive =
    departmentFilter !== "ALL" || dateRange !== "ALL" || chartFilter !== null;

  // Authoritative KPI calculations
  const activeAssetsCount = scopedAssets.filter((a) =>
    ["REGISTERED", "AVAILABLE", "ASSIGNED"].includes(a.status),
  ).length;
  const maintenanceAssetsCount = scopedAssets.filter(
    (a) => a.status === "UNDER_MAINTENANCE",
  ).length;
  const availableAssetsCount = scopedAssets.filter(
    (a) => a.status === "AVAILABLE",
  ).length;

  const totalAssetsCount = hasFiltersActive
    ? scopedAssets.length
    : (summaryQuery.data?.totalAssets ??
      assetsQuery.data?.totalElements ??
      allAssets.length);

  const maintPerf = useMemo(
    () => computeMaintenancePerformance(scopedMaintenance),
    [scopedMaintenance],
  );

  const pendingTransfersCount =
    pendingTransfersQuery.data?.totalElements ??
    allTransfers.filter((t) => t.status === "PENDING_APPROVAL").length;
  const pendingDisposalsCount =
    pendingDisposalApprovalsQuery.data?.totalElements ??
    allDisposals.filter((d) => d.status === "PENDING_APPROVAL").length;
  const pendingMaintCount = hasFiltersActive
    ? maintPerf.pending
    : Math.max(
        pendingMaintApprovalsQuery.data?.totalElements ?? 0,
        maintPerf.pending,
      );

  const userCounts = useMemo(() => {
    if (keycloakUsersQuery.isError) {
      return { available: false, total: 0, active: 0, inactive: 0 };
    }
    const total = keycloakUsers.length;
    const active = keycloakUsers.filter((u) => u.enabled).length;
    const inactive = total - active;
    return {
      available: !keycloakUsersQuery.isError && keycloakUsersQuery.isSuccess,
      total,
      active,
      inactive,
    };
  }, [keycloakUsers, keycloakUsersQuery.isError, keycloakUsersQuery.isSuccess]);

  const recentUsersSorted = useMemo(() => {
    return [...keycloakUsers].sort(
      (a, b) => (b.createdTimestamp ?? 0) - (a.createdTimestamp ?? 0),
    );
  }, [keycloakUsers]);

  // Chart datasets
  const statusDist = useMemo(
    () => aggregateAssetStatusDistribution(scopedAssets),
    [scopedAssets],
  );
  const categoryDist = useMemo(
    () => aggregateAssetCategoryDistribution(scopedAssets),
    [scopedAssets],
  );
  const conditionDist = useMemo(
    () => aggregateAssetConditionDistribution(scopedAssets),
    [scopedAssets],
  );
  const departmentAssetDist = useMemo(
    () => aggregateDepartmentAssetDistribution(scopedAssets),
    [scopedAssets],
  );
  const maintenanceDist = useMemo(
    () => aggregateMaintenanceStatusDistribution(scopedMaintenance),
    [scopedMaintenance],
  );
  const actorDistribution = useMemo(
    () => aggregateActorCategoryDistribution(keycloakUsers),
    [keycloakUsers],
  );
  const departmentRows = useMemo(
    () => buildDepartmentAnalytics(departments, scopedAssets, employees),
    [departments, employees, scopedAssets],
  );

  // Lifecycle state counters (strict workflow separation)
  const lifecycleCounts = useMemo(
    () => ({
      registrations: totalAssetsCount,
      activeAssignments: allAssignments.filter((a) => a.status === "ACTIVE")
        .length,
      pendingAssignments: allAssignments.filter(
        (a) => a.status === "PENDING_CONFIRMATION",
      ).length,
      transfersSubmitted: allTransfers.filter(
        (t) => t.status === "PENDING_APPROVAL",
      ).length,
      transfersApproved: allTransfers.filter(
        (t) =>
          t.status === "APPROVED" ||
          t.status === "PROCESSED" ||
          t.status === "RECEIVED",
      ).length,
      transfersRejected: allTransfers.filter((t) => t.status === "REJECTED")
        .length,
      disposalsPending: pendingDisposalsCount,
      disposalsCompleted: allDisposals.filter((d) => d.status === "COMPLETED")
        .length,
    }),
    [
      allAssignments,
      allDisposals,
      allTransfers,
      pendingDisposalsCount,
      totalAssetsCount,
    ],
  );

  // Combined Pending Activities & Approvals monitoring queue
  const pendingItems: AdminPendingActivityItem[] = useMemo(() => {
    const transfers: AdminPendingActivityItem[] = (
      pendingTransfersQuery.data?.content ?? []
    ).map((t) => ({
      id: `transfer-${t.id}`,
      reference: `TRF-${t.id}`,
      type: "TRANSFER",
      relatedAsset: t.assetTag,
      ownerOrDept: `${t.fromDepartmentCode} → ${t.toDepartmentCode}`,
      status: t.status,
      submittedAt: formatTimestamp(t.requestedAt),
      href: "/manager/transfers",
    }));

    const disposals: AdminPendingActivityItem[] = (
      pendingDisposalApprovalsQuery.data?.content ?? []
    ).map((d) => ({
      id: `disposal-${d.id}`,
      reference: `DSP-${d.id}`,
      type: "DISPOSAL",
      relatedAsset: `${d.assetTag} (${d.assetName})`,
      ownerOrDept: d.requestedBySubjectId,
      status: d.status,
      submittedAt: d.requestedDate,
      href: "/manager/disposals",
    }));

    const maintApprovals: AdminPendingActivityItem[] = (
      pendingMaintApprovalsQuery.data?.content ?? []
    ).map((m) => ({
      id: `maint-${m.id}`,
      reference: `MNT-APR-${m.id}`,
      type: "MAINTENANCE",
      relatedAsset: `Request #${m.maintenanceRequestId}`,
      ownerOrDept: m.requestedBySubjectId,
      status: m.approvalStatus,
      submittedAt: formatTimestamp(m.requestedAt),
      href: `/maintenance/${m.maintenanceRequestId}`,
    }));

    const unconfirmedAssignments: AdminPendingActivityItem[] = allAssignments
      .filter((a) => a.status === "PENDING_CONFIRMATION")
      .slice(0, 5)
      .map((a) => ({
        id: `assign-${a.id}`,
        reference: `ASN-${a.id}`,
        type: "ASSIGNMENT",
        relatedAsset: `${a.assetTag} (${a.assetName})`,
        ownerOrDept: `${a.departmentCode} · ${a.custodianSubjectId}`,
        status: a.status,
        submittedAt: a.assignedAt,
        href: "/assets/assignments",
      }));

    return [...transfers, ...disposals, ...maintApprovals, ...unconfirmedAssignments];
  }, [
    allAssignments,
    pendingDisposalApprovalsQuery.data,
    pendingMaintApprovalsQuery.data,
    pendingTransfersQuery.data,
  ]);

  const filteredAuditLogs = useMemo(
    () =>
      auditLogs.filter((log) =>
        isWithinDateRange(log.eventTimestamp, dateRange),
      ),
    [auditLogs, dateRange],
  );

  const unreadCount = filteredAuditLogs.filter(
    (log) => !seenNotificationIds.has(log.id),
  ).length;

  const handleMarkAllRead = () => {
    setSeenNotificationIds(new Set(filteredAuditLogs.map((l) => l.id)));
  };

  const handleMarkNotificationSeen = (id: number) => {
    setSeenNotificationIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  };

  const toggleChartFilter = (
    kind: NonNullable<ChartFilter>["kind"],
    item: ChartDatum,
  ) => {
    setChartFilter((prev) =>
      prev && prev.kind === kind && prev.value === item.key
        ? null
        : { kind, value: item.key, label: item.label },
    );
  };

  const handleRefreshAll = () => {
    void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    void queryClient.invalidateQueries({
      queryKey: ["admin", "dashboard", "keycloak-users"],
    });
  };

  const activeDeptsCount = departments.filter((d) => d.active).length;
  const activeEmployeesCount = employees.filter((e) => e.active).length;
  const statsLoading =
    summaryQuery.isLoading &&
    assetsQuery.isLoading &&
    departmentsQuery.isLoading;
  const anyRefreshing =
    assetsQuery.isFetching ||
    maintenanceQuery.isFetching ||
    summaryQuery.isFetching;

  return (
    <div className="space-y-8">
      {/* Row 1 Controls: Date, Department/Date-Range Filters, Notifications & Refresh */}
      <AdminAnalyticsToolbar
        currentDateLabel={fallbackDateLabel}
        departmentFilter={departmentFilter}
        onDepartmentFilterChange={setDepartmentFilter}
        departments={departments}
        dateRange={dateRange}
        onDateRangeChange={setDateRange}
        activeChartFilterLabel={chartFilter?.label ?? null}
        onClearChartFilter={() => setChartFilter(null)}
        onRefresh={handleRefreshAll}
        refreshing={anyRefreshing}
        recentLogs={filteredAuditLogs}
        unreadCount={unreadCount}
        seenIds={seenNotificationIds}
        onMarkAllRead={handleMarkAllRead}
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

      {/* Row 2 — System-Wide KPI Cards */}
      <section className="space-y-4">
        <DashboardSectionHeading
          id="overview"
          title="System Overview"
          description="Live system-wide KPIs aggregated across Asset, Maintenance, Reporting, and Keycloak directories."
        />
        <AdminKpiGrid
          loading={statsLoading}
          totalAssets={totalAssetsCount}
          activeAssets={activeAssetsCount}
          maintenanceAssets={maintenanceAssetsCount}
          availableAssets={availableAssetsCount}
          pendingTransfers={pendingTransfersCount}
          pendingDisposals={pendingDisposalsCount}
          pendingMaintenance={pendingMaintCount}
          completedMaintenance={maintPerf.completed}
          totalDepartments={
            departmentsQuery.data?.totalElements ?? departments.length
          }
          activeDepartments={activeDeptsCount}
          userCounts={userCounts}
          softwareSummary={softwareSummaryQuery.data}
        />
      </section>

      {/* Row 3 — Asset Analytics: Category & Condition */}
      <section className="space-y-4">
        <DashboardSectionHeading
          id="asset-analytics"
          title="Asset Analytics"
          description="Click any chart bar or segment to filter dashboard analytics by category, condition, lifecycle status, or department."
        />
        <ResponsiveCardGrid columns={2}>
          <DistributionChartWidget
            title="Assets by Category"
            description={`${categories.length} configured categories across registered assets.`}
            data={categoryDist}
            variant="analytics-bar"
            showPercentages
            activeKey={chartFilter?.kind === "category" ? chartFilter.value : null}
            onSelectItem={(item) => toggleChartFilter("category", item)}
            loading={assetsQuery.isLoading}
            error={formatQueryError(assetsQuery.error)}
            onRetry={() => void assetsQuery.refetch()}
          />
          <DistributionChartWidget
            title="Assets by Condition"
            description="Condition distribution across NEW, GOOD, FAIR, POOR, and DAMAGED assets."
            data={conditionDist}
            variant="donut"
            showPercentages
            activeKey={
              chartFilter?.kind === "condition" ? chartFilter.value : null
            }
            onSelectItem={(item) => toggleChartFilter("condition", item)}
            loading={assetsQuery.isLoading}
            error={formatQueryError(assetsQuery.error)}
            onRetry={() => void assetsQuery.refetch()}
          />
        </ResponsiveCardGrid>

        {/* Row 4 — Asset Distribution: Lifecycle Status & Department */}
        <ResponsiveCardGrid columns={2}>
          <DistributionChartWidget
            title="Assets by Lifecycle Status"
            description="Live status breakdown from /api/v1/assets."
            data={statusDist}
            variant="donut"
            showPercentages
            activeKey={chartFilter?.kind === "status" ? chartFilter.value : null}
            onSelectItem={(item) => toggleChartFilter("status", item)}
            loading={assetsQuery.isLoading}
            error={formatQueryError(assetsQuery.error)}
            onRetry={() => void assetsQuery.refetch()}
          />
          <DistributionChartWidget
            title="Assets by Department"
            description="Asset distribution across organizational departments."
            data={departmentAssetDist}
            variant="analytics-bar"
            showPercentages
            activeKey={
              chartFilter?.kind === "department" ? chartFilter.value : null
            }
            onSelectItem={(item) => toggleChartFilter("department", item)}
            loading={assetsQuery.isLoading}
            error={formatQueryError(assetsQuery.error)}
            onRetry={() => void assetsQuery.refetch()}
          />
        </ResponsiveCardGrid>
      </section>

      {/* Row 5 — Operational Analytics: Maintenance Overview & Status Distribution */}
      <section className="space-y-4">
        <DashboardSectionHeading
          id="maintenance"
          title="Maintenance & Asset Lifecycle Analytics"
          description="Workshop performance metrics, status distribution, and lifecycle stage totals."
        />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <AdminMaintenanceAndLifecyclePanel
            performance={maintPerf}
            recentRequests={scopedMaintenance}
            lifecycleCounts={lifecycleCounts}
          />
          <div className="space-y-4">
            <DistributionChartWidget
              title="Maintenance Status Distribution"
              description="Distribution of internal maintenance requests across workflow stages."
              data={maintenanceDist}
              variant="bar"
              showPercentages
              loading={maintenanceQuery.isLoading}
              error={formatQueryError(maintenanceQuery.error)}
              onRetry={() => void maintenanceQuery.refetch()}
            />
            <RecentAssetsTableWidget
              title="Recently Registered Assets"
              description="Most recent records returned by /api/v1/assets."
              assets={scopedAssets.slice(0, 5)}
              loading={assetsQuery.isLoading}
              error={formatQueryError(assetsQuery.error)}
              onRetry={() => void assetsQuery.refetch()}
            />
          </div>
        </div>
      </section>

      {/* Row 6 — Organization and Access: Users by Actor Category & Department Overview */}
      <section className="space-y-4">
        <DashboardSectionHeading
          id="departments"
          title="Organization & Access Analytics"
          description="Keycloak actor category distribution and per-department asset & employee metrics."
        />
        <AdminOrgAccessRow
          actorDistribution={actorDistribution}
          usersLoading={keycloakUsersQuery.isLoading}
          usersError={
            keycloakUsersQuery.isError
              ? formatQueryError(keycloakUsersQuery.error)
              : null
          }
          onRetryUsers={() => void keycloakUsersQuery.refetch()}
          recentUsers={recentUsersSorted}
          userCounts={userCounts}
          departmentRows={departmentRows}
          departmentsLoading={departmentsQuery.isLoading}
          departmentsError={formatQueryError(departmentsQuery.error)}
          onRetryDepartments={() => void departmentsQuery.refetch()}
          employeeTotal={
            employeesQuery.data?.totalElements ?? employees.length
          }
          activeEmployeeTotal={activeEmployeesCount}
        />
      </section>

      {/* Row 7 — Operational Monitoring: Pending Activities & Recent Notifications */}
      <section className="space-y-4">
        <DashboardSectionHeading
          id="monitoring"
          title="Operational Monitoring & Notifications"
          description="Unresolved cross-service workflow items and recent audit notifications."
        />
        <AdminMonitoringRow
          pendingItems={pendingItems}
          pendingLoading={
            pendingTransfersQuery.isLoading &&
            pendingDisposalApprovalsQuery.isLoading &&
            pendingMaintApprovalsQuery.isLoading
          }
          auditLogs={filteredAuditLogs}
          auditLoading={auditLogsQuery.isLoading}
          auditError={formatQueryError(auditLogsQuery.error)}
          onRetryAudit={() => void auditLogsQuery.refetch()}
          seenNotificationIds={seenNotificationIds}
          onMarkNotificationSeen={handleMarkNotificationSeen}
          onMarkAllRead={handleMarkAllRead}
        />
      </section>

      <QuickActionsPanel
        actions={[
          {
            id: "qa-admin-depts",
            label: "Departments",
            description: "Register, edit, view details, and deactivate departments",
            href: "/admin/departments",
          },
          {
            id: "qa-admin-employees",
            label: "Employees",
            description: "Manage organizational staff directory & Keycloak links",
            href: "/admin/employees",
          },
          {
            id: "qa-admin-users",
            label: "User Accounts",
            description: "Create, enable, disable, and inspect Keycloak users",
            href: "/admin/users",
          },
          {
            id: "qa-admin-roles",
            label: "Roles & Permissions",
            description: "Configure custom roles, permission grants & assignments",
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
      />
    </div>
  );
}
