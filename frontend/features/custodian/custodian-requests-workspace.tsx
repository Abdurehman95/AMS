"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeftRight, Eye, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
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
import { Textarea } from "@/components/ui/textarea";
import type {
  MaintenancePriority,
  MaintenanceRequest,
  MaintenanceStatus,
} from "@/entities/maintenance/model/maintenance.types";
import type { AssetTransfer } from "@/entities/transfer/model/transfer.types";
import { useAuth } from "@/features/authentication/hooks/use-auth";
import {
  formatQueryError,
  formatTimestamp,
  resolveErrorMessage,
} from "@/features/dashboards/shared/format-error";
import { assetServiceClient } from "@/services/asset-service";
import { maintenanceServiceClient } from "@/services/maintenance-service";
import {
  DataTable,
  type DataTableColumn,
} from "@/shared/components/data-display/data-table";
import { FeedbackBanner } from "@/shared/components/feedback/feedback-banner";
import { FormField } from "@/shared/components/forms/form-field";
import { SubjectIdInput } from "@/shared/components/forms/subject-id-input";
import {
  Pagination,
  paginateClientItems,
  usePagination,
} from "@/shared/components/pagination";
import { WorkflowStatusBadge } from "@/shared/components/workflow/status-helpers";
import {
  useAssetsQuery,
  useDepartmentsQuery,
  useMaintenanceRequestsQuery,
  useMyPendingAssignmentsQuery,
  useTransfersQuery,
} from "@/shared/hooks/use-dashboard-queries";
import { useToast } from "@/shared/providers/ToastProvider";

const PRIORITIES: readonly MaintenancePriority[] = [
  "LOW",
  "MEDIUM",
  "HIGH",
  "CRITICAL",
];

const MAINTENANCE_ELIGIBLE_STATUSES = new Set([
  "REGISTERED",
  "AVAILABLE",
  "ASSIGNED",
]);

function describeMaintenanceNextStep(req: MaintenanceRequest): string {
  const statusMap: Record<MaintenanceStatus, string> = {
    REQUESTED: "Awaiting Asset Officer to assign an internal workshop technician.",
    ASSIGNED:
      "Assigned to internal workshop technician; awaiting inspection & diagnosis.",
    INSPECTED: "Inspection complete; awaiting technical diagnosis.",
    DIAGNOSED: req.majorMaintenance
      ? "Diagnosis complete; awaiting submission to Authorized Manager."
      : "Diagnosis complete; ready for workshop repair work.",
    PENDING_APPROVAL: "Awaiting Authorized Manager decision for major maintenance.",
    APPROVED: "Manager approved; workshop technician may begin repair work.",
    APPROVAL_REJECTED:
      "Major maintenance approval rejected; awaiting Asset Officer review.",
    IN_PROGRESS: "Internal workshop repair is actively in progress.",
    COMPLETED: "Repair completed; asset returned to AVAILABLE status.",
    CANCELLED: "Maintenance request was cancelled.",
  };
  return statusMap[req.status];
}

