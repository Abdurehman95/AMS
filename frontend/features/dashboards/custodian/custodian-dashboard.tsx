"use client";

import { useMemo } from "react";
import { AlertTriangle, Boxes, ClipboardCheck, Wrench } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { AssetAssignment } from "@/entities/assignment/model/assignment.types";
import {
  DataTable,
  type DataTableColumn,
} from "@/shared/components/data-display/data-table";
import { ResponsiveCardGrid } from "@/shared/components/data-display/responsive-card-grid";
import { StatusBadge } from "@/shared/components/data-display/status-badge";
import {
  useAssetsQuery,
  useMaintenanceRequestsQuery,
  useMyPendingAssignmentsQuery,
  useTransfersQuery,
} from "@/shared/hooks/use-dashboard-queries";
import { aggregateAssetConditionDistribution } from "@/shared/utils/dashboard-metrics";
import { RecentAssetsTableWidget } from "@/widgets/asset-summary";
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

interface CustodianDashboardProps {
  custodianSubjectId: string;
}

const PENDING_CUSTODY_COLUMNS: readonly DataTableColumn<AssetAssignment>[] = [
  {
    key: "asset",
    header: "Asset",
    cell: (row) => (
      <div>
        <div className="font-mono text-xs font-semibold">{row.assetTag}</div>
        <div className="text-xs text-muted-foreground">{row.assetName}</div>
      </div>
    ),
  },
  {
    key: "department",
    header: "Department",
    cell: (row) => row.departmentName,
  },
  {
    key: "assignedAt",
    header: "Assigned Date",
    cell: (row) => (
      <span className="text-xs text-muted-foreground">
        {formatTimestamp(row.assignedAt)}
      </span>
    ),
  },
  {
    key: "status",
    header: "Action Status",
    cell: () => <StatusBadge label="PENDING CONFIRMATION" tone="warning" />,
  },
];

