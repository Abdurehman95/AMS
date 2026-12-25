"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { KeyRound, Layers, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { AssetCondition } from "@/entities/asset/model/asset.types";
import type {
  AssetReturn,
  LicenseAllocation,
  SoftwareInstallation,
} from "@/entities/software/model/software.types";
import { useAuth } from "@/features/authentication/hooks/use-auth";
import { hasUserPermission } from "@/features/authentication/utils/roles";
import {
  formatQueryError,
  formatTimestamp,
  resolveErrorMessage,
} from "@/features/dashboards/shared/format-error";
import { softwareServiceClient } from "@/services/software-service";
import {
  DataTable,
  type DataTableColumn,
} from "@/shared/components/data-display/data-table";
import { StatusBadge } from "@/shared/components/data-display/status-badge";
import { FeedbackBanner } from "@/shared/components/feedback/feedback-banner";
import { FormField } from "@/shared/components/forms/form-field";
import { Pagination, usePagination } from "@/shared/components/pagination";
import {
  useAssetReturnsQuery,
  useLicenseAllocationsQuery,
  useMyAssignmentHistoryQuery,
  useSoftwareInstallationsQuery,
} from "@/shared/hooks/use-dashboard-queries";
import { useToast } from "@/shared/providers/ToastProvider";

const CONDITIONS: readonly AssetCondition[] = [
  "NEW",
  "GOOD",
  "FAIR",
  "POOR",
  "DAMAGED",
];

