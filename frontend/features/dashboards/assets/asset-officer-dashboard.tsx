"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Archive,
  Boxes,
  CheckCircle2,
  ClipboardList,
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
import type { AssetStatus } from "@/entities/asset";
import type { AssetAssignment } from "@/entities/assignment/model/assignment.types";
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
  useAssetsQuery,
  useAssignmentsQuery,
  useDisposalRequestsQuery,
  useMaintenanceRequestsQuery,
  useTransfersQuery,
} from "@/shared/hooks/use-dashboard-queries";
import {
  aggregateAssetCategoryDistribution,
  aggregateAssetConditionDistribution,
  aggregateAssetStatusDistribution,
  aggregateDepartmentAssetDistribution,
} from "@/shared/utils/dashboard-metrics";
import {
  DepartmentAssetSummaryWidget,
  RecentAssetsTableWidget,
} from "@/widgets/asset-summary";
import { DistributionChartWidget } from "@/widgets/charts";
import {
  DashboardSectionHeading,
  QuickActionsPanel,
  StatsOverviewGrid,
  type DashboardStatItem,
} from "@/widgets/dashboard-stats";
import { formatQueryError } from "@/features/dashboards/shared/format-error";

const ASSET_STATUS_OPTIONS: readonly AssetStatus[] = [
  "REGISTERED",
  "AVAILABLE",
  "ASSIGNED",
  "UNDER_MAINTENANCE",
  "UNAVAILABLE",
  "PENDING_DISPOSAL",
  "DISPOSED",
];

const ASSIGNMENT_COLUMNS: readonly DataTableColumn<AssetAssignment>[] = [
  {
    key: "tag",
    header: "Asset",
    cell: (row) => (
      <div>
        <div className="font-mono text-xs font-semibold">{row.assetTag}</div>
        <div className="text-xs text-muted-foreground">{row.assetName}</div>
      </div>
    ),
  },
  {
    key: "dept",
    header: "Department",
    cell: (row) => row.departmentCode,
  },
  {
    key: "status",
    header: "Status",
    cell: (row) => (
      <StatusBadge
        label={row.status.replaceAll("_", " ")}
        tone={
          row.status === "ACTIVE"
            ? "success"
            : row.status === "PENDING_CONFIRMATION"
              ? "warning"
              : "neutral"
        }
      />
    ),
  },
];

const TRANSFER_COLUMNS: readonly DataTableColumn<AssetTransfer>[] = [
  {
    key: "asset",
    header: "Asset",
    cell: (row) => (
      <span className="font-mono text-xs font-semibold">{row.assetTag}</span>
    ),
  },
  {
    key: "route",
    header: "Route",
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
      <StatusBadge
        label={row.status.replaceAll("_", " ")}
        tone={
          row.status === "RECEIVED" || row.status === "APPROVED"
            ? "success"
            : row.status === "PENDING_APPROVAL"
              ? "warning"
              : row.status === "REJECTED"
                ? "danger"
                : "info"
        }
      />
    ),
  },
];

