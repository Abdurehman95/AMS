"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { FileBarChart2 } from "lucide-react";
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
import { AuditOversightExplorer } from "@/features/admin-reference/audit-oversight";
import { formatQueryError } from "@/features/dashboards/shared/format-error";
import { reportingServiceClient } from "@/services/reporting-service";
import {
  DataTable,
  type DataTableColumn,
} from "@/shared/components/data-display/data-table";
import { FeedbackBanner } from "@/shared/components/feedback/feedback-banner";
import { useReportHistoryQuery } from "@/shared/hooks/use-dashboard-queries";

type ReportEndpointKey =
  | "inventory"
  | "assignments"
  | "transfers"
  | "conditions"
  | "maintenance"
  | "disposals";

export function AuditorReportsWorkspace() {
  const [selectedReport, setSelectedReport] =
    useState<ReportEndpointKey>("inventory");

  const reportQuery = useQuery({
    queryKey: ["dashboard", "reports", "explorer", selectedReport],
    queryFn: async () => {
      switch (selectedReport) {
        case "inventory":
          return (
            await reportingServiceClient.getAssetInventoryReport({
              page: 0,
              size: 25,
            })
          ).data;
        case "assignments":
          return (
            await reportingServiceClient.getAssignmentReport({
              page: 0,
              size: 25,
            })
          ).data;
        case "transfers":
          return (
            await reportingServiceClient.getTransferReport({
              page: 0,
              size: 25,
            })
          ).data;
        case "conditions":
          return (
            await reportingServiceClient.getConditionReport({
              page: 0,
              size: 25,
            })
          ).data;
        case "maintenance":
          return (
            await reportingServiceClient.getMaintenanceReport({
              page: 0,
              size: 25,
            })
          ).data;
        case "disposals":
          return (
            await reportingServiceClient.getDisposalReport({
              page: 0,
              size: 25,
            })
          ).data;
      }
    },
  });

  const historyQuery = useReportHistoryQuery({ page: 0, size: 20 });

  const rows = reportQuery.data?.content ?? [];
  const dynamicColumns: readonly DataTableColumn<Record<string, unknown>>[] =
    rows.length > 0
      ? Object.keys(rows[0])
          .slice(0, 6)
          .map((key) => ({
            key,
            header: key,
            cell: (row) => (
              <span className="font-mono text-xs">
                {row[key] === null || row[key] === undefined
                  ? "—"
                  : String(row[key])}
              </span>
            ),
          }))
      : [
          {
            key: "empty",
            header: "Report Column",
            cell: () => "—",
          },
        ];

  return (
    <div className="space-y-6">
      <FeedbackBanner
        tone="info"
        title="Read-Only Reporting Scope"
        description="Reporting Service exposes live JSON query reports (/api/v1/reports/*) and persists generation audit entries. Server-side PDF/CSV export endpoints are not exposed by reporting-service."
      />

      <Card>
        <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <FileBarChart2 className="size-4 text-primary" aria-hidden="true" />
              <span>Operational Compliance Reports</span>
            </CardTitle>
            <CardDescription>
              Select an authoritative report endpoint from `reporting-service`.
            </CardDescription>
          </div>
          <Select
            value={selectedReport}
            onValueChange={(v) => setSelectedReport(v as ReportEndpointKey)}
          >
            <SelectTrigger className="w-64">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="inventory">Asset Inventory Report</SelectItem>
              <SelectItem value="assignments">Assignments Report</SelectItem>
              <SelectItem value="transfers">Transfers Report</SelectItem>
              <SelectItem value="conditions">Asset Conditions Report</SelectItem>
              <SelectItem value="maintenance">Maintenance Report</SelectItem>
              <SelectItem value="disposals">Disposals Report</SelectItem>
            </SelectContent>
          </Select>
        </CardHeader>
        <CardContent>
          <DataTable
            columns={dynamicColumns}
            data={rows}
            rowKey={(row, idx) =>
              String(row.id ?? row.assetId ?? row.reportReference ?? idx)
            }
            isLoading={reportQuery.isLoading}
            errorMessage={
              reportQuery.isError ? formatQueryError(reportQuery.error) : null
            }
            onRetry={() => void reportQuery.refetch()}
            emptyTitle="No report rows returned"
            emptyDescription="No matching records exist for this report category yet."
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Report Execution History</CardTitle>
          <CardDescription>
            Audited log of generated compliance reports (`GET /api/v1/reports/history`).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DataTable
            columns={[
              {
                key: "ref",
                header: "Report Ref",
                cell: (r) => (
                  <span className="font-mono text-xs font-semibold">
                    {r.reportReference}
                  </span>
                ),
              },
              {
                key: "type",
                header: "Type",
                cell: (r) => <span className="text-xs">{r.reportType}</span>,
              },
              {
                key: "count",
                header: "Records",
                cell: (r) => <span className="font-mono text-xs">{r.recordCount}</span>,
              },
              {
                key: "actor",
                header: "Generated By",
                cell: (r) => (
                  <span className="font-mono text-xs">{r.generatedBySubjectId}</span>
                ),
              },
            ]}
            data={historyQuery.data?.content ?? []}
            rowKey={(r) => String(r.id)}
            isLoading={historyQuery.isLoading}
            errorMessage={formatQueryError(historyQuery.error)}
            onRetry={() => void historyQuery.refetch()}
            emptyTitle="No generated reports"
            emptyDescription="Compliance report audit entries appear here."
          />
        </CardContent>
      </Card>

      <AuditOversightExplorer />
    </div>
  );
}