export function CustodianRequestsWorkspace({
  initialAssetId,
  initialTab = "issue",
}: {
  initialAssetId?: string;
  initialTab?: string;
}) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { notify } = useToast();

  // Issue / maintenance request state
  const [selectedIssueAssetOverride, setSelectedIssueAssetOverride] = useState<
    string | null
  >(null);
  const [priority, setPriority] = useState<MaintenancePriority>("MEDIUM");
  const [majorMaintenance, setMajorMaintenance] = useState(false);
  const [problemDescription, setProblemDescription] = useState("");
  const [creatingIssue, setCreatingIssue] = useState(false);
  const [selectedRequestId, setSelectedRequestId] = useState<number | null>(
    null,
  );

  // Transfer request state
  const [transferAssetId, setTransferAssetId] = useState(initialAssetId ?? "");
  const [toDepartmentId, setToDepartmentId] = useState("");
  const [toCustodianSubjectId, setToCustodianSubjectId] = useState("");
  const [transferReason, setTransferReason] = useState("");
  const [submittingTransfer, setSubmittingTransfer] = useState(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const maintPagination = usePagination(10);
  const transferPagination = usePagination(10);

  const myAssetsQuery = useAssetsQuery(
    { custodianSubjectId: user?.id, page: 0, size: 60 },
    Boolean(user?.id),
  );
  const myPendingQuery = useMyPendingAssignmentsQuery();
  const departmentsQuery = useDepartmentsQuery({
    active: true,
    page: 0,
    size: 100,
  });
  const maintenanceQuery = useMaintenanceRequestsQuery({ page: 0, size: 50 });
  const transfersQuery = useTransfersQuery({
    page: transferPagination.page,
    size: transferPagination.size,
  });

  const myAssets = useMemo(
    () => myAssetsQuery.data?.content ?? [],
    [myAssetsQuery.data],
  );
  const eligibleIssueAssets = useMemo(
    () => myAssets.filter((a) => MAINTENANCE_ELIGIBLE_STATUSES.has(a.status)),
    [myAssets],
  );
  const ineligibleInitialAsset = useMemo(
    () =>
      initialAssetId
        ? myAssets.find(
            (a) =>
              String(a.id) === initialAssetId &&
              !MAINTENANCE_ELIGIBLE_STATUSES.has(a.status),
          )
        : undefined,
    [initialAssetId, myAssets],
  );

  const issueAssetId = useMemo(() => {
    if (selectedIssueAssetOverride !== null) {
      return selectedIssueAssetOverride;
    }
    if (
      initialAssetId &&
      eligibleIssueAssets.some((a) => String(a.id) === initialAssetId)
    ) {
      return initialAssetId;
    }
    return eligibleIssueAssets[0] ? String(eligibleIssueAssets[0].id) : "";
  }, [eligibleIssueAssets, initialAssetId, selectedIssueAssetOverride]);

  const activeDepartments = (departmentsQuery.data?.content ?? []).filter(
    (d) => d.active,
  );
  const myAssetIds = useMemo(
    () => new Set(myAssets.map((a) => a.id)),
    [myAssets],
  );
  const myMaintenance = useMemo(
    () =>
      (maintenanceQuery.data?.content ?? []).filter(
        (req) =>
          req.requestedBySubjectId === user?.id || myAssetIds.has(req.assetId),
      ),
    [maintenanceQuery.data, myAssetIds, user?.id],
  );
  const paginatedMaintenance = useMemo(
    () =>
      paginateClientItems(
        myMaintenance,
        maintPagination.page,
        maintPagination.size,
      ),
    [myMaintenance, maintPagination.page, maintPagination.size],
  );
  const selectedRequest = useMemo(
    () => myMaintenance.find((r) => r.id === selectedRequestId) ?? null,
    [myMaintenance, selectedRequestId],
  );

  const pendingAssignmentAssetIds = useMemo(
    () => new Set((myPendingQuery.data ?? []).map((a) => a.assetId)),
    [myPendingQuery.data],
  );
  const confirmedAssignedAssets = useMemo(
    () =>
      myAssets.filter(
        (a) =>
          a.status === "ASSIGNED" && !pendingAssignmentAssetIds.has(a.id),
      ),
    [myAssets, pendingAssignmentAssetIds],
  );
  const selectedTransferAsset = useMemo(
    () =>
      confirmedAssignedAssets.find((a) => String(a.id) === transferAssetId) ??
      null,
    [confirmedAssignedAssets, transferAssetId],
  );
  const pendingConfirmCount = myPendingQuery.data?.length ?? 0;

  const handleSubmitIssue = async (event: FormEvent) => {
    event.preventDefault();
    if (!issueAssetId || !problemDescription.trim()) {
      setErrorMsg("Select an eligible assigned asset and describe the issue.");
      return;
    }
    setErrorMsg(null);
    setCreatingIssue(true);
    try {
      const res = await maintenanceServiceClient.createRequest({
        assetId: Number(issueAssetId),
        problemDescription: problemDescription.trim(),
        priority,
        majorMaintenance,
      });
      setProblemDescription("");
      setSelectedRequestId(res.data.id);
      notify({
        tone: "success",
        title: `Maintenance request ${res.data.requestReference} submitted`,
        description: `Status: ${res.data.status}. Next step: Asset Officer assigns an internal workshop technician.`,
      });
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["dashboard", "maintenance", "requests"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["dashboard", "assets"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["dashboard", "asset"],
        }),
      ]);
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setErrorMsg(msg);
      notify({
        tone: "destructive",
        title: "Maintenance submission failed",
        description: msg,
      });
    } finally {
      setCreatingIssue(false);
    }
  };

  const handleSubmitTransfer = async (event: FormEvent) => {
    event.preventDefault();
    if (
      !transferAssetId ||
      !toDepartmentId ||
      !toCustodianSubjectId.trim() ||
      !transferReason.trim()
    ) {
      setErrorMsg("All transfer fields are required.");
      return;
    }
    setErrorMsg(null);
    setSubmittingTransfer(true);
    try {
      const res = await assetServiceClient.submitTransfer({
        assetId: Number(transferAssetId),
        toDepartmentId: Number(toDepartmentId),
        toCustodianSubjectId: toCustodianSubjectId.trim(),
        reason: transferReason.trim(),
      });
      setToCustodianSubjectId("");
      setTransferReason("");
      notify({
        tone: "success",
        title: `Transfer #${res.data.id} submitted`,
        description: `Sent to Authorized Manager for approval (${res.data.status}).`,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["dashboard", "transfers"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard", "assets"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard", "asset"] }),
      ]);
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setErrorMsg(msg);
      notify({
        tone: "destructive",
        title: "Transfer submission failed",
        description: msg,
      });
    } finally {
      setSubmittingTransfer(false);
    }
  };

  const issueColumns: readonly DataTableColumn<MaintenanceRequest>[] = [
    {
      key: "ref",
      header: "Reference",
      cell: (row) => (
        <div>
          <p className="font-mono text-xs font-semibold">
            {row.requestReference}
          </p>
          <p className="text-xs text-muted-foreground">{row.assetTagSnapshot}</p>
        </div>
      ),
    },
    {
      key: "desc",
      header: "Issue",
      cell: (row) => (
        <p className="max-w-sm truncate text-xs">{row.problemDescription}</p>
      ),
    },
    {
      key: "priority",
      header: "Priority",
      cell: (row) => <WorkflowStatusBadge status={row.priority} />,
    },
    {
      key: "status",
      header: "Workflow Status",
      cell: (row) => <WorkflowStatusBadge status={row.status} />,
    },
    {
      key: "action",
      header: "Progress",
      cell: (row) => (
        <Button
          type="button"
          size="xs"
          variant={selectedRequestId === row.id ? "default" : "outline"}
          onClick={() =>
            setSelectedRequestId(selectedRequestId === row.id ? null : row.id)
          }
        >
          <Eye className="size-3" aria-hidden="true" />
          <span>{selectedRequestId === row.id ? "Hide" : "Details"}</span>
        </Button>
      ),
    },
  ];

  const transferColumns: readonly DataTableColumn<AssetTransfer>[] = [
    {
      key: "asset",
      header: "Asset & Route",
      cell: (row) => (
        <div>
          <p className="font-mono text-xs font-semibold">
            #{row.id} · {row.assetTag}
          </p>
          <p className="text-xs text-muted-foreground">
            {row.fromDepartmentCode} → {row.toDepartmentCode}
          </p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status & Decision",
      cell: (row) => (
        <div className="space-y-1 text-xs">
          <WorkflowStatusBadge status={row.status} />
          {row.decisionNotes ? (
            <p className="text-muted-foreground">{row.decisionNotes}</p>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {errorMsg ? (
        <FeedbackBanner
          tone="destructive"
          title="Request error"
          description={errorMsg}
        />
      ) : null}

      {ineligibleInitialAsset ? (
        <FeedbackBanner
          tone="warning"
          title={`Asset ${ineligibleInitialAsset.assetTag} cannot open a new issue`}
          description={`Current asset status is ${ineligibleInitialAsset.status}. Only REGISTERED, AVAILABLE, or ASSIGNED custody assets are eligible for new maintenance requests.`}
        />
      ) : null}

      {eligibleIssueAssets.length === 0 && !myAssetsQuery.isLoading ? (
        <div className="space-y-2">
          <FeedbackBanner
            tone="warning"
            title="No maintenance-eligible assets currently in your custody"
            description={
              pendingConfirmCount > 0
                ? `You have ${pendingConfirmCount} pending assignment(s) waiting confirmation. Confirm receipt in Confirm Receipts before opening a maintenance request.`
                : myAssets.length > 0
                  ? "All assets currently in your custody are either under active maintenance or pending disposal."
                  : "No fixed assets are currently assigned to your account. Ask an Asset Officer to assign a registered asset to your custody."
            }
          />
          {pendingConfirmCount > 0 ? (
            <div>
              <Link
                href="/custodian/receipts"
                className="inline-flex items-center rounded-md border bg-background px-3 py-1.5 text-xs font-medium hover:bg-accent"
              >
                Go to Confirm Receipts
              </Link>
            </div>
          ) : null}
        </div>
      ) : null}

      <Tabs
        defaultValue={initialTab === "transfer" ? "transfer" : "issue"}
        className="space-y-4"
      >
        <TabsList>
          <TabsTrigger value="issue" className="gap-1.5">
            <Wrench className="size-4" aria-hidden="true" />
            <span>Report Maintenance Issue</span>
          </TabsTrigger>
          <TabsTrigger value="transfer" className="gap-1.5">
            <ArrowLeftRight className="size-4" aria-hidden="true" />
            <span>Request Transfer / Handover</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="issue" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Report Asset Issue to Internal Workshop
              </CardTitle>
              <CardDescription>
                `POST /api/v1/maintenance/requests` — submit defects on your assigned assets (`REGISTERED`, `AVAILABLE`, or `ASSIGNED`).
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={handleSubmitIssue}
                className="grid gap-4 md:grid-cols-2"
              >
                <FormField htmlFor="issue-asset" label="My Eligible Assigned Asset" required>
                  <Select
                    value={issueAssetId}
                    onValueChange={(v) =>
                      v && setSelectedIssueAssetOverride(v)
                    }
                    disabled={eligibleIssueAssets.length === 0}
                  >
                    <SelectTrigger id="issue-asset">
                      <SelectValue placeholder="Select assigned asset" />
                    </SelectTrigger>
                    <SelectContent>
                      {eligibleIssueAssets.map((a) => (
                        <SelectItem key={a.id} value={String(a.id)}>
                          {a.assetTag} — {a.name} ({a.status})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>

                <FormField htmlFor="issue-priority" label="Priority">
                  <Select
                    value={priority}
                    onValueChange={(v) => setPriority(v as MaintenancePriority)}
                  >
                    <SelectTrigger id="issue-priority">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PRIORITIES.map((p) => (
                        <SelectItem key={p} value={p}>
                          {p}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>

                <FormField
                  htmlFor="issue-desc"
                  label="Problem Description"
                  required
                  className="md:col-span-2"
                >
                  <Textarea
                    id="issue-desc"
                    value={problemDescription}
                    onChange={(e) => setProblemDescription(e.target.value)}
                    rows={3}
                    placeholder="Describe observed hardware fault, symptoms, and impact..."
                    required
                  />
                </FormField>

                <label className="flex items-center gap-2 text-xs font-medium md:col-span-2">
                  <input
                    type="checkbox"
                    checked={majorMaintenance}
                    onChange={(e) => setMajorMaintenance(e.target.checked)}
                  />
                  <span>
                    Major maintenance suspected (requires Authorized Manager approval before repair execution)
                  </span>
                </label>

                <div>
                  <Button
                    type="submit"
                    disabled={
                      creatingIssue ||
                      eligibleIssueAssets.length === 0 ||
                      !issueAssetId
                    }
                  >
                    {creatingIssue ? "Submitting..." : "Submit Maintenance Request"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                My Reported &amp; Asset-Linked Maintenance Requests ({myMaintenance.length})
              </CardTitle>
              <CardDescription>
                Select any request to inspect current workshop status and next workflow step.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <DataTable
                columns={issueColumns}
                data={paginatedMaintenance.items}
                rowKey={(row) => String(row.id)}
                isLoading={maintenanceQuery.isLoading}
                errorMessage={
                  maintenanceQuery.isError
                    ? formatQueryError(maintenanceQuery.error)
                    : null
                }
                onRetry={() => void maintenanceQuery.refetch()}
                emptyTitle="No maintenance requests yet"
                emptyDescription="Submitted maintenance requests for your custody assets appear here."
              />
              <Pagination
                page={paginatedMaintenance.page}
                pageSize={paginatedMaintenance.size}
                totalPages={paginatedMaintenance.totalPages}
                totalElements={paginatedMaintenance.totalElements}
                onPageChange={maintPagination.setPage}
                onPageSizeChange={maintPagination.setSize}
                itemLabel="maintenance requests"
                isLoading={maintenanceQuery.isFetching}
              />
            </CardContent>
          </Card>

          {selectedRequest ? (
            <Card className="border-primary/40">
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="font-mono text-base">
                    {selectedRequest.requestReference} · {selectedRequest.assetTagSnapshot}
                  </CardTitle>
                  <div className="flex gap-1.5">
                    <WorkflowStatusBadge status={selectedRequest.priority} />
                    <WorkflowStatusBadge status={selectedRequest.status} />
                  </div>
                </div>
                <CardDescription>
                  Next step: {describeMaintenanceNextStep(selectedRequest)}
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-3 text-xs sm:grid-cols-3">
                <div className="rounded-lg border p-3 sm:col-span-2">
                  <p className="text-muted-foreground">Reported Issue</p>
                  <p className="mt-1 whitespace-pre-wrap text-foreground">
                    {selectedRequest.problemDescription}
                  </p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-muted-foreground">Workshop Details</p>
                  <p className="mt-1">
                    Technician:{" "}
                    <span className="font-mono">
                      {selectedRequest.assignedTechnicianSubjectId ?? "Pending assignment"}
                    </span>
                  </p>
                  <p className="mt-1 text-muted-foreground">
                    Major Repair:{" "}
                    {selectedRequest.majorMaintenance ? "Yes (Approval Required)" : "No"}
                  </p>
                  <p className="mt-1 text-muted-foreground">
                    Reported: {formatTimestamp(selectedRequest.requestDate)}
                  </p>
                </div>
              </CardContent>
            </Card>
          ) : null}
        </TabsContent>

        <TabsContent value="transfer" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Submit Department Transfer Request
              </CardTitle>
              <CardDescription>
                `POST /api/v1/transfers` — asset must have an ACTIVE confirmed assignment and move to another active department.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {confirmedAssignedAssets.length === 0 && !myAssetsQuery.isLoading ? (
                <div className="space-y-2">
                  <FeedbackBanner
                    tone="warning"
                    title="No confirmed assigned assets ready for transfer"
                    description={
                      pendingConfirmCount > 0
                        ? `You have ${pendingConfirmCount} assignment(s) in PENDING_CONFIRMATION. Confirm custody receipt first before requesting a departmental transfer.`
                        : "A fixed asset must have an ACTIVE confirmed assignment under your custody before a transfer request can be submitted."
                    }
                  />
                  {pendingConfirmCount > 0 ? (
                    <div>
                      <Link
                        href="/custodian/receipts"
                        className="inline-flex items-center rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                      >
                        Go to Confirm Receipts
                      </Link>
                    </div>
                  ) : null}
                </div>
              ) : null}
              <form
                onSubmit={handleSubmitTransfer}
                className="grid gap-4 md:grid-cols-2"
              >
                <FormField htmlFor="cust-tr-asset" label="My Assigned Asset" required>
                  <Select
                    value={transferAssetId}
                    onValueChange={(v) => v && setTransferAssetId(v)}
                    disabled={confirmedAssignedAssets.length === 0}
                  >
                    <SelectTrigger id="cust-tr-asset">
                      <SelectValue
                        placeholder={
                          confirmedAssignedAssets.length === 0
                            ? "No confirmed assigned assets available"
                            : "Select assigned asset"
                        }
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {confirmedAssignedAssets.length === 0 ? (
                        <SelectItem value="__none__" disabled>
                          No ACTIVE assigned assets available
                        </SelectItem>
                      ) : (
                        confirmedAssignedAssets.map((a) => (
                          <SelectItem key={a.id} value={String(a.id)}>
                            {a.assetTag} — {a.name} ({a.currentDepartmentCode ?? "Assigned"})
                          </SelectItem>
                        ))
                      )}
                    </SelectContent>
                  </Select>
                </FormField>

                <FormField htmlFor="cust-tr-dept" label="Destination Department" required>
                  <Select value={toDepartmentId} onValueChange={(v) => v && setToDepartmentId(v)}>
                    <SelectTrigger id="cust-tr-dept">
                      <SelectValue placeholder="Select target department" />
                    </SelectTrigger>
                    <SelectContent>
                      {activeDepartments
                        .filter(
                          (d) =>
                            !selectedTransferAsset?.currentDepartmentId ||
                            d.id !== selectedTransferAsset.currentDepartmentId,
                        )
                        .map((d) => (
                          <SelectItem key={d.id} value={String(d.id)}>
                            {d.code} — {d.name}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </FormField>

                <div className="md:col-span-2">
                  <SubjectIdInput
                    id="cust-tr-sub"
                    label="Destination Custodian"
                    value={toCustodianSubjectId}
                    onChange={setToCustodianSubjectId}
                  />
                </div>

                <FormField
                  htmlFor="cust-tr-reason"
                  label="Transfer Reason"
                  required
                  className="md:col-span-2"
                >
                  <Textarea
                    id="cust-tr-reason"
                    value={transferReason}
                    onChange={(e) => setTransferReason(e.target.value)}
                    rows={2}
                    required
                  />
                </FormField>

                <div>
                  <Button
                    type="submit"
                    disabled={
                      submittingTransfer ||
                      confirmedAssignedAssets.length === 0 ||
                      !transferAssetId
                    }
                  >
                    {submittingTransfer ? "Submitting..." : "Submit Transfer Request"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">My Submitted Transfers</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <DataTable
                columns={transferColumns}
                data={transfersQuery.data?.content ?? []}
                rowKey={(row) => String(row.id)}
                isLoading={transfersQuery.isLoading}
                errorMessage={
                  transfersQuery.isError
                    ? formatQueryError(transfersQuery.error)
                    : null
                }
                onRetry={() => void transfersQuery.refetch()}
                emptyTitle="No submitted transfers"
                emptyDescription="Transfer requests submitted from your custodian account appear here."
              />
              <Pagination
                page={transferPagination.page}
                pageSize={transferPagination.size}
                totalPages={transfersQuery.data?.totalPages ?? 0}
                totalElements={transfersQuery.data?.totalElements ?? 0}
                onPageChange={transferPagination.setPage}
                onPageSizeChange={transferPagination.setSize}
                itemLabel="transfers"
                isLoading={transfersQuery.isFetching}
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
