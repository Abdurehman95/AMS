"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Boxes,
  CheckCircle2,
  ClipboardCheck,
  Wrench,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { AssetAssignment } from "@/entities/assignment/model/assignment.types";
import type { AssetTransfer } from "@/entities/transfer/model/transfer.types";
import { assetServiceClient } from "@/services/asset-service";
import {
  DataTable,
  type DataTableColumn,
} from "@/shared/components/data-display/data-table";
import { ResponsiveCardGrid } from "@/shared/components/data-display/responsive-card-grid";
import { StatusBadge } from "@/shared/components/data-display/status-badge";
import { FeedbackBanner } from "@/shared/components/feedback/feedback-banner";
import { ConfirmationDialog } from "@/shared/components/overlays/confirmation-dialog";
import {
  useAssetsQuery,
  useMaintenanceRequestsQuery,
  useMyAssignmentHistoryQuery,
  useMyPendingAssignmentsQuery,
  useTransfersQuery,
} from "@/shared/hooks/use-dashboard-queries";
import { useToast } from "@/shared/providers/ToastProvider";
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
  resolveErrorMessage,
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
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const [busyAssignmentId, setBusyAssignmentId] = useState<number | null>(null);
  const [busyTransferId, setBusyTransferId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Pass custodianSubjectId explicitly so multi-role users also see strictly their own custody items
  const myAssetsQuery = useAssetsQuery({
    custodianSubjectId,
    page: 0,
    size: 100,
  });
  const myPendingQuery = useMyPendingAssignmentsQuery();
  const myAssignmentHistoryQuery = useMyAssignmentHistoryQuery({ page: 0, size: 15 });
  const transfersQuery = useTransfersQuery({ page: 0, size: 20 });
  const maintenanceQuery = useMaintenanceRequestsQuery({ page: 0, size: 30 });

  const handleConfirmAssignment = async (assignment: AssetAssignment) => {
    setActionError(null);
    setBusyAssignmentId(assignment.id);
    try {
      const res = await assetServiceClient.confirmAssignment(assignment.id);
      notify({
        tone: "success",
        title: "Custody receipt confirmed",
        description: `${res.data.assetTag} assignment is now ACTIVE under your custody.`,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["dashboard", "assignments"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard", "assets"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard", "asset"] }),
      ]);
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setActionError(msg);
      notify({
        tone: "destructive",
        title: "Receipt confirmation failed",
        description: msg,
      });
    } finally {
      setBusyAssignmentId(null);
    }
  };

  const handleConfirmTransferReceipt = async (transfer: AssetTransfer) => {
    setActionError(null);
    setBusyTransferId(transfer.id);
    try {
      const res = await assetServiceClient.confirmTransferReceipt(transfer.id);
      notify({
        tone: "success",
        title: "Transfer receipt confirmed",
        description: `Transfer #${res.data.id} (${res.data.assetTag}) marked RECEIVED under your custody.`,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["dashboard", "transfers"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard", "assignments"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard", "assets"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard", "asset"] }),
      ]);
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setActionError(msg);
      notify({
        tone: "destructive",
        title: "Transfer receipt failed",
        description: msg,
      });
    } finally {
      setBusyTransferId(null);
    }
  };

  const pendingCustodyColumns: readonly DataTableColumn<AssetAssignment>[] = [
    ...PENDING_CUSTODY_COLUMNS,
    {
      key: "actions",
      header: "Actions",
      cell: (row) => (
        <ConfirmationDialog
          title={`Confirm receipt of ${row.assetTag}?`}
          description={`Accepting custody transitions Assignment #${row.id} to ACTIVE under ${row.departmentCode}.`}
          confirmLabel="Confirm Receipt"
          onConfirm={() => void handleConfirmAssignment(row)}
          trigger={
            <Button
              type="button"
              size="xs"
              disabled={busyAssignmentId === row.id}
            >
              <CheckCircle2 className="size-3.5" aria-hidden="true" />
              <span>
                {busyAssignmentId === row.id ? "Confirming..." : "Confirm Receipt"}
              </span>
            </Button>
          }
        />
      ),
    },
  ];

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
  const pendingAssignmentAssetIds = useMemo(
    () => new Set(pendingConfirmations.map((a) => a.assetId)),
    [pendingConfirmations],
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

      {actionError ? (
        <FeedbackBanner
          tone="destructive"
          title="Custodian action failed"
          description={actionError}
        />
      ) : null}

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
              columns={pendingCustodyColumns}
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
                    className="flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-mono font-semibold">{tr.assetTag}</span>{" "}
                      <span className="text-muted-foreground">
                        ({tr.fromDepartmentCode} → {tr.toDepartmentCode})
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge
                        label={tr.status.replaceAll("_", " ")}
                        tone={tr.status === "PROCESSED" ? "warning" : "info"}
                      />
                      {tr.status === "PROCESSED" &&
                      tr.toCustodianSubjectId === custodianSubjectId ? (
                        <ConfirmationDialog
                          title={`Confirm transfer receipt for ${tr.assetTag}?`}
                          description={`Accepting Transfer #${tr.id} activates custody in ${tr.toDepartmentCode}.`}
                          confirmLabel="Confirm Transfer Receipt"
                          onConfirm={() => void handleConfirmTransferReceipt(tr)}
                          trigger={
                            <Button
                              type="button"
                              size="xs"
                              disabled={busyTransferId === tr.id}
                            >
                              <CheckCircle2 className="size-3.5" aria-hidden="true" />
                              <span>
                                {busyTransferId === tr.id
                                  ? "Confirming..."
                                  : "Confirm Receipt"}
                              </span>
                            </Button>
                          }
                        />
                      ) : null}
                    </div>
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
        renderRowActions={(row) => {
          const isPendingConfirm = pendingAssignmentAssetIds.has(row.id);
          const canMaintenance = ["REGISTERED", "AVAILABLE", "ASSIGNED"].includes(
            row.status,
          );
          const canTransfer = row.status === "ASSIGNED" && !isPendingConfirm;
          return (
            <div className="flex flex-wrap gap-1.5">
              <Link
                href={`/custodian/assets/${row.id}`}
                className="inline-flex items-center rounded-md border bg-background px-2 py-1 text-xs font-medium hover:bg-accent"
              >
                Open
              </Link>
              {canMaintenance ? (
                <Link
                  href={`/custodian/requests?assetId=${row.id}&tab=issue`}
                  className="inline-flex items-center rounded-md bg-primary px-2 py-1 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                >
                  Report Issue
                </Link>
              ) : null}
              {canTransfer ? (
                <Link
                  href={`/custodian/requests?assetId=${row.id}&tab=transfer`}
                  className="inline-flex items-center rounded-md border border-primary/40 bg-surface px-2 py-1 text-xs font-medium text-primary hover:bg-muted"
                >
                  Request Transfer
                </Link>
              ) : null}
            </div>
          );
        }}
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

      <Card id="assignment-history">
        <CardHeader>
          <CardTitle className="text-base">My Asset Assignment History</CardTitle>
          <CardDescription>
            Historical and active custody records scoped to your Keycloak account (`/api/v1/assignments/my-history`).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DataTable
            columns={[
              {
                key: "asset",
                header: "Asset",
                cell: (row) => (
                  <div>
                    <div className="font-mono text-xs font-semibold">
                      {row.assetTag}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {row.assetName}
                    </div>
                  </div>
                ),
              },
              {
                key: "dept",
                header: "Department",
                cell: (row) => (
                  <span className="text-xs">
                    {row.departmentCode} — {row.departmentName}
                  </span>
                ),
              },
              {
                key: "assigned",
                header: "Assigned / Confirmed",
                cell: (row) => (
                  <div className="text-xs text-muted-foreground">
                    <p>Assigned: {formatTimestamp(row.assignedAt)}</p>
                    {row.confirmedAt ? (
                      <p>Confirmed: {formatTimestamp(row.confirmedAt)}</p>
                    ) : null}
                  </div>
                ),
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
            ]}
            data={myAssignmentHistoryQuery.data?.content ?? []}
            rowKey={(row) => String(row.id)}
            isLoading={myAssignmentHistoryQuery.isLoading}
            errorMessage={
              myAssignmentHistoryQuery.isError
                ? formatQueryError(myAssignmentHistoryQuery.error)
                : null
            }
            onRetry={() => void myAssignmentHistoryQuery.refetch()}
            emptyTitle="No assignment history found"
            emptyDescription="Asset assignments issued to your account will appear here."
          />
        </CardContent>
      </Card>
    </div>
  );
}

