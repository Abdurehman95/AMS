"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeftRight, CheckCircle2, Eye, MapPin, RotateCcw, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import {
  Pagination,
  paginateClientItems,
  usePagination,
} from "@/shared/components/pagination";
import { ConfirmationDialog } from "@/shared/components/overlays/confirmation-dialog";
import { WorkflowStatusBadge } from "@/shared/components/workflow/status-helpers";
import {
  useAssetsQuery,
  useDepartmentCustodiansQuery,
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
    REQUESTED:
      "Awaiting System Administrator to assign an available Workshop Technician.",
    ASSIGNED:
      "Assigned to workshop technician; awaiting inspection & diagnosis.",
    INSPECTED: "Inspection complete; awaiting technical diagnosis.",
    DIAGNOSED: req.majorMaintenance
      ? "Diagnosis complete; awaiting submission to Authorized Manager."
      : "Diagnosis complete; ready for workshop repair work.",
    PENDING_APPROVAL: "Awaiting Authorized Manager decision for major maintenance.",
    APPROVED: "Manager approved; workshop technician may begin repair work.",
    APPROVAL_REJECTED:
      "Major maintenance approval rejected; awaiting review.",
    IN_PROGRESS: "Internal workshop repair is actively in progress.",
    READY_FOR_COLLECTION:
      "Repair complete! Open 'Ready for Collection' to confirm physical receipt and close this request.",
    CLOSED:
      "Receipt confirmed and request closed. Use 'Report Still Faulty' if the issue persists.",
    COMPLETED: "Repair completed; asset returned to service.",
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
  const [problemDescription, setProblemDescription] = useState("");
  const [creatingIssue, setCreatingIssue] = useState(false);
  const [selectedRequestId, setSelectedRequestId] = useState<number | null>(
    null,
  );
  const [confirmingReceiptId, setConfirmingReceiptId] = useState<number | null>(
    null,
  );
  const [reopenTarget, setReopenTarget] = useState<MaintenanceRequest | null>(
    null,
  );
  const [reopenReason, setReopenReason] = useState("");
  const [reopenPriority, setReopenPriority] =
    useState<MaintenancePriority>("HIGH");
  const [reopening, setReopening] = useState(false);

  // Transfer request state
  const [transferAssetId, setTransferAssetId] = useState(initialAssetId ?? "");
  const [toDepartmentId, setToDepartmentId] = useState("");
  const [toCustodianSubjectId, setToCustodianSubjectId] = useState("");
  const [transferReason, setTransferReason] = useState("");
  const [submittingTransfer, setSubmittingTransfer] = useState(false);

  const [activeTab, setActiveTab] = useState(
    initialTab === "transfer" ? "transfer" : "issue",
  );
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
  const toDeptCustodiansQuery = useDepartmentCustodiansQuery(
    toDepartmentId ? Number(toDepartmentId) : null,
    true,
    Boolean(toDepartmentId),
  );
  const toDeptCustodians = useMemo(
    () =>
      (toDeptCustodiansQuery.data ?? []).filter(
        (c) => c.active && c.keycloakUserId !== user?.id,
      ),
    [toDeptCustodiansQuery.data, user?.id],
  );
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
  const readyForCollection = useMemo(
    () => myMaintenance.filter((req) => req.status === "READY_FOR_COLLECTION"),
    [myMaintenance],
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
        majorMaintenance: false,
      });
      setProblemDescription("");
      setSelectedRequestId(res.data.id);
      notify({
        tone: "success",
        title: `Maintenance request ${res.data.requestReference} submitted`,
        description: `Status: ${res.data.status}. Next step: System Administrator assigns an available Workshop Technician.`,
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

  const handleConfirmReceipt = async (req: MaintenanceRequest) => {
    setErrorMsg(null);
    setConfirmingReceiptId(req.id);
    try {
      await maintenanceServiceClient.confirmReceipt(req.id, {
        remarks: "Repaired equipment received by custodian",
      });
      notify({
        tone: "success",
        title: `Receipt confirmed — ${req.requestReference}`,
        description: `${req.assetTagSnapshot} handover confirmed and request CLOSED.`,
      });
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["dashboard", "maintenance", "requests"],
        }),
        queryClient.invalidateQueries({ queryKey: ["dashboard", "assets"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard", "asset"] }),
      ]);
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setErrorMsg(msg);
      notify({
        tone: "destructive",
        title: "Receipt confirmation failed",
        description: msg,
      });
    } finally {
      setConfirmingReceiptId(null);
    }
  };

  const handleReopenSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!reopenTarget || !reopenReason.trim()) {
      setErrorMsg("Provide an explanation describing why the equipment is still faulty.");
      return;
    }
    setErrorMsg(null);
    setReopening(true);
    try {
      const res = await maintenanceServiceClient.reopenRequest(reopenTarget.id, {
        reason: reopenReason.trim(),
        priority: reopenPriority,
        majorMaintenance: false,
      });
      notify({
        tone: "success",
        title: `Follow-up request ${res.data.requestReference} created`,
        description: `Linked to previous repair ${reopenTarget.requestReference}. Previous history preserved.`,
      });
      setReopenTarget(null);
      setReopenReason("");
      await queryClient.invalidateQueries({
        queryKey: ["dashboard", "maintenance", "requests"],
      });
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setErrorMsg(msg);
      notify({
        tone: "destructive",
        title: "Unable to reopen issue",
        description: msg,
      });
    } finally {
      setReopening(false);
    }
  };

  const issueColumns: readonly DataTableColumn<MaintenanceRequest>[] = [
    {
      key: "ref",
      header: "Reference",
      cell: (row) => (
        <div>
          <p className="text-xs font-medium tabular-nums">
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
        <div className="flex flex-wrap gap-1.5">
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
          {row.status === "CLOSED" || row.status === "COMPLETED" ? (
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={() => {
                setReopenTarget(row);
                setReopenReason("");
                setReopenPriority("HIGH");
              }}
            >
              <RotateCcw className="size-3" aria-hidden="true" />
              <span>Still Faulty</span>
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  const transferColumns: readonly DataTableColumn<AssetTransfer>[] = [
    {
      key: "asset",
      header: "Asset & Route",
      cell: (row) => (
        <div>
          <p className="text-xs font-medium tabular-nums">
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

      {readyForCollection.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#F58220]/40 bg-[#F58220]/10 p-4 text-xs">
          <div className="space-y-1">
            <p className="flex items-center gap-1.5 text-sm font-semibold text-[#252B35]">
              <MapPin className="size-4 text-[#F58220]" aria-hidden="true" />
              <span>
                {readyForCollection.length} repaired item
                {readyForCollection.length === 1 ? " is" : "s are"} ready for collection
              </span>
            </p>
            <p className="text-muted-foreground">
              {readyForCollection
                .map((r) =>
                  `${r.assetTagSnapshot} (${r.requestReference})${
                    r.collectionLocationName
                      ? ` at ${r.collectionLocationName}${
                          r.collectionLocationCode ? ` (${r.collectionLocationCode})` : ""
                        }`
                      : ""
                  }`,
                )
                .join(" · ")}
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            onClick={() => setActiveTab("collection")}
          >
            <CheckCircle2 className="size-3.5" aria-hidden="true" />
            <span>View Details</span>
          </Button>
        </div>
      ) : null}

      <Tabs
        value={activeTab}
        onValueChange={setActiveTab}
        className="space-y-4"
      >
        <TabsList>
          <TabsTrigger value="issue" className="gap-1.5">
            <Wrench className="size-4" aria-hidden="true" />
            <span>Report Maintenance Issue</span>
          </TabsTrigger>
          <TabsTrigger value="collection" className="gap-1.5">
            <CheckCircle2 className="size-4" aria-hidden="true" />
            <span>
              Ready for Collection
              {readyForCollection.length > 0
                ? ` (${readyForCollection.length})`
                : ""}
            </span>
          </TabsTrigger>
          <TabsTrigger value="transfer" className="gap-1.5">
            <ArrowLeftRight className="size-4" aria-hidden="true" />
            <span>Request Transfer / Handover</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="collection" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <CheckCircle2 className="size-4 text-[#04264A]" aria-hidden="true" />
                <span>Repaired Equipment Ready for Collection</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {readyForCollection.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  No repaired equipment is currently awaiting collection.
                </p>
              ) : (
                readyForCollection.map((req) => (
                  <div
                    key={req.id}
                    className="space-y-3 rounded-xl border border-[#F58220]/40 bg-[#F58220]/5 p-4 text-xs"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-medium text-[#04264A] tabular-nums">
                          {req.requestReference} · {req.assetTagSnapshot}
                        </p>
                        <p className="text-muted-foreground">
                          Completed:{" "}
                          {req.completedAt
                            ? formatTimestamp(req.completedAt)
                            : "—"}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <WorkflowStatusBadge status={req.status} />
                        {req.resultingAssetCondition ? (
                          <WorkflowStatusBadge
                            status={req.resultingAssetCondition}
                          />
                        ) : null}
                      </div>
                    </div>
                    <div className="rounded-lg border border-[#04264A]/30 bg-white p-3">
                      <p className="flex items-center gap-1.5 font-semibold text-[#04264A]">
                        <MapPin className="size-3.5" aria-hidden="true" />
                        <span>Collection Location</span>
                      </p>
                      <p className="mt-1 font-medium text-[#252B35]">
                        {req.collectionLocationName
                          ? `${req.collectionLocationName}${
                              req.collectionLocationCode
                                ? ` (${req.collectionLocationCode})`
                                : ""
                            }`
                          : "IT Support Desk"}
                      </p>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <p className="font-semibold text-foreground">
                          Reported Problem
                        </p>
                        <p className="mt-0.5 text-muted-foreground">
                          {req.problemDescription}
                        </p>
                      </div>
                      <div>
                        <p className="font-semibold text-foreground">
                          Repair Summary &amp; Notes
                        </p>
                        <p className="mt-0.5 text-muted-foreground">
                          {req.repairSummary
                            ? `${req.repairSummary} — `
                            : ""}
                          {req.completionNotes ?? "Completed in workshop."}
                        </p>
                      </div>
                    </div>
                    <ConfirmationDialog
                      title={`Confirm receipt of ${req.assetTagSnapshot}?`}
                      description={`Confirming closes maintenance request ${req.requestReference} and restores ${req.assetTagSnapshot} to ASSIGNED status under your custody.`}
                      confirmLabel="Confirm Receipt"
                      onConfirm={() => void handleConfirmReceipt(req)}
                      trigger={
                        <Button
                          type="button"
                          size="sm"
                          disabled={confirmingReceiptId === req.id}
                        >
                          <CheckCircle2 className="size-3.5" aria-hidden="true" />
                          <span>
                            {confirmingReceiptId === req.id
                              ? "Confirming..."
                              : "Confirm Receipt"}
                          </span>
                        </Button>
                      }
                    />
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="issue" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Report Asset Issue to Internal Workshop
              </CardTitle>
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
                      <SelectValue placeholder="Select assigned asset">
                        {(val: string | null) => {
                          const match = eligibleIssueAssets.find(
                            (a) => String(a.id) === val,
                          );
                          return match
                            ? `${match.assetTag} — ${match.name} (${match.status})`
                            : "Select assigned asset";
                        }}
                      </SelectValue>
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

                <div>
                  <Button
                    type="submit"
                    disabled={
                      creatingIssue ||
                      eligibleIssueAssets.length === 0 ||
                      !issueAssetId
                    }
                  >
                    {creatingIssue ? "Submitting..." : "Submit Request"}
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
                  {selectedRequest.collectionLocationName ? (
                    <p className="mt-1 font-medium text-[#04264A]">
                      Collection Location: {selectedRequest.collectionLocationName}
                      {selectedRequest.collectionLocationCode
                        ? ` (${selectedRequest.collectionLocationCode})`
                        : ""}
                    </p>
                  ) : null}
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
                      >
                        {(val: string | null) => {
                          const match = confirmedAssignedAssets.find(
                            (a) => String(a.id) === val,
                          );
                          if (match) {
                            return `${match.assetTag} — ${match.name} (${match.currentDepartmentCode ?? "Assigned"})`;
                          }
                          return confirmedAssignedAssets.length === 0
                            ? "No confirmed assigned assets available"
                            : "Select assigned asset";
                        }}
                      </SelectValue>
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
                  <Select
                    value={toDepartmentId}
                    onValueChange={(v) => {
                      if (v) {
                        setToDepartmentId(v);
                        setToCustodianSubjectId("");
                      }
                    }}
                  >
                    <SelectTrigger id="cust-tr-dept">
                      <SelectValue placeholder="Select target department">
                        {(val: string | null) => {
                          const match = activeDepartments.find(
                            (d) => String(d.id) === val,
                          );
                          return match
                            ? `${match.code} — ${match.name}`
                            : "Select target department";
                        }}
                      </SelectValue>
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
                  <FormField
                    htmlFor="cust-tr-custodian"
                    label="Destination Custodian"
                    required
                    helperText={
                      toDepartmentId
                        ? "Showing active custodians in the selected destination department."
                        : "Select a destination department first to load its eligible custodians."
                    }
                  >
                    <Select
                      value={toCustodianSubjectId}
                      onValueChange={(v) => v && setToCustodianSubjectId(v)}
                      disabled={
                        !toDepartmentId || toDeptCustodiansQuery.isLoading
                      }
                    >
                      <SelectTrigger id="cust-tr-custodian">
                        <SelectValue
                          placeholder={
                            !toDepartmentId
                              ? "Select destination department first..."
                              : toDeptCustodiansQuery.isLoading
                                ? "Loading custodians..."
                                : toDeptCustodians.length === 0
                                  ? "No active custodians in destination department"
                                  : "Select destination custodian"
                          }
                        >
                          {(val: string | null) => {
                            const match = toDeptCustodians.find(
                              (c) => c.keycloakUserId === val,
                            );
                            if (match) {
                              return `${match.fullName} (${match.employeeCode}) — ${match.activeAssignedAssetCount} active asset(s)`;
                            }
                            if (!toDepartmentId) {
                              return "Select destination department first...";
                            }
                            if (toDeptCustodiansQuery.isLoading) {
                              return "Loading custodians...";
                            }
                            return toDeptCustodians.length === 0
                              ? "No active custodians in destination department"
                              : "Select destination custodian";
                          }}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {toDeptCustodians.length === 0 ? (
                          <SelectItem value="__none__" disabled>
                            No active custodians associated with this department
                          </SelectItem>
                        ) : (
                          toDeptCustodians.map((c) => (
                            <SelectItem
                              key={c.keycloakUserId}
                              value={c.keycloakUserId}
                            >
                              {c.fullName} ({c.employeeCode}) —{" "}
                              {c.activeAssignedAssetCount} active asset(s)
                            </SelectItem>
                          ))
                        )}
                      </SelectContent>
                    </Select>
                  </FormField>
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
                    {submittingTransfer ? "Submitting..." : "Submit"}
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

      <Dialog
        open={Boolean(reopenTarget)}
        onOpenChange={(open) => {
          if (!open) setReopenTarget(null);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              Report Equipment Still Faulty — {reopenTarget?.assetTagSnapshot}
            </DialogTitle>
            <DialogDescription>
              Creates a new maintenance request linked to{" "}
              {reopenTarget?.requestReference} while preserving the completed
              repair and handover history.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleReopenSubmit} className="space-y-4">
            <FormField htmlFor="reopen-priority" label="Priority">
              <Select
                value={reopenPriority}
                onValueChange={(v) => setReopenPriority(v as MaintenancePriority)}
              >
                <SelectTrigger id="reopen-priority">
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
              htmlFor="reopen-reason"
              label="Why is the equipment still faulty?"
              required
            >
              <Textarea
                id="reopen-reason"
                value={reopenReason}
                onChange={(e) => setReopenReason(e.target.value)}
                rows={3}
                placeholder="Describe the recurring or unresolved defect..."
                required
              />
            </FormField>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setReopenTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={reopening || !reopenReason.trim()}>
                {reopening ? "Submitting..." : "Submit"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