export function CustodianSoftwareWorkspace() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { notify } = useToast();
  const canRequestReturn = hasUserPermission(user, "ASSET_RETURN_REQUEST");

  const allocPag = usePagination(10);
  const installPag = usePagination(10);
  const returnPag = usePagination(10);

  const [assignmentId, setAssignmentId] = useState("");
  const [returnReason, setReturnReason] = useState("");
  const [reportedCondition, setReportedCondition] =
    useState<AssetCondition>("GOOD");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const myActiveAssignmentsQuery = useMyAssignmentHistoryQuery({
    status: "ACTIVE",
    page: 0,
    size: 50,
  });
  const allocationsQuery = useLicenseAllocationsQuery({
    page: allocPag.page,
    size: allocPag.size,
  });
  const installationsQuery = useSoftwareInstallationsQuery({
    page: installPag.page,
    size: installPag.size,
  });
  const returnsQuery = useAssetReturnsQuery({
    page: returnPag.page,
    size: returnPag.size,
  });

  const activeAssignments = useMemo(
    () => myActiveAssignmentsQuery.data?.content ?? [],
    [myActiveAssignmentsQuery.data],
  );
  const effectiveAssignmentId =
    assignmentId ||
    (activeAssignments[0] ? String(activeAssignments[0].id) : "");

  const handleRequestReturn = async (e: FormEvent) => {
    e.preventDefault();
    if (!effectiveAssignmentId || !returnReason.trim()) {
      setErrorMsg("Select an active assignment and enter a return reason.");
      return;
    }
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await softwareServiceClient.requestAssetReturn({
        assignmentId: Number(effectiveAssignmentId),
        returnReason: returnReason.trim(),
        reportedCondition,
      });
      setReturnReason("");
      notify({
        tone: "success",
        title: "Asset return requested",
        description:
          "Submitted to Asset Officer for physical inspection and custody closure.",
      });
      await queryClient.invalidateQueries({
        queryKey: ["dashboard", "asset-returns"],
      });
      await queryClient.invalidateQueries({
        queryKey: ["dashboard", "assignments"],
      });
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setErrorMsg(msg);
      notify({
        tone: "destructive",
        title: "Return request failed",
        description: msg,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const allocCols: readonly DataTableColumn<LicenseAllocation>[] = [
    {
      key: "license",
      header: "Software License",
      cell: (r) => (
        <div>
          <p className="font-mono text-xs font-semibold">{r.licenseCode}</p>
          <p className="text-xs">{r.productName}</p>
        </div>
      ),
    },
    {
      key: "target",
      header: "Scope",
      cell: (r) => (
        <span className="text-xs">
          {r.allocationTargetType === "EMPLOYEE"
            ? `User Seat (${r.employeeName ?? "Assigned"})`
            : `Device (${r.assetTag ?? "Hardware"})`}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (r) => (
        <StatusBadge
          label={r.status}
          tone={r.status === "ACTIVE" ? "success" : "neutral"}
        />
      ),
    },
  ];

  const installCols: readonly DataTableColumn<SoftwareInstallation>[] = [
    {
      key: "asset",
      header: "Assigned Hardware",
      cell: (r) => (
        <span className="font-mono text-xs font-semibold">
          {r.assetTag} — {r.assetName}
        </span>
      ),
    },
    {
      key: "software",
      header: "Installed Software",
      cell: (r) => (
        <div className="text-xs">
          <p className="font-medium">{r.productName}</p>
          <p className="text-muted-foreground">
            {r.publisher} {r.installedVersion ? `· v${r.installedVersion}` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "compliance",
      header: "Compliance",
      cell: (r) => (
        <StatusBadge
          label={r.complianceStatus.replaceAll("_", " ")}
          tone={
            r.complianceStatus === "COMPLIANT"
              ? "success"
              : r.complianceStatus === "REVIEW_REQUIRED"
                ? "warning"
                : r.complianceStatus === "NON_COMPLIANT"
                  ? "danger"
                  : "neutral"
          }
        />
      ),
    },
  ];

  const returnCols: readonly DataTableColumn<AssetReturn>[] = [
    {
      key: "asset",
      header: "Asset",
      cell: (r) => (
        <div>
          <p className="font-mono text-xs font-semibold">{r.assetTag}</p>
          <p className="text-xs text-muted-foreground">{r.assetName}</p>
        </div>
      ),
    },
    {
      key: "reason",
      header: "Reason",
      cell: (r) => <span className="text-xs">{r.returnReason}</span>,
    },
    {
      key: "status",
      header: "Status",
      cell: (r) => (
        <StatusBadge
          label={r.status.replaceAll("_", " ")}
          tone={
            r.status === "CONFIRMED"
              ? "success"
              : r.status === "PENDING_CONFIRMATION"
                ? "warning"
                : "neutral"
          }
        />
      ),
    },
    {
      key: "requestedAt",
      header: "Requested",
      cell: (r) => (
        <span className="text-xs text-muted-foreground">
          {formatTimestamp(r.requestedAt)}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {errorMsg ? (
        <FeedbackBanner
          tone="destructive"
          title="Custodian request notice"
          description={errorMsg}
        />
      ) : null}

      {canRequestReturn ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <RotateCcw className="size-4 text-primary" aria-hidden="true" />
              <span>Request Hardware Asset Return</span>
            </CardTitle>
            <CardDescription>
              Initiate returning an actively assigned IT hardware asset to central inventory. Asset Officer inspection closes custody cleanly.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {activeAssignments.length === 0 ? (
              <FeedbackBanner
                tone="info"
                title="No active assignments eligible for return"
                description="Confirm pending receipts or wait for an assignment before submitting a hardware return."
              />
            ) : (
              <form onSubmit={handleRequestReturn} className="grid gap-3 md:grid-cols-4">
                <FormField htmlFor="ret-assign" label="Assigned Asset" required>
                  <Select
                    value={effectiveAssignmentId}
                    onValueChange={(v) => v && setAssignmentId(v)}
                  >
                    <SelectTrigger id="ret-assign">
                      <SelectValue placeholder="Select assigned asset">
                        {(val) => {
                          const found = activeAssignments.find(
                            (a) => String(a.id) === String(val),
                          );
                          return found
                            ? `${found.assetTag} — ${found.assetName}`
                            : "Select assigned asset";
                        }}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {activeAssignments.map((a) => (
                        <SelectItem key={a.id} value={String(a.id)}>
                          {a.assetTag} — {a.assetName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>
                <FormField htmlFor="ret-cond" label="Reported Condition">
                  <Select
                    value={reportedCondition}
                    onValueChange={(v) =>
                      v && setReportedCondition(v as AssetCondition)
                    }
                  >
                    <SelectTrigger id="ret-cond">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CONDITIONS.map((c) => (
                        <SelectItem key={c} value={c}>
                          {c}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>
                <FormField
                  htmlFor="ret-reason"
                  label="Return Reason"
                  required
                  className="md:col-span-2"
                >
                  <Input
                    id="ret-reason"
                    value={returnReason}
                    onChange={(e) => setReturnReason(e.target.value)}
                    placeholder="Department rotation / hardware replacement / project completed"
                    required
                  />
                </FormField>
                <div className="md:col-span-4">
                  <Button type="submit" disabled={submitting}>
                    {submitting ? "Submitting..." : "Submit Return Request"}
                  </Button>
                </div>
              </form>
            )}
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <KeyRound className="size-4 text-primary" aria-hidden="true" />
              <span>My Software License Allocations</span>
            </CardTitle>
            <CardDescription>
              User and device license entitlements assigned to your custody scope.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <DataTable
              columns={allocCols}
              data={allocationsQuery.data?.content ?? []}
              rowKey={(r) => String(r.id)}
              isLoading={allocationsQuery.isLoading}
              errorMessage={
                allocationsQuery.isError
                  ? formatQueryError(allocationsQuery.error)
                  : null
              }
              emptyTitle="No software allocations"
              emptyDescription="Software seats assigned to you or your devices will appear here."
            />
            <Pagination
              page={allocPag.page}
              pageSize={allocPag.size}
              totalPages={allocationsQuery.data?.totalPages ?? 0}
              totalElements={allocationsQuery.data?.totalElements ?? 0}
              onPageChange={allocPag.setPage}
              onPageSizeChange={allocPag.setSize}
              itemLabel="allocations"
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Layers className="size-4 text-primary" aria-hidden="true" />
              <span>Software Installed on My Hardware</span>
            </CardTitle>
            <CardDescription>
              Software installations tracked across your assigned IT assets.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <DataTable
              columns={installCols}
              data={installationsQuery.data?.content ?? []}
              rowKey={(r) => String(r.id)}
              isLoading={installationsQuery.isLoading}
              emptyTitle="No software installations recorded"
              emptyDescription="Installations recorded by IT staff on your hardware appear here."
            />
            <Pagination
              page={installPag.page}
              pageSize={installPag.size}
              totalPages={installationsQuery.data?.totalPages ?? 0}
              totalElements={installationsQuery.data?.totalElements ?? 0}
              onPageChange={installPag.setPage}
              onPageSizeChange={installPag.setSize}
              itemLabel="installations"
            />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">My Hardware Return History</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <DataTable
            columns={returnCols}
            data={returnsQuery.data?.content ?? []}
            rowKey={(r) => String(r.id)}
            isLoading={returnsQuery.isLoading}
            emptyTitle="No return requests submitted"
            emptyDescription="Submitted asset return requests appear here until confirmed."
          />
          <Pagination
            page={returnPag.page}
            pageSize={returnPag.size}
            totalPages={returnsQuery.data?.totalPages ?? 0}
            totalElements={returnsQuery.data?.totalElements ?? 0}
            onPageChange={returnPag.setPage}
            onPageSizeChange={returnPag.setSize}
            itemLabel="returns"
          />
        </CardContent>
      </Card>
    </div>
  );
}

