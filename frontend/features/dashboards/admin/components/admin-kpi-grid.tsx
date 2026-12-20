"use client";

import {
  Archive,
  ArrowLeftRight,
  Boxes,
  Building2,
  CheckCircle2,
  Clock,
  KeyRound,
  Layers,
  RotateCcw,
  UserCheck,
  Users,
  UserX,
  Wrench,
} from "lucide-react";
import type { SoftwareSummary } from "@/entities/software/model/software.types";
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
  softwareSummary?: SoftwareSummary;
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
  softwareSummary,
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

  const itamStats: DashboardStatItem[] = [
    {
      id: "kpi-sw-products",
      title: "Software Products",
      value: softwareSummary?.totalProducts ?? 0,
      description: `${softwareSummary?.activeProducts ?? 0} active catalog items`,
      icon: <Layers className="size-4" aria-hidden="true" />,
      href: "/assets/software",
    },
    {
      id: "kpi-sw-licenses",
      title: "Software Licenses",
      value: softwareSummary?.totalLicenses ?? 0,
      description: `${softwareSummary?.expiringSoonLicenses ?? 0} expiring soon · ${softwareSummary?.expiredLicenses ?? 0} expired`,
      icon: <KeyRound className="size-4" aria-hidden="true" />,
      accent:
        (softwareSummary?.expiringSoonLicenses ?? 0) > 0 ||
        (softwareSummary?.expiredLicenses ?? 0) > 0
          ? "orange"
          : "primary",
      href: "/assets/software",
    },
    {
      id: "kpi-sw-seats",
      title: "License Seat Utilization",
      value: `${softwareSummary?.totalAllocatedSeats ?? 0} / ${softwareSummary?.totalPurchasedSeats ?? 0}`,
      description: `${softwareSummary?.totalAvailableSeats ?? 0} available · ${softwareSummary?.reviewRequiredInstallations ?? 0} install reviews`,
      icon: <CheckCircle2 className="size-4" aria-hidden="true" />,
      href: "/auditor/software",
    },
    {
      id: "kpi-itam-returns",
      title: "Pending Renewals & Returns",
      value:
        (softwareSummary?.pendingRenewals ?? 0) +
        (softwareSummary?.pendingAssetReturns ?? 0),
      description: `${softwareSummary?.pendingRenewals ?? 0} renewals · ${softwareSummary?.pendingAssetReturns ?? 0} hardware returns`,
      icon: <RotateCcw className="size-4" aria-hidden="true" />,
      accent:
        (softwareSummary?.pendingRenewals ?? 0) +
          (softwareSummary?.pendingAssetReturns ?? 0) >
        0
          ? "orange"
          : "primary",
      href: "/manager/licenses",
    },
  ];

  return (
    <div className="space-y-4">
      <StatsOverviewGrid items={assetStats} loading={loading} columns={4} />
      <StatsOverviewGrid items={operationalStats} loading={loading} columns={4} />
      <StatsOverviewGrid items={itamStats} loading={loading} columns={4} />
      <StatsOverviewGrid items={orgStats} loading={loading} columns={4} />
    </div>
  );
}

