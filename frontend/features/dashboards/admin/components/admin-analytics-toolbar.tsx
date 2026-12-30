"use client";

import Link from "next/link";
import { Bell, Calendar, CheckCheck, RefreshCw, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Department } from "@/entities/department/model/department.types";
import type { AuditLog } from "@/entities/reporting/model/reporting.types";
import { formatTimestamp } from "@/features/dashboards/shared/format-error";
import type { AnalyticsDateRange } from "@/shared/utils/dashboard-metrics";

interface AdminAnalyticsToolbarProps {
  currentDateLabel: string;
  departmentFilter: string;
  onDepartmentFilterChange: (value: string) => void;
  departments: readonly Department[];
  dateRange: AnalyticsDateRange;
  onDateRangeChange: (value: AnalyticsDateRange) => void;
  activeChartFilterLabel: string | null;
  onClearChartFilter: () => void;
  onRefresh: () => void;
  refreshing: boolean;
  recentLogs: readonly AuditLog[];
  unreadCount: number;
  seenIds: ReadonlySet<number>;
  onMarkAllRead: () => void;
}

export function AdminAnalyticsToolbar({
  currentDateLabel,
  departmentFilter,
  onDepartmentFilterChange,
  departments,
  dateRange,
  onDateRangeChange,
  activeChartFilterLabel,
  onClearChartFilter,
  onRefresh,
  refreshing,
  recentLogs,
  unreadCount,
  seenIds,
  onMarkAllRead,
}: AdminAnalyticsToolbarProps) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border/90 bg-card p-3.5 shadow-xs lg:flex-row lg:items-center lg:justify-between">
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5 rounded-md bg-muted px-2.5 py-1 font-medium text-foreground">
          <Calendar className="size-3.5 text-primary" aria-hidden="true" />
          <span>{currentDateLabel}</span>
        </span>
        {activeChartFilterLabel ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClearChartFilter}
            className="h-7 gap-1 border-brand-orange/50 bg-brand-orange/12 text-xs text-brand-orange-text hover:bg-brand-orange/20"
          >
            <span>Filtered: {activeChartFilterLabel}</span>
            <X className="size-3" aria-hidden="true" />
          </Button>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Select
          value={departmentFilter}
          onValueChange={(value) => onDepartmentFilterChange(value ?? "ALL")}
        >
          <SelectTrigger
            aria-label="Filter analytics by department"
            className="w-full sm:w-48"
          >
            <SelectValue placeholder="All Departments" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Departments</SelectItem>
            {departments.map((dept) => (
              <SelectItem key={dept.id} value={String(dept.id)}>
                {dept.code} — {dept.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={dateRange}
          onValueChange={(value) =>
            onDateRangeChange((value ?? "ALL") as AnalyticsDateRange)
          }
        >
          <SelectTrigger aria-label="Filter analytics by date range" className="w-full sm:w-40">
            <SelectValue placeholder="Date Range" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Time</SelectItem>
            <SelectItem value="7D">Last 7 Days</SelectItem>
            <SelectItem value="30D">Last 30 Days</SelectItem>
            <SelectItem value="90D">Last 90 Days</SelectItem>
          </SelectContent>
        </Select>

        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-label="System notifications"
                className="relative gap-1.5"
              />
            }
          >
            <Bell className="size-4 text-primary" aria-hidden="true" />
            <span>Notifications</span>
            {unreadCount > 0 ? (
              <Badge className="h-4 min-w-4 bg-brand-orange px-1 text-[10px] font-medium text-brand-orange-foreground tabular-nums">
                {unreadCount}
              </Badge>
            ) : null}
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="w-[min(20rem,calc(100vw-1rem))] sm:w-80"
          >
            <DropdownMenuGroup>
              <DropdownMenuLabel className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-foreground">
                  Recent System Notifications ({recentLogs.length})
                </span>
                {unreadCount > 0 ? (
                  <button
                    type="button"
                    onClick={onMarkAllRead}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                  >
                    <CheckCheck className="size-3" aria-hidden="true" />
                    <span>Mark read</span>
                  </button>
                ) : null}
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              {recentLogs.length === 0 ? (
                <div className="px-3 py-4 text-center text-xs text-muted-foreground">
                  No recent system audit notifications recorded.
                </div>
              ) : (
                recentLogs.slice(0, 5).map((log) => {
                  const isUnread = !seenIds.has(log.id);
                  return (
                    <DropdownMenuItem
                      key={log.id}
                      render={<Link href="/admin/audit" />}
                      className="flex flex-col items-start gap-0.5 py-2"
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="truncate text-[11px] font-medium text-foreground tabular-nums">
                          {log.action} · {log.entityType} #{log.entityId}
                        </span>
                        {isUnread ? (
                          <span
                            className="size-2 shrink-0 rounded-full bg-brand-orange"
                            aria-label="Unread notification"
                          />
                        ) : null}
                      </div>
                      <span className="text-[11px] text-muted-foreground">
                        {log.serviceName} · {formatTimestamp(log.eventTimestamp)}
                      </span>
                    </DropdownMenuItem>
                  );
                })
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                render={<Link href="/admin/audit" />}
                className="justify-center font-medium text-primary"
              >
                View All System Events
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onRefresh}
          disabled={refreshing}
          className="gap-1.5"
        >
          <RefreshCw
            className={`size-3.5 text-primary ${refreshing ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          <span>Refresh</span>
        </Button>
      </div>
    </div>
  );
}

