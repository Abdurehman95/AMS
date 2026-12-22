"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Activity, Wrench } from "lucide-react";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type {
  ActivityScope,
  MaintenanceActivity,
  OperationalActivity,
} from "@/entities/itam-ops/model/itam-ops.types";
import { resolveErrorMessage } from "@/features/dashboards/shared/format-error";
import { itamOpsServiceClient } from "@/services/itam-ops-service";
import { maintenanceServiceClient } from "@/services/maintenance-service";
import {
  DataTable,
  type DataTableColumn,
} from "@/shared/components/data-display/data-table";
import { StatusBadge } from "@/shared/components/data-display/status-badge";
import { SearchInput } from "@/shared/components/forms/search-input";
import { Pagination, usePagination } from "@/shared/components/pagination";

interface RecentActivityWorkspaceProps {
  title?: string;
  description?: string;
  includeMaintenance?: boolean;
}

export function RecentActivityWorkspace({
  title = "Recent Operational Activity",
  description = "Role-scoped operational events across asset, licensing, kit, offboarding, location, and inventory workflows (distinct from immutable audit logs).",
  includeMaintenance = false,
}: RecentActivityWorkspaceProps) {
  const [scopeFilter, setScopeFilter] = useState<"ALL" | ActivityScope>("ALL");
  const [eventFilter, setEventFilter] = useState("");
  const assetPagination = usePagination(15);
  const maintPagination = usePagination(15);

  const assetActivityQuery = useQuery({
    queryKey: [
      "itam-ops",
      "operational-activity",
      {
        page: assetPagination.page,
        pageSize: assetPagination.size,
        scopeFilter,
        eventFilter,
      },
    ],
    queryFn: async () => {
      const res = await itamOpsServiceClient.listOperationalActivity({
        page: assetPagination.page,
        size: assetPagination.size,
        scope: scopeFilter === "ALL" ? undefined : scopeFilter,
        eventType: eventFilter.trim() || undefined,
      });
      return res.data;
    },
  });

  const maintActivityQuery = useQuery({
    queryKey: [
      "itam-ops",
      "maintenance-activity",
      { page: maintPagination.page, pageSize: maintPagination.size },
    ],
    enabled: includeMaintenance,
    queryFn: async () => {
      const res = await maintenanceServiceClient.listActivity({
        page: maintPagination.page,
        size: maintPagination.size,
      });
      return res.data;
    },
  });

  const assetCols: DataTableColumn<OperationalActivity>[] = [
    {
      key: "when",
      header: "Timestamp",
      cell: (row) => (
        <span className="font-mono text-xs text-muted-foreground">
          {new Date(row.occurredAt).toLocaleString()}
        </span>
      ),
    },
    {
      key: "event",
      header: "Event & Scope",
      cell: (row) => (
        <div>
          <p className="font-semibold text-[#252B35]">{row.eventType}</p>
          <p className="text-xs text-[#0756A5]">{row.scope}</p>
        </div>
      ),
    },
    {
      key: "resource",
      header: "Resource",
      cell: (row) => (
        <span className="font-mono text-xs">
          {row.resourceReference ?? `${row.entityType} #${row.entityId}`}
        </span>
      ),
    },
    {
      key: "summary",
      header: "Summary",
      cell: (row) => <span className="text-xs">{row.summary}</span>,
    },
    {
      key: "outcome",
      header: "Outcome",
      cell: (row) => (
        <StatusBadge
          tone={row.outcome === "WARNING" ? "warning" : "success"}
          label={row.outcome}
        />
      ),
    },
  ];

  const maintCols: DataTableColumn<MaintenanceActivity>[] = [
    {
      key: "when",
      header: "Timestamp",
      cell: (row) => (
        <span className="font-mono text-xs text-muted-foreground">
          {new Date(row.occurredAt).toLocaleString()}
        </span>
      ),
    },
    {
      key: "event",
      header: "Maintenance Event",
      cell: (row) => (
        <span className="font-semibold text-[#252B35]">{row.eventType}</span>
      ),
    },
    {
      key: "ref",
      header: "Reference",
      cell: (row) => (
        <span className="font-mono text-xs text-[#0756A5]">
          {row.requestReference ?? `${row.entityType} #${row.entityId}`}
        </span>
      ),
    },
    {
      key: "summary",
      header: "Summary",
      cell: (row) => <span className="text-xs">{row.summary}</span>,
    },
    {
      key: "outcome",
      header: "Outcome",
      cell: (row) => <StatusBadge tone="success" label={row.outcome} />,
    },
  ];

  const assetFeedCard = (
    <Card>
      <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <Activity className="size-4 text-[#0756A5]" />
            <span>
              {title} ({assetActivityQuery.data?.totalElements ?? 0})
            </span>
          </CardTitle>
          <CardDescription>{description}</CardDescription>
        </div>
        <div className="flex flex-wrap gap-2">
          <Select
            value={scopeFilter}
            onValueChange={(v) => {
              setScopeFilter((v as "ALL" | ActivityScope) ?? "ALL");
              assetPagination.setPage(0);
            }}
          >
            <SelectTrigger className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Scopes</SelectItem>
              <SelectItem value="ASSET">ASSET</SelectItem>
              <SelectItem value="RECEIVING">RECEIVING</SelectItem>
              <SelectItem value="CUSTODIAN">CUSTODIAN</SelectItem>
              <SelectItem value="APPROVAL">APPROVAL</SelectItem>
              <SelectItem value="ADMIN">ADMIN</SelectItem>
            </SelectContent>
          </Select>
          <SearchInput
            value={eventFilter}
            onChange={(v) => {
              setEventFilter(v);
              assetPagination.setPage(0);
            }}
            placeholder="Filter exact event type..."
            className="w-full sm:w-52"
          />
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <DataTable
          columns={assetCols}
          data={assetActivityQuery.data?.content ?? []}
          rowKey={(row) => String(row.id)}
          loading={assetActivityQuery.isLoading}
          error={
            assetActivityQuery.isError
              ? resolveErrorMessage(assetActivityQuery.error)
              : null
          }
          onRetry={() => void assetActivityQuery.refetch()}
          emptyTitle="No recent operational events"
          emptyDescription="Completed operational actions within your role scope appear here."
        />
        <Pagination
          page={assetPagination.page}
          pageSize={assetPagination.size}
          totalPages={assetActivityQuery.data?.totalPages ?? 0}
          totalElements={assetActivityQuery.data?.totalElements ?? 0}
          onPageChange={assetPagination.setPage}
          onPageSizeChange={assetPagination.setSize}
          itemLabel="events"
          isLoading={assetActivityQuery.isFetching}
        />
      </CardContent>
    </Card>
  );

  if (!includeMaintenance) {
    return assetFeedCard;
  }

  return (
    <Tabs defaultValue="asset" className="space-y-4">
      <TabsList>
        <TabsTrigger value="asset">Asset & Custody Activity</TabsTrigger>
        <TabsTrigger value="maintenance">
          Workshop Maintenance Activity
        </TabsTrigger>
      </TabsList>
      <TabsContent value="asset">{assetFeedCard}</TabsContent>
      <TabsContent value="maintenance">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Wrench className="size-4 text-[#F58220]" />
              <span>
                Maintenance Activity (
                {maintActivityQuery.data?.totalElements ?? 0})
              </span>
            </CardTitle>
            <CardDescription>
              Role-scoped maintenance work orders, inspections, diagnoses,
              approvals, and spare-part events.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <DataTable
              columns={maintCols}
              data={maintActivityQuery.data?.content ?? []}
              rowKey={(row) => String(row.id)}
              loading={maintActivityQuery.isLoading}
              error={
                maintActivityQuery.isError
                  ? resolveErrorMessage(maintActivityQuery.error)
                  : null
              }
              onRetry={() => void maintActivityQuery.refetch()}
              emptyTitle="No maintenance activity recorded yet"
              emptyDescription="Workshop repairs and material events appear here."
            />
            <Pagination
              page={maintPagination.page}
              pageSize={maintPagination.size}
              totalPages={maintActivityQuery.data?.totalPages ?? 0}
              totalElements={maintActivityQuery.data?.totalElements ?? 0}
              onPageChange={maintPagination.setPage}
              onPageSizeChange={maintPagination.setSize}
              itemLabel="events"
              isLoading={maintActivityQuery.isFetching}
            />
          </CardContent>
        </Card>
      </TabsContent>
    </Tabs>
  );
}
