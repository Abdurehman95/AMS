"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, ClipboardCheck, Cog, Wrench } from "lucide-react";
import {
  Card,
  CardContent,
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
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type {
  MaintenancePriority,
  MaintenanceStatus,
  SparePart,
} from "@/entities/maintenance/model/maintenance.types";
import {
  DataTable,
  type DataTableColumn,
} from "@/shared/components/data-display/data-table";
import { ResponsiveCardGrid } from "@/shared/components/data-display/responsive-card-grid";
import { StatusBadge } from "@/shared/components/data-display/status-badge";
import { FilterToolbar } from "@/shared/components/forms/filter-toolbar";
import {
  Pagination,
  usePagination,
} from "@/shared/components/pagination";
import {
  useAssetsQuery,
  useMaintenanceRequestsQuery,
  useSparePartsQuery,
} from "@/shared/hooks/use-dashboard-queries";
import { aggregateMaintenanceStatusDistribution } from "@/shared/utils/dashboard-metrics";
import { RecentAssetsTableWidget } from "@/widgets/asset-summary";
import { DistributionChartWidget } from "@/widgets/charts";
import {
  DashboardSectionHeading,
  StatsOverviewGrid,
  type DashboardStatItem,
} from "@/widgets/dashboard-stats";
import {
  MaintenanceSummaryWidget,
  WorkOrdersTableWidget,
} from "@/widgets/maintenance-summary";
import { formatQueryError } from "@/features/dashboards/shared/format-error";

interface WorkshopDashboardProps {
  technicianSubjectId: string;
}

const MAINTENANCE_STATUS_OPTIONS: readonly MaintenanceStatus[] = [
  "REQUESTED",
  "ASSIGNED",
  "INSPECTED",
  "DIAGNOSED",
  "PENDING_APPROVAL",
  "APPROVED",
  "APPROVAL_REJECTED",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
];

const MAINTENANCE_PRIORITY_OPTIONS: readonly MaintenancePriority[] = [
  "LOW",
  "MEDIUM",
  "HIGH",
  "CRITICAL",
];

const SPARE_PART_COLUMNS: readonly DataTableColumn<SparePart>[] = [
  {
    key: "code",
    header: "Part Code",
    cell: (row) => (
      <span className="text-xs font-medium tabular-nums">{row.partCode}</span>
    ),
  },
  {
    key: "name",
    header: "Part Name",
    cell: (row) => row.partName,
  },
  {
    key: "qty",
    header: "Stock Quantity",
    cell: (row) => (
      <span className="font-mono text-xs">
        {row.availableQuantity} {row.unitOfMeasure}
      </span>
    ),
  },
  {
    key: "status",
    header: "Status",
    cell: (row) => (
      <StatusBadge
        label={row.status}
        tone={row.status === "ACTIVE" ? "success" : "neutral"}
      />
    ),
  },
];

export function WorkshopDashboard({
  technicianSubjectId,
}: WorkshopDashboardProps) {
  const [scope, setScope] = useState<"ALL" | "MINE">("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | MaintenanceStatus>(
    "ALL",
  );
  const [priorityFilter, setPriorityFilter] = useState<
    "ALL" | MaintenancePriority
  >("ALL");
  const ordersPagination = usePagination(10);
  const partsPagination = usePagination(10);

  const hasRequestFilter =
    scope !== "ALL" ||
    statusFilter !== "ALL" ||
    priorityFilter !== "ALL" ||
    ordersPagination.page > 0;
  const allRequestsQuery = useMaintenanceRequestsQuery({ page: 0, size: 100 });
  const filteredRequestsQuery = useMaintenanceRequestsQuery(
    {
      status: statusFilter === "ALL" ? undefined : statusFilter,
      priority: priorityFilter === "ALL" ? undefined : priorityFilter,
      technician: scope === "MINE" ? technicianSubjectId : undefined,
      page: ordersPagination.page,
      size: ordersPagination.size,
    },
    hasRequestFilter,
  );
  const sparePartsQuery = useSparePartsQuery({
    page: partsPagination.page,
    size: partsPagination.size,
  });
  const underMaintAssetsQuery = useAssetsQuery({
    status: "UNDER_MAINTENANCE",
    page: 0,
    size: 15,
  });

  const allRequests = useMemo(
    () => allRequestsQuery.data?.content ?? [],
    [allRequestsQuery.data],
  );

  const countByStatus = useMemo(() => {
    const map = new Map<MaintenanceStatus, number>();
    for (const r of allRequests) {
      map.set(r.status, (map.get(r.status) ?? 0) + 1);
    }
    return map;
  }, [allRequests]);

  const openRequests =
    (countByStatus.get("REQUESTED") ?? 0) +
    (countByStatus.get("ASSIGNED") ?? 0);
  const awaitingDiagnosis =
    (countByStatus.get("INSPECTED") ?? 0) +
    (countByStatus.get("DIAGNOSED") ?? 0);
  const inProgress = countByStatus.get("IN_PROGRESS") ?? 0;
  const completed = countByStatus.get("COMPLETED") ?? 0;

  const stats: DashboardStatItem[] = [
    {
      id: "open-requests",
      title: "Open Requests & Assigned",
      value: openRequests,
      description: `${countByStatus.get("ASSIGNED") ?? 0} assigned for inspection`,
      icon: <ClipboardCheck className="size-4" aria-hidden="true" />,
      href: "#work-orders",
    },
    {
      id: "awaiting-diagnosis",
      title: "Inspected / Diagnosed",
      value: awaitingDiagnosis,
      description: `${countByStatus.get("PENDING_APPROVAL") ?? 0} awaiting major repair approval`,
      icon: <Cog className="size-4" aria-hidden="true" />,
      href: "#work-orders",
    },
    {
      id: "in-progress",
      title: "Repairs In Progress",
      value: inProgress,
      description: "Active internal workshop jobs",
      icon: <Wrench className="size-4" aria-hidden="true" />,
      accent: "orange",
      href: "#work-orders",
    },
    {
      id: "completed",
      title: "Completed Work Orders",
      value: completed,
      description: `${allRequestsQuery.data?.totalElements ?? 0} total internal jobs`,
      icon: <CheckCircle2 className="size-4" aria-hidden="true" />,
      href: "#work-orders",
    },
  ];

  const statusDist = aggregateMaintenanceStatusDistribution(allRequests);

  return (
    <div className="space-y-8">
      <DashboardSectionHeading
        id="overview"
        title="Internal Workshop Overview"
        description="Internal maintenance inspection, diagnosis, repair execution, and completion stages (all work performed in-house)."
      />

      <StatsOverviewGrid items={stats} loading={allRequestsQuery.isLoading} columns={4} />

      <ResponsiveCardGrid columns={2}>
        <DistributionChartWidget
          title="Workshop Request Status Distribution"
          description="Live status breakdown across maintenance requests."
          data={statusDist}
          variant="bar"
          loading={allRequestsQuery.isLoading}
          error={formatQueryError(allRequestsQuery.error)}
          onRetry={() => void allRequestsQuery.refetch()}
        />
        <MaintenanceSummaryWidget
          items={statusDist.map((s) => ({
            label: s.label,
            count: s.count,
            tone: s.tone,
          }))}
          loading={allRequestsQuery.isLoading}
          error={formatQueryError(allRequestsQuery.error)}
          onRetry={() => void allRequestsQuery.refetch()}
        />
      </ResponsiveCardGrid>

      <div id="work-orders" className="space-y-3 scroll-mt-20">
        <WorkOrdersTableWidget
          title="Internal Workshop Orders & Requests"
          description="Filter maintenance requests by status, priority, or assignment."
          requests={
            hasRequestFilter
              ? (filteredRequestsQuery.data?.content ?? [])
              : allRequests.slice(0, ordersPagination.size)
          }
          loading={
            hasRequestFilter
              ? filteredRequestsQuery.isLoading
              : allRequestsQuery.isLoading
          }
          error={formatQueryError(
            hasRequestFilter
              ? filteredRequestsQuery.error
              : allRequestsQuery.error,
          )}
          onRetry={() =>
            void (hasRequestFilter
              ? filteredRequestsQuery.refetch()
              : allRequestsQuery.refetch())
          }
          toolbar={
            <FilterToolbar>
              <Tabs
                value={scope}
                onValueChange={(v) => {
                  setScope(v as "ALL" | "MINE");
                  ordersPagination.resetPage();
                }}
              >
                <TabsList>
                  <TabsTrigger value="ALL">All Workshop Requests</TabsTrigger>
                  <TabsTrigger value="MINE">Assigned to Me</TabsTrigger>
                </TabsList>
              </Tabs>

              <Select
                value={statusFilter}
                onValueChange={(v) => {
                  setStatusFilter((v ?? "ALL") as "ALL" | MaintenanceStatus);
                  ordersPagination.resetPage();
                }}
              >
                <SelectTrigger aria-label="Filter workshop status" className="w-full sm:w-44">
                  <SelectValue placeholder="All statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Statuses</SelectItem>
                  {MAINTENANCE_STATUS_OPTIONS.map((st) => (
                    <SelectItem key={st} value={st}>
                      {st.replaceAll("_", " ")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={priorityFilter}
                onValueChange={(v) => {
                  setPriorityFilter((v ?? "ALL") as "ALL" | MaintenancePriority);
                  ordersPagination.resetPage();
                }}
              >
                <SelectTrigger aria-label="Filter priority" className="w-full sm:w-40">
                  <SelectValue placeholder="All priorities" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Priorities</SelectItem>
                  {MAINTENANCE_PRIORITY_OPTIONS.map((pr) => (
                    <SelectItem key={pr} value={pr}>
                      {pr}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FilterToolbar>
          }
        />
        <Pagination
          page={ordersPagination.page}
          pageSize={ordersPagination.size}
          totalPages={
            hasRequestFilter
              ? (filteredRequestsQuery.data?.totalPages ?? 0)
              : Math.ceil(
                  (allRequestsQuery.data?.totalElements ?? 0) /
                    Math.max(1, ordersPagination.size),
                )
          }
          totalElements={
            hasRequestFilter
              ? (filteredRequestsQuery.data?.totalElements ?? 0)
              : (allRequestsQuery.data?.totalElements ?? 0)
          }
          onPageChange={ordersPagination.setPage}
          onPageSizeChange={ordersPagination.setSize}
          itemLabel="work orders"
          isLoading={
            hasRequestFilter
              ? filteredRequestsQuery.isFetching
              : allRequestsQuery.isFetching
          }
        />
      </div>

      <ResponsiveCardGrid columns={2}>
        <div id="spare-parts" className="scroll-mt-20">
          <Card>
            <CardHeader>
              <CardTitle>Workshop Spare Parts</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <DataTable
                columns={SPARE_PART_COLUMNS}
                data={sparePartsQuery.data?.content ?? []}
                rowKey={(part) => part.id}
                loading={sparePartsQuery.isLoading}
                error={formatQueryError(sparePartsQuery.error)}
                onRetry={() => void sparePartsQuery.refetch()}
                emptyTitle="No spare parts available"
                emptyDescription="Internal workshop spare part stock records will appear here."
                caption="Workshop spare parts"
              />
              <Pagination
                page={partsPagination.page}
                pageSize={partsPagination.size}
                totalPages={sparePartsQuery.data?.totalPages ?? 0}
                totalElements={sparePartsQuery.data?.totalElements ?? 0}
                onPageChange={partsPagination.setPage}
                onPageSizeChange={partsPagination.setSize}
                itemLabel="spare parts"
                isLoading={sparePartsQuery.isFetching}
              />
            </CardContent>
          </Card>
        </div>

        <div id="under-maintenance" className="scroll-mt-20">
          <RecentAssetsTableWidget
            title="Assets Currently Under Maintenance"
            description="Assets currently marked UNDER_MAINTENANCE."
            assets={underMaintAssetsQuery.data?.content ?? []}
            loading={underMaintAssetsQuery.isLoading}
            error={formatQueryError(underMaintAssetsQuery.error)}
            onRetry={() => void underMaintAssetsQuery.refetch()}
            emptyTitle="No assets in workshop"
            emptyDescription="No assets currently hold status UNDER_MAINTENANCE."
          />
        </div>
      </ResponsiveCardGrid>
    </div>
  );
}

