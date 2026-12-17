"use client";

import Link from "next/link";
import { Building2, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { KeycloakActorUser } from "@/services/keycloak-admin/client";
import {
  DataTable,
  type DataTableColumn,
} from "@/shared/components/data-display/data-table";
import { StatusBadge } from "@/shared/components/data-display/status-badge";
import { FeedbackBanner } from "@/shared/components/feedback/feedback-banner";
import type {
  ChartDatum,
  DepartmentAnalyticsRow,
} from "@/shared/utils/dashboard-metrics";
import { DistributionChartWidget } from "@/widgets/charts";

const DEPT_ANALYTICS_COLUMNS: readonly DataTableColumn<DepartmentAnalyticsRow>[] = [
  {
    key: "code",
    header: "Code",
    cell: (row) => (
      <Link
        href={`/admin/departments?code=${encodeURIComponent(row.code)}`}
        className="font-mono text-xs font-semibold text-primary hover:underline"
      >
        {row.code}
      </Link>
    ),
  },
  {
    key: "name",
    header: "Department",
    cell: (row) => <span className="font-medium text-foreground">{row.name}</span>,
  },
  {
    key: "assets",
    header: "Assets",
    cell: (row) => (
      <span className="font-mono text-xs font-semibold text-primary">
        {row.assetCount}
      </span>
    ),
  },
  {
    key: "employees",
    header: "Employees",
    cell: (row) => (
      <span className="font-mono text-xs font-semibold text-foreground">
        {row.employeeCount}
      </span>
    ),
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

interface AdminOrgAccessRowProps {
  actorDistribution: readonly ChartDatum[];
  usersLoading: boolean;
  usersError: string | null;
  onRetryUsers: () => void;
  recentUsers: readonly KeycloakActorUser[];
  userCounts: {
    available: boolean;
    total: number;
    active: number;
    inactive: number;
  };
  departmentRows: readonly DepartmentAnalyticsRow[];
  departmentsLoading: boolean;
  departmentsError: string | null;
  onRetryDepartments: () => void;
  employeeTotal: number;
  activeEmployeeTotal: number;
}

export function AdminOrgAccessRow({
  actorDistribution,
  usersLoading,
  usersError,
  onRetryUsers,
  recentUsers,
  userCounts,
  departmentRows,
  departmentsLoading,
  departmentsError,
  onRetryDepartments,
  employeeTotal,
  activeEmployeeTotal,
}: AdminOrgAccessRowProps) {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <div className="space-y-4">
        <DistributionChartWidget
          title="Users by Actor Category"
          description="Distribution across all seven Asset-ERP Keycloak realm roles."
          data={actorDistribution}
          variant="bar"
          showPercentages
          loading={usersLoading}
          error={usersError}
          onRetry={onRetryUsers}
          emptyTitle="No user role distribution available"
          emptyDescription="Keycloak Admin BFF returned no human actor accounts."
        />

        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-2 pb-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Users className="size-4 text-primary" aria-hidden="true" />
                <span>Access &amp; Recent Accounts</span>
              </CardTitle>
              <CardDescription>
                Recently registered Keycloak accounts (`asset-erp` realm).
              </CardDescription>
            </div>
            <Link
              href="/admin/users"
              className="text-xs font-medium text-primary hover:underline"
            >
              Manage Users →
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {!userCounts.available ? (
              <FeedbackBanner
                tone="warning"
                title="Keycloak Admin BFF unavailable"
                description="User directory totals require active Keycloak Admin credentials on the Next.js server."
              />
            ) : recentUsers.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No recent Keycloak accounts found.
              </p>
            ) : (
              <ul className="divide-y rounded-lg border">
                {recentUsers.slice(0, 4).map((u) => {
                  const fullName = [u.firstName, u.lastName]
                    .filter(Boolean)
                    .join(" ");
                  return (
                    <li
                      key={u.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-foreground">
                          {fullName || u.username}{" "}
                          <span className="font-mono font-normal text-muted-foreground">
                            @{u.username}
                          </span>
                        </p>
                        <div className="mt-0.5 flex flex-wrap gap-1">
                          {u.roles.slice(0, 3).map((r) => (
                            <Badge key={r} variant="secondary" className="text-[10px]">
                              {r}
                            </Badge>
                          ))}
                        </div>
                      </div>
                      <StatusBadge
                        label={u.enabled ? "ACTIVE" : "DISABLED"}
                        tone={u.enabled ? "success" : "neutral"}
                      />
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="h-fit">
        <CardHeader className="flex flex-row items-start justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Building2 className="size-4 text-primary" aria-hidden="true" />
              <span>Department Overview</span>
            </CardTitle>
            <CardDescription>
              Registered assets and employees (`/api/v1/employees`: {employeeTotal}{" "}
              total, {activeEmployeeTotal} active) per department.
            </CardDescription>
          </div>
          <Link
            href="/admin/departments"
            className="shrink-0 text-xs font-medium text-primary hover:underline"
          >
            View All →
          </Link>
        </CardHeader>
        <CardContent>
          <DataTable
            columns={DEPT_ANALYTICS_COLUMNS}
            data={departmentRows.slice(0, 8)}
            rowKey={(d) => d.departmentId}
            loading={departmentsLoading}
            error={departmentsError}
            onRetry={onRetryDepartments}
            emptyTitle="No departments configured"
            emptyDescription="Register departments under Organization Management."
            caption="Department asset and employee analytics"
          />
        </CardContent>
      </Card>
    </div>
  );
}