export function AssetOfficerDashboard() {
  const [statusFilter, setStatusFilter] = useState<"ALL" | AssetStatus>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  const allAssetsQuery = useAssetsQuery({ page: 0, size: 100 });
  const filteredAssetsQuery = useAssetsQuery({
    status: statusFilter === "ALL" ? undefined : statusFilter,
    name: searchQuery.trim() || undefined,
    page: 0,
    size: 20,
  });
  const assignmentsQuery = useAssignmentsQuery({ page: 0, size: 6 });
  const transfersQuery = useTransfersQuery({ page: 0, size: 6 });
  const disposalsQuery = useDisposalRequestsQuery({ page: 0, size: 6 });
  const pendingMaintRequestsQuery = useMaintenanceRequestsQuery({
    status: "REQUESTED",
    page: 0,
    size: 6,
  });

  const allAssets = useMemo(
    () => allAssetsQuery.data?.content ?? [],
    [allAssetsQuery.data],
  );

  const countByStatus = useMemo(() => {
    const map = new Map<AssetStatus, number>();
    for (const a of allAssets) {
      map.set(a.status, (map.get(a.status) ?? 0) + 1);
    }
    return map;
  }, [allAssets]);

  const stats: DashboardStatItem[] = [
    {
      id: "total-registered",
      title: "Total Registered Assets",
      value: allAssetsQuery.data?.totalElements ?? 0,
      description: `${countByStatus.get("REGISTERED") ?? 0} newly registered`,
      icon: <Boxes className="size-4" aria-hidden="true" />,
      href: "#registry",
    },
    {
      id: "assigned-available",
      title: "Assigned / Available",
      value: `${countByStatus.get("ASSIGNED") ?? 0} / ${countByStatus.get("AVAILABLE") ?? 0}`,
      description: "Active custody vs unassigned pool",
      icon: <CheckCircle2 className="size-4" aria-hidden="true" />,
      href: "#lifecycle",
    },
    {
      id: "under-maintenance",
      title: "Under Maintenance",
      value: countByStatus.get("UNDER_MAINTENANCE") ?? 0,
      description: "In internal workshop repair",
      icon: <Wrench className="size-4" aria-hidden="true" />,
      accent: "orange",
      href: "/maintenance",
    },
    {
      id: "disposal-lifecycle",
      title: "Pending Disposal / Disposed",
      value: `${countByStatus.get("PENDING_DISPOSAL") ?? 0} / ${countByStatus.get("DISPOSED") ?? 0}`,
      description: `${disposalsQuery.data?.totalElements ?? 0} disposal requests`,
      icon: <Archive className="size-4" aria-hidden="true" />,
      href: "#lifecycle",
    },
  ];

  return (
    <div className="space-y-8">
      <DashboardSectionHeading
        id="distribution"
        title="Asset Statistics & Distribution"
        description="Real-time lifecycle statuses derived directly from /api/v1/assets."
      />

      <StatsOverviewGrid items={stats} loading={allAssetsQuery.isLoading} columns={4} />

      <ResponsiveCardGrid columns={2}>
        <DistributionChartWidget
          title="Assets by Status"
          description="Actual backend AssetStatus counts."
          data={aggregateAssetStatusDistribution(allAssets)}
          variant="donut"
          loading={allAssetsQuery.isLoading}
          error={formatQueryError(allAssetsQuery.error)}
          onRetry={() => void allAssetsQuery.refetch()}
        />
        <DistributionChartWidget
          title="Assets by Category"
          description="Distribution across registered asset categories."
          data={aggregateAssetCategoryDistribution(allAssets)}
          variant="analytics-bar"
          loading={allAssetsQuery.isLoading}
          error={formatQueryError(allAssetsQuery.error)}
          onRetry={() => void allAssetsQuery.refetch()}
        />
      </ResponsiveCardGrid>

      <ResponsiveCardGrid columns={2}>
        <DepartmentAssetSummaryWidget
          items={aggregateDepartmentAssetDistribution(allAssets)}
          loading={allAssetsQuery.isLoading}
          error={formatQueryError(allAssetsQuery.error)}
          onRetry={() => void allAssetsQuery.refetch()}
        />
        <DistributionChartWidget
          title="Assets by Condition"
          description="Physical condition breakdown (NEW, GOOD, FAIR, POOR, DAMAGED)."
          data={aggregateAssetConditionDistribution(allAssets)}
          variant="bar"
          loading={allAssetsQuery.isLoading}
          error={formatQueryError(allAssetsQuery.error)}
          onRetry={() => void allAssetsQuery.refetch()}
        />
      </ResponsiveCardGrid>

      <DashboardSectionHeading
        id="registry"
        title="Asset Registry"
        description="Search and filter fixed asset records by status or name."
      />

      <RecentAssetsTableWidget
        assets={filteredAssetsQuery.data?.content ?? []}
        loading={filteredAssetsQuery.isLoading}
        error={formatQueryError(filteredAssetsQuery.error)}
        onRetry={() => void filteredAssetsQuery.refetch()}
        toolbar={
          <FilterToolbar>
            <div className="w-full sm:max-w-xs">
              <SearchInput
                value={searchQuery}
                onChange={setSearchQuery}
                placeholder="Search by asset name..."
                label="Search assets"
              />
            </div>
            <Select
              value={statusFilter}
              onValueChange={(value) =>
                setStatusFilter((value ?? "ALL") as "ALL" | AssetStatus)
              }
            >
              <SelectTrigger aria-label="Filter assets by status" className="w-full sm:w-48">
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Statuses</SelectItem>
                {ASSET_STATUS_OPTIONS.map((status) => (
                  <SelectItem key={status} value={status}>
                    {status.replaceAll("_", " ")}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FilterToolbar>
        }
      />

      <DashboardSectionHeading
        id="lifecycle"
        title="Asset Lifecycle Activities"
        description="Recent assignments and inter-departmental transfer activity."
      />

      <ResponsiveCardGrid columns={2}>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ClipboardList className="size-4 text-primary" aria-hidden="true" />
              <span>Recent Assignments</span>
            </CardTitle>
            <CardDescription>
              Latest custodian allocations from /api/v1/assignments.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <DataTable
              columns={ASSIGNMENT_COLUMNS}
              data={assignmentsQuery.data?.content ?? []}
              rowKey={(a) => a.id}
              loading={assignmentsQuery.isLoading}
              error={formatQueryError(assignmentsQuery.error)}
              onRetry={() => void assignmentsQuery.refetch()}
              emptyTitle="No assignments recorded"
              emptyDescription="Assigned custody records will appear here."
              caption="Recent asset assignments"
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent Transfers</CardTitle>
            <CardDescription>
              Departmental transfer activity from /api/v1/transfers.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <DataTable
              columns={TRANSFER_COLUMNS}
              data={transfersQuery.data?.content ?? []}
              rowKey={(t) => t.id}
              loading={transfersQuery.isLoading}
              error={formatQueryError(transfersQuery.error)}
              onRetry={() => void transfersQuery.refetch()}
              emptyTitle="No transfer requests"
              emptyDescription="Asset transfer movements will appear here."
              caption="Recent asset transfers"
            />
          </CardContent>
        </Card>
      </ResponsiveCardGrid>

      {(pendingMaintRequestsQuery.data?.content?.length ?? 0) > 0 ? (
        <Card className="border-brand-orange/40">
          <CardHeader className="gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Wrench className="size-4 text-brand-orange-text" aria-hidden="true" />
                <span>
                  Maintenance Requests Awaiting Technician Assignment (
                  {pendingMaintRequestsQuery.data?.totalElements ?? 0})
                </span>
              </CardTitle>
              <CardDescription>
                Custodian-reported defects in `REQUESTED` status waiting for internal Workshop Technician assignment.
              </CardDescription>
            </div>
            <Link
              href="/maintenance/orders"
              className="inline-flex items-center rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
            >
              Open Workshop Orders
            </Link>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {(pendingMaintRequestsQuery.data?.content ?? []).map((req) => (
                <li
                  key={req.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-mono font-semibold text-foreground">
                      {req.requestReference} · {req.assetTagSnapshot}
                    </p>
                    <p className="truncate text-muted-foreground">
                      {req.problemDescription}
                    </p>
                  </div>
                  <Link
                    href={`/maintenance/${req.id}`}
                    className="inline-flex items-center rounded-md border bg-surface px-2.5 py-1 font-medium text-primary hover:bg-accent"
                  >
                    Assign Technician →
                  </Link>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : null}

      <QuickActionsPanel
        actions={[
          {
            id: "qa-ao-register",
            label: "Qualify & Register Assets",
            description: "Qualify verified store items and create fixed asset records",
            href: "/assets/registration",
          },
          {
            id: "qa-ao-catalog",
            label: "Full Asset Register",
            description: "Filter register, edit metadata, update condition, upload docs",
            href: "/assets/register",
          },
          {
            id: "qa-ao-assign",
            label: "Assignments",
            description: "Assign assets to department custodians or end custody",
            href: "/assets/assignments",
          },
          {
            id: "qa-ao-transfer",
            label: "Transfers",
            description: "Submit transfer requests and process approved moves",
            href: "/assets/transfers",
          },
          {
            id: "qa-ao-disposal",
            label: "Disposals",
            description: "Initiate disposal requests and finalize approved retirements",
            href: "/assets/disposals",
          },
          {
            id: "qa-ao-workshop",
            label: "Internal Workshop Orders",
            description: "Assign internal workshop technicians to maintenance requests",
            href: "/maintenance/orders",
          },
        ]}
      />
    </div>
  );
}

