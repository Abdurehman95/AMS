"use client";

import { useMemo } from "react";
import Link from "next/link";
import {
  Archive,
  ArrowLeftRight,
  CheckSquare,
  KeyRound,
  Wrench,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { DisposalRequest } from "@/entities/disposal/model/disposal.types";
import type { AssetTransfer } from "@/entities/transfer/model/transfer.types";
import {
  DataTable,
  type DataTableColumn,
} from "@/shared/components/data-display/data-table";
import { ResponsiveCardGrid } from "@/shared/components/data-display/responsive-card-grid";
import { StatusBadge } from "@/shared/components/data-display/status-badge";
import {
  useDisposalRequestsQuery,
  useLicenseRenewalsQuery,
  useMaintenanceRequestsQuery,
  useManagementSummaryQuery,
  usePendingDisposalApprovalsQuery,
  usePendingMaintenanceApprovalsQuery,
  useTransfersQuery,
} from "@/shared/hooks/use-dashboard-queries";
import { DistributionChartWidget } from "@/widgets/charts";
import {
  DashboardSectionHeading,
  QuickActionsPanel,
  StatsOverviewGrid,
  type DashboardStatItem,
} from "@/widgets/dashboard-stats";
import { WorkOrdersTableWidget } from "@/widgets/maintenance-summary";
import {
  PendingApprovalsWidget,
  type PendingApprovalItem,
} from "@/widgets/pending-approvals";
import {
  formatQueryError,
  formatTimestamp,
} from "@/features/dashboards/shared/format-error";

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
    header: "Movement",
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
        tone={row.status === "PENDING_APPROVAL" ? "warning" : "info"}
      />
    ),
  },
  {
    key: "requested",
    header: "Requested",
    cell: (row) => (
      <span className="text-xs text-muted-foreground">
        {formatTimestamp(row.requestedAt)}
      </span>
    ),
  },
];

const DISPOSAL_COLUMNS: readonly DataTableColumn<DisposalRequest>[] = [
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
    key: "reason",
    header: "Reason",
    cell: (row) => (
      <span className="block max-w-xs truncate text-xs">{row.reason}</span>
    ),
  },
  {
    key: "status",
    header: "Status",
    cell: (row) => (
      <StatusBadge
        label={row.status.replaceAll("_", " ")}
        tone={row.status === "PENDING_APPROVAL" ? "warning" : "info"}
      />
    ),
  },
  {
    key: "date",
    header: "Requested Date",
    cell: (row) => (
      <span className="text-xs text-muted-foreground">{row.requestedDate}</span>
    ),
  },
];

