"use client";

import {
  Archive,
  ArrowLeftRight,
  Boxes,
  Building2,
  CheckCircle2,
  Clock,
  Layers,
  UserCheck,
  Users,
  UserX,
  Wrench,
} from "lucide-react";
import {
  StatsOverviewGrid,
  type DashboardStatItem,
} from "@/widgets/dashboard-stats";

interface AdminKpiGridProps {
  loading: boolean;
  totalAssets: number;
  activeAssets: number;
  maintenanceAssets: number;
  availableAssets: number;
  pendingTransfers: number;
  pendingDisposals: number;
  pendingMaintenance: number;
  completedMaintenance: number;
  totalDepartments: number;
  activeDepartments: number;
  userCounts: {
    available: boolean;
    total: number;
    active: number;
    inactive: number;
  };
}

export function AdminKpiGrid({
  loading,
  totalAssets,
  activeAssets,
  maintenanceAssets,
  availableAssets,
  pendingTransfers,
  pendingDisposals,
  pendingMaintenance,
  completedMaintenance,
  totalDepartments,
  activeDepartments,
  userCounts,
}: AdminKpiGridProps) {
  const assetStats: DashboardStatItem[] = [
    {
      id: "kpi-total-assets",
      title: "Total Registered Assets",
      value: totalAssets,
      description: "Across all active departments",
      icon: <Boxes className="size-4" aria-hidden="true" />,
      href: "/assets/register",
    },
    {
      id: "kpi-active-assets",
      title: "Active Assets",
      value: activeAssets,
      description: "Registered, available & assigned",
      icon: <Layers className="size-4" aria-hidden="true" />,
      href: "/assets/register",
    },
    {
      id: "kpi-maint-assets",
      title: "Assets Under Maintenance",
      value: maintenanceAssets,
      description: "In internal workshop custody",
      icon: <Wrench className="size-4" aria-hidden="true" />,
      accent: "orange",
      href: "/maintenance",
    },
    {
      id: "kpi-available-assets",
      title: "Available Assets",
      value: availableAssets,
      description: "Ready for department assignment",
      icon: <CheckCircle2 className="size-4" aria-hidden="true" />,
      href: "/assets/assignments",
    },
  ];

  const operationalStats: DashboardStatItem[] = [
    {
      id: "kpi-pending-transfers",
      title: "Pending Transfer Requests",
      value: pendingTransfers,
      description: "Awaiting manager approval",
      icon: <ArrowLeftRight className="size-4" aria-hidden="true" />,
      accent: "orange",
      href: "/manager/transfers",
    },
    {
      id: "kpi-pending-disposals",
      title: "Pending Disposal Requests",
      value: pendingDisposals,
      description: "Awaiting disposal authorization",
      icon: <Archive className="size-4" aria-hidden="true" />,
      accent: "orange",
      href: "/manager/disposals",
    },
    {
      id: "kpi-pending-maint",
      title: "Pending Maintenance Requests",
      value: pendingMaintenance,
      description: "Requested or awaiting repair decision",
      icon: <Clock className="size-4" aria-hidden="true" />,
      accent: "orange",
      href: "/maintenance/orders",
    },
    {
      id: "kpi-completed-maint",
      title: "Completed Maintenance Requests",
      value: completedMaintenance,
      description: "Resolved internal workshop orders",
      icon: <CheckCircle2 className="size-4" aria-hidden="true" />,
      href: "/maintenance/orders",
    },
  ];

  const orgStats: DashboardStatItem[] = [
    {
      id: "kpi-total-depts",
      title: "Total Departments",
      value: totalDepartments,
      description: `${activeDepartments} active organizational units`,
      icon: <Building2 className="size-4" aria-hidden="true" />,
      href: "/admin/departments",
    },
    {
      id: "kpi-total-users",
      title: "Total System Users",
      value: userCounts.available ? userCounts.total : "Unavailable",
      description: userCounts.available
        ? "Keycloak realm `asset-erp` accounts"
        : "Keycloak Admin BFF offline",
      icon: <Users className="size-4" aria-hidden="true" />,
      href: "/admin/users",
    },
    {
      id: "kpi-active-users",
      title: "Active System Users",
      value: userCounts.available ? userCounts.active : "Unavailable",
      description: userCounts.available
        ? "Enabled Keycloak accounts"
        : "Keycloak Admin BFF offline",
      icon: <UserCheck className="size-4" aria-hidden="true" />,
      href: "/admin/users",
    },
    {
      id: "kpi-inactive-users",
      title: "Inactive System Users",
      value: userCounts.available ? userCounts.inactive : "Unavailable",
      description: userCounts.available
        ? "Disabled Keycloak accounts"
        : "Keycloak Admin BFF offline",
      icon: <UserX className="size-4" aria-hidden="true" />,
      accent: "orange",
      href: "/admin/users",
    },
  ];

  return (
    <div className="space-y-4">
      <StatsOverviewGrid items={assetStats} loading={loading} columns={4} />
      <StatsOverviewGrid items={operationalStats} loading={loading} columns={4} />
      <StatsOverviewGrid items={orgStats} loading={loading} columns={4} />
    </div>
  );
}