export function CustodianDashboard({
  custodianSubjectId,
}: CustodianDashboardProps) {
  // Pass custodianSubjectId explicitly so multi-role users also see strictly their own custody items
  const myAssetsQuery = useAssetsQuery({
    custodianSubjectId,
    page: 0,
    size: 100,
  });
  const myPendingQuery = useMyPendingAssignmentsQuery();
  const transfersQuery = useTransfersQuery({ page: 0, size: 10 });
  const maintenanceQuery = useMaintenanceRequestsQuery({ page: 0, size: 30 });

  const myAssets = useMemo(
    () => myAssetsQuery.data?.content ?? [],
    [myAssetsQuery.data],
  );
  const myAssetIds = useMemo(
    () => new Set(myAssets.map((a) => a.id)),
    [myAssets],
  );

  // Scope maintenance & transfer visibility strictly to custodian's own assets/requests
  const myMaintenanceRequests = useMemo(
    () =>
      (maintenanceQuery.data?.content ?? []).filter(
        (req) =>
          req.requestedBySubjectId === custodianSubjectId ||
          myAssetIds.has(req.assetId),
      ),
    [custodianSubjectId, maintenanceQuery.data, myAssetIds],
  );

  const pendingConfirmations = useMemo(
    () => myPendingQuery.data ?? [],
    [myPendingQuery.data],
  );

  const inUseCount = myAssets.filter((a) => a.status === "ASSIGNED").length;
  const underMaintCount = myAssets.filter(
    (a) => a.status === "UNDER_MAINTENANCE",
  ).length;
  const damagedCount = myAssets.filter(
    (a) => a.currentCondition === "DAMAGED" || a.currentCondition === "POOR",
  ).length;

  const stats: DashboardStatItem[] = [
    {
      id: "assigned-assets",
      title: "My Assigned Assets",
      value: myAssetsQuery.data?.totalElements ?? 0,
      description: `${inUseCount} active in custody`,
      icon: <Boxes className="size-4" aria-hidden="true" />,
      href: "#my-assets",
    },
    {
      id: "pending-custody",
      title: "Pending Confirmations",
      value: pendingConfirmations.length,
      description: "Assignments awaiting your confirmation",
      icon: <ClipboardCheck className="size-4" aria-hidden="true" />,
      accent: "orange",
      href: "#pending-confirmations",
    },
    {
      id: "condition-alerts",
      title: "Requires Attention",
      value: damagedCount,
      description: "Assets in POOR or DAMAGED condition",
      icon: <AlertTriangle className="size-4" aria-hidden="true" />,
      accent: "orange",
      href: "#condition",
    },
    {
      id: "custodian-maint",
      title: "Under Maintenance",
      value: underMaintCount,
      description: `${myMaintenanceRequests.length} related maintenance requests`,
      icon: <Wrench className="size-4" aria-hidden="true" />,
      href: "#maintenance",
    },
  ];

  const myTransfers = useMemo(
    () =>
      (transfersQuery.data?.content ?? []).filter(
        (t) =>
          myAssetIds.has(t.assetId) ||
          t.fromCustodianSubjectId === custodianSubjectId ||
          t.toCustodianSubjectId === custodianSubjectId ||
          t.requestedBySubjectId === custodianSubjectId,
      ),
    [custodianSubjectId, myAssetIds, transfersQuery.data],
  );

  return (
    <div className="space-y-8">
      <DashboardSectionHeading
        id="my-assets"
        title="My Asset Overview"
        description="Fixed assets scoped strictly to your authenticated custodian account."
      />

      <StatsOverviewGrid items={stats} loading={myAssetsQuery.isLoading} columns={4} />

      <QuickActionsPanel
        actions={[
          {
            id: "qa-cust-assets",
            label: "My Assigned Assets",
            description: "Inspect assets under your custody and download documents",
            href: "/custodian/assets",
          },
          {
            id: "qa-cust-receipts",
            label: "Confirm Receipts",
            description: "Confirm pending assignments and incoming processed transfers",
            href: "/custodian/receipts",
          },
          {
            id: "qa-cust-issue",
            label: "Report Maintenance Issue",
            description: "Submit asset defect reports to the internal workshop",
            href: "/custodian/requests?tab=issue",
          },
          {
            id: "qa-cust-transfer",
            label: "Submit Transfer Request",
            description: "Request departmental handover of your assigned asset",
            href: "/custodian/requests?tab=transfer",
          },
        ]}
        unavailableActions={[
          {
            id: "ua-cust-return",
            label: "Direct Return to Unassigned Pool",
            note: "Backend restricts ending assignments (POST /assignments/{id}/end) to ASSET_OFFICER",
          },
        ]}
      />

      <div id="pending-confirmations" className="scroll-mt-20">
        <Card>
          <CardHeader>
            <CardTitle>Pending Custody Confirmations</CardTitle>
            <CardDescription>
              Assigned items from /api/v1/assignments/my-pending awaiting confirmation.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <DataTable
              columns={PENDING_CUSTODY_COLUMNS}
              data={pendingConfirmations}
              rowKey={(item) => item.id}
              loading={myPendingQuery.isLoading}
              error={formatQueryError(myPendingQuery.error)}
              onRetry={() => void myPendingQuery.refetch()}
              emptyTitle="No pending custody confirmations"
              emptyDescription="All assignments directed to your account have been confirmed."
              caption="Pending custody confirmations"
            />
          </CardContent>
        </Card>
      </div>

      <DashboardSectionHeading
        id="condition"
        title="Custody Condition & Maintenance"
        description="Physical condition of your assigned assets and related workshop requests."
      />

      <ResponsiveCardGrid columns={2}>
        <DistributionChartWidget
          title="My Assets Condition Summary"
          description="Condition statuses across your assigned inventory."
          data={aggregateAssetConditionDistribution(myAssets)}
          variant="donut"
          loading={myAssetsQuery.isLoading}
          error={formatQueryError(myAssetsQuery.error)}
          onRetry={() => void myAssetsQuery.refetch()}
          emptyTitle="No assigned assets"
          emptyDescription="Once assets are assigned to you, condition charts populate here."
        />

        <Card>
          <CardHeader>
            <CardTitle>Transfer Activity (My Custody)</CardTitle>
            <CardDescription>
              Transfers involving your custody or assigned assets ({myTransfers.length}).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {myTransfers.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No pending or recent transfers associated with your custody.
              </p>
            ) : (
              <ul className="space-y-2">
                {myTransfers.slice(0, 5).map((tr) => (
                  <li
                    key={tr.id}
                    className="flex items-center justify-between rounded-md border px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-mono font-semibold">{tr.assetTag}</span>{" "}
                      <span className="text-muted-foreground">
                        ({tr.fromDepartmentCode} → {tr.toDepartmentCode})
                      </span>
                    </div>
                    <StatusBadge
                      label={tr.status.replaceAll("_", " ")}
                      tone="info"
                    />
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </ResponsiveCardGrid>

      <RecentAssetsTableWidget
        title="My Assigned Assets"
        description="Custodian-scoped fixed asset records returned by /api/v1/assets."
        assets={myAssets}
        loading={myAssetsQuery.isLoading}
        error={formatQueryError(myAssetsQuery.error)}
        onRetry={() => void myAssetsQuery.refetch()}
        emptyTitle="No assigned assets"
        emptyDescription="No fixed assets are currently assigned to your custody."
      />

      <div id="maintenance" className="scroll-mt-20">
        <WorkOrdersTableWidget
          title="My Related Maintenance Requests"
          description="Workshop maintenance requests opened by you or linked to your assets."
          requests={myMaintenanceRequests}
          loading={maintenanceQuery.isLoading}
          error={formatQueryError(maintenanceQuery.error)}
          onRetry={() => void maintenanceQuery.refetch()}
          emptyTitle="No maintenance requests"
          emptyDescription="No internal workshop requests match your assigned assets."
        />
      </div>
    </div>
  );
}