export function ManagerDashboard() {
  const summaryQuery = useManagementSummaryQuery();
  const pendingTransfersQuery = useTransfersQuery({
    status: "PENDING_APPROVAL",
    page: 0,
    size: 20,
  });
  const pendingMaintApprovalsQuery = usePendingMaintenanceApprovalsQuery({
    page: 0,
    size: 20,
  });
  const pendingDisposalApprovalsQuery = usePendingDisposalApprovalsQuery({
    page: 0,
    size: 20,
  });
  const pendingRenewalsQuery = useLicenseRenewalsQuery({
    status: "PENDING_APPROVAL",
    page: 0,
    size: 20,
  });
  const recentTransfersQuery = useTransfersQuery({ page: 0, size: 8 });
  const recentMaintenanceQuery = useMaintenanceRequestsQuery({
    page: 0,
    size: 8,
  });
  const recentDisposalsQuery = useDisposalRequestsQuery({ page: 0, size: 8 });

  const pendingTransfersCount = pendingTransfersQuery.data?.totalElements ?? 0;
  const pendingMaintCount = pendingMaintApprovalsQuery.data?.totalElements ?? 0;
  const pendingDisposalCount =
    pendingDisposalApprovalsQuery.data?.totalElements ?? 0;
  const pendingRenewalsCount = pendingRenewalsQuery.data?.totalElements ?? 0;
  const totalPending =
    pendingTransfersCount +
    pendingMaintCount +
    pendingDisposalCount +
    pendingRenewalsCount;

  const stats: DashboardStatItem[] = [
    {
      id: "total-pending",
      title: "Total Pending Approvals",
      value: totalPending,
      description: "Transfers, maintenance, disposals & renewals",
      icon: <CheckSquare className="size-4" aria-hidden="true" />,
      accent: "orange",
      href: "#approval-queue",
    },
    {
      id: "pending-transfers",
      title: "Pending Transfers",
      value: pendingTransfersCount,
      description: `${summaryQuery.data?.totalTransfers ?? 0} total asset transfers`,
      icon: <ArrowLeftRight className="size-4" aria-hidden="true" />,
      href: "/manager/transfers",
    },
    {
      id: "pending-maintenance",
      title: "Major Repair Approvals",
      value: pendingMaintCount,
      description: `${summaryQuery.data?.totalMaintenanceRequests ?? 0} total maintenance requests`,
      icon: <Wrench className="size-4" aria-hidden="true" />,
      href: "/manager/maintenance",
    },
    {
      id: "pending-disposals",
      title: "Pending Disposals",
      value: pendingDisposalCount,
      description: `${summaryQuery.data?.totalDisposals ?? 0} total disposal requests`,
      icon: <Archive className="size-4" aria-hidden="true" />,
      href: "/manager/disposals",
    },
    {
      id: "pending-renewals",
      title: "License Renewals",
      value: pendingRenewalsCount,
      description: "Pending software license renewals",
      icon: <KeyRound className="size-4" aria-hidden="true" />,
      accent: pendingRenewalsCount > 0 ? "orange" : "primary",
      href: "/manager/licenses",
    },
  ];

  const queueItems: PendingApprovalItem[] = useMemo(() => {
    const transfers = (pendingTransfersQuery.data?.content ?? []).map((t) => ({
      id: `transfer-${t.id}`,
      domain: "TRANSFER" as const,
      reference: `${t.assetTag} (${t.fromDepartmentCode} → ${t.toDepartmentCode})`,
      requestedBy: t.requestedBySubjectId,
      requestedAt: formatTimestamp(t.requestedAt),
      status: t.status,
      actionNote: "Review & decide in Transfer Approvals",
      href: "/manager/transfers",
    }));

    const maintenance = (pendingMaintApprovalsQuery.data?.content ?? []).map(
      (m) => ({
        id: `maint-${m.id}`,
        domain: "MAINTENANCE" as const,
        reference: `Maintenance Request #${m.maintenanceRequestId}`,
        requestedBy: m.requestedBySubjectId,
        requestedAt: formatTimestamp(m.requestedAt),
        status: m.approvalStatus,
        actionNote: "Review diagnosis & decide in Maintenance Approvals",
        href: "/manager/maintenance",
      }),
    );

    const disposals = (pendingDisposalApprovalsQuery.data?.content ?? []).map(
      (d) => ({
        id: `disposal-${d.id}`,
        domain: "DISPOSAL" as const,
        reference: `${d.assetTag} — ${d.assetName}`,
        requestedBy: d.requestedBySubjectId,
        requestedAt: d.requestedDate,
        status: d.status,
        actionNote: "Review & decide in Disposal Approvals",
        href: "/manager/disposals",
      }),
    );

    return [...transfers, ...maintenance, ...disposals];
  }, [
    pendingDisposalApprovalsQuery.data,
    pendingMaintApprovalsQuery.data,
    pendingTransfersQuery.data,
  ]);

  const approvalChart = useMemo(() => {
    const data = [];
    if (pendingTransfersCount > 0) {
      data.push({
        key: "TRANSFER",
        label: "Transfers",
        count: pendingTransfersCount,
        tone: "warning" as const,
      });
    }
    if (pendingMaintCount > 0) {
      data.push({
        key: "MAINTENANCE",
        label: "Major Maintenance",
        count: pendingMaintCount,
        tone: "info" as const,
      });
    }
    if (pendingDisposalCount > 0) {
      data.push({
        key: "DISPOSAL",
        label: "Disposals",
        count: pendingDisposalCount,
        tone: "danger" as const,
      });
    }
    return data;
  }, [pendingDisposalCount, pendingMaintCount, pendingTransfersCount]);

  const queueLoading =
    pendingTransfersQuery.isLoading &&
    pendingMaintApprovalsQuery.isLoading &&
    pendingDisposalApprovalsQuery.isLoading;

  const queueError =
    formatQueryError(pendingTransfersQuery.error) ??
    formatQueryError(pendingMaintApprovalsQuery.error) ??
    formatQueryError(pendingDisposalApprovalsQuery.error);

  return (
    <div className="space-y-8">
      <DashboardSectionHeading
        id="approval-queue"
        title="Approval Overview & Queue"
        description="Pending decisions across transfers, major workshop repairs, and asset disposals."
      />

      <StatsOverviewGrid items={stats} loading={queueLoading} columns={4} />

      <ResponsiveCardGrid columns={2}>
        <PendingApprovalsWidget
          items={queueItems}
          loading={queueLoading}
          error={queueError}
          onRetry={() => {
            void pendingTransfersQuery.refetch();
            void pendingMaintApprovalsQuery.refetch();
            void pendingDisposalApprovalsQuery.refetch();
          }}
        />
        <DistributionChartWidget
          title="Pending Approvals by Domain"
          description="Pending queue distribution requiring Authorized Manager review."
          data={approvalChart}
          variant="donut"
          loading={queueLoading}
          error={queueError}
          onRetry={() => {
            void pendingTransfersQuery.refetch();
            void pendingMaintApprovalsQuery.refetch();
            void pendingDisposalApprovalsQuery.refetch();
          }}
          emptyTitle="Approval queue clear"
          emptyDescription="No pending transfers, major maintenance approvals, or disposals."
        />
      </ResponsiveCardGrid>

      <DashboardSectionHeading
        id="operations"
        title="Operational Oversight"
        description="Recent transfers, workshop maintenance requests, and disposal requests."
      />

      <Tabs defaultValue="transfers" className="space-y-4">
        <TabsList>
          <TabsTrigger value="transfers">Transfers</TabsTrigger>
          <TabsTrigger value="maintenance">Maintenance</TabsTrigger>
          <TabsTrigger value="disposals">Disposals</TabsTrigger>
        </TabsList>

        <TabsContent value="transfers">
          <Card>
            <CardHeader className="gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>Recent Asset Transfers</CardTitle>
                <CardDescription>
                  Inter-departmental transfer requests from /api/v1/transfers.
                </CardDescription>
              </div>
              <Link
                href="/manager/transfers"
                className="text-xs font-medium text-primary hover:underline"
              >
                Open Transfer Approvals →
              </Link>
            </CardHeader>
            <CardContent>
              <DataTable
                columns={TRANSFER_COLUMNS}
                data={recentTransfersQuery.data?.content ?? []}
                rowKey={(r) => r.id}
                loading={recentTransfersQuery.isLoading}
                error={formatQueryError(recentTransfersQuery.error)}
                onRetry={() => void recentTransfersQuery.refetch()}
                emptyTitle="No transfer records"
                emptyDescription="Transfer activity will appear here."
                caption="Asset transfers"
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="maintenance">
          <WorkOrdersTableWidget
            requests={recentMaintenanceQuery.data?.content ?? []}
            loading={recentMaintenanceQuery.isLoading}
            error={formatQueryError(recentMaintenanceQuery.error)}
            onRetry={() => void recentMaintenanceQuery.refetch()}
          />
        </TabsContent>

        <TabsContent value="disposals">
          <Card>
            <CardHeader className="gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>Recent Disposal Requests</CardTitle>
                <CardDescription>
                  Retirement & disposal requests from /api/v1/disposals/requests.
                </CardDescription>
              </div>
              <Link
                href="/manager/disposals"
                className="text-xs font-medium text-primary hover:underline"
              >
                Open Disposal Approvals →
              </Link>
            </CardHeader>
            <CardContent>
              <DataTable
                columns={DISPOSAL_COLUMNS}
                data={recentDisposalsQuery.data?.content ?? []}
                rowKey={(d) => d.id}
                loading={recentDisposalsQuery.isLoading}
                error={formatQueryError(recentDisposalsQuery.error)}
                onRetry={() => void recentDisposalsQuery.refetch()}
                emptyTitle="No disposal requests"
                emptyDescription="Asset disposal requests will appear here."
                caption="Disposal requests"
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <QuickActionsPanel
        actions={[
          {
            id: "qa-mgr-transfers",
            label: "Transfer Approvals",
            description: "Review and approve/reject pending departmental transfers",
            href: "/manager/transfers",
          },
          {
            id: "qa-mgr-disposals",
            label: "Disposal Approvals",
            description: "Authorize or reject asset retirement requests",
            href: "/manager/disposals",
          },
          {
            id: "qa-mgr-maintenance",
            label: "Major Maintenance Approvals",
            description: "Inspect diagnoses and decide major workshop repairs",
            href: "/manager/maintenance",
          },
          {
            id: "qa-mgr-licenses",
            label: "License Renewal Approvals",
            description: "Approve or reject software license renewal requests",
            href: "/manager/licenses",
          },
          {
            id: "qa-mgr-audit",
            label: "Audit & Executive Reports",
            description: "Inspect read-only lifecycle reports and audit trail",
            href: "/auditor",
          },
        ]}
      />
    </div>
  );
}

