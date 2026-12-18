"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { AlertOctagon, CheckCheck, Send } from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import type {
  DisposalRequest,
  DisposalRequestStatus,
} from "@/entities/disposal/model/disposal.types";
import { useAuth } from "@/features/authentication/hooks/use-auth";
import { hasUserPermission } from "@/features/authentication/utils/roles";
import { resolveErrorMessage as formatQueryError } from "@/features/dashboards/shared/format-error";
import { assetServiceClient } from "@/services/asset-service";
import {
  DataTable,
  type DataTableColumn,
} from "@/shared/components/data-display/data-table";
import { FeedbackBanner } from "@/shared/components/feedback/feedback-banner";
import { FormField } from "@/shared/components/forms/form-field";
import { ConfirmationDialog } from "@/shared/components/overlays/confirmation-dialog";
import {
  Pagination,
  usePagination,
} from "@/shared/components/pagination";
import { WorkflowStatusBadge } from "@/shared/components/workflow/status-helpers";
import { WorkflowStepper } from "@/shared/components/workflow/workflow-stepper";
import {
  useAssetsQuery,
  useDisposalRequestsQuery,
  useReceivedItemsQuery,
} from "@/shared/hooks/use-dashboard-queries";
import { useToast } from "@/shared/providers/ToastProvider";

export function DisposalsWorkspace() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { notify } = useToast();
  const canManage = hasUserPermission(user, "DISPOSAL_MANAGE");

  const [statusFilter, setStatusFilter] = useState<
    "ALL" | DisposalRequestStatus
  >("ALL");
  const { page, size: pageSize, setPage, setSize: setPageSize } = usePagination(10);
  const [selectedAssetId, setSelectedAssetId] = useState("");
  const [reason, setReason] = useState("");
  const [requestedDate, setRequestedDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [submitNow, setSubmitNow] = useState(true);
  const [creating, setCreating] = useState(false);

  // Completion form for APPROVED requests
  const [completingRequest, setCompletingRequest] =
    useState<DisposalRequest | null>(null);
  const [disposalMethod, setDisposalMethod] = useState("AUCTION");
  const [disposalDate, setDisposalDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [disposalValue, setDisposalValue] = useState("");
  const [remarks, setRemarks] = useState("");
  const [completing, setCompleting] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [inspected, setInspected] = useState<DisposalRequest | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const disposalsQuery = useDisposalRequestsQuery({
    status: statusFilter === "ALL" ? undefined : statusFilter,
    page,
    size: pageSize,
  });
  const assetsQuery = useAssetsQuery({ page: 0, size: 100 });
  const openDisposalsQuery = useDisposalRequestsQuery({ page: 0, size: 100 });
  const qualifiedFixedQuery = useReceivedItemsQuery({
    verificationStatus: "VERIFIED",
    qualificationStatus: "FIXED_ASSET",
    page: 0,
    size: 100,
  });

  const openDisposalAssetIds = useMemo(
    () =>
      new Set(
        (openDisposalsQuery.data?.content ?? [])
          .filter(
            (d) =>
              d.status === "DRAFT" ||
              d.status === "PENDING_APPROVAL" ||
              d.status === "APPROVED",
          )
          .map((d) => d.assetId),
      ),
    [openDisposalsQuery.data],
  );
  const eligibleAssets = useMemo(
    () =>
      (assetsQuery.data?.content ?? []).filter(
        (a) =>
          a.status !== "DISPOSED" &&
          a.status !== "PENDING_DISPOSAL" &&
          a.status !== "UNDER_MAINTENANCE" &&
          !openDisposalAssetIds.has(a.id),
      ),
    [assetsQuery.data, openDisposalAssetIds],
  );
  const unregisteredFixedCount = useMemo(
    () =>
      (qualifiedFixedQuery.data?.content ?? []).filter(
        (item) => item.qualifiedAssetId === null,
      ).length,
    [qualifiedFixedQuery.data],
  );

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedAssetId || !reason.trim()) {
      setErrorMsg("Select an asset and provide a disposal reason.");
      return;
    }
    setErrorMsg(null);
    setCreating(true);
    try {
      const res = await assetServiceClient.createDisposalRequest({
        assetId: Number(selectedAssetId),
        reason: reason.trim(),
        requestedDate: requestedDate || undefined,
        submitForApproval: submitNow,
      });
      setInspected(res.data);
      setSelectedAssetId("");
      setReason("");
      notify({
        tone: "success",
        title: submitNow
          ? "Disposal submitted for manager approval"
          : "Disposal draft created",
        description: `${res.data.assetTag} disposal request #${res.data.id} (${res.data.status}).`,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["dashboard", "disposals"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard", "assets"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard", "asset"] }),
      ]);
    } catch (err) {
      const msg = formatQueryError(err);
      setErrorMsg(msg);
      notify({
        tone: "destructive",
        title: "Failed to create disposal request",
        description: msg,
      });
    } finally {
      setCreating(false);
    }
  };

  const handleSubmitDraft = async (req: DisposalRequest) => {
    setErrorMsg(null);
    setBusyId(req.id);
    try {
      const res = await assetServiceClient.submitDisposalRequest(req.id);
      setInspected(res.data);
      notify({
        tone: "success",
        title: "Disposal request submitted",
        description: `Request #${res.data.id} moved to PENDING_APPROVAL.`,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["dashboard", "disposals"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard", "assets"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard", "asset"] }),
      ]);
    } catch (err) {
      const msg = formatQueryError(err);
      setErrorMsg(msg);
      notify({ tone: "destructive", title: "Submit failed", description: msg });
    } finally {
      setBusyId(null);
    }
  };

  const handleComplete = async () => {
    if (!completingRequest || !disposalMethod.trim()) {
      setErrorMsg("Disposal method is required to finalize disposal.");
      return;
    }
    setErrorMsg(null);
    setCompleting(true);
    try {
      const rec = await assetServiceClient.completeDisposal(completingRequest.id, {
        disposalMethod: disposalMethod.trim(),
        disposalDate: disposalDate || undefined,
        disposalValue:
          disposalValue.trim() !== ""
            ? Number.parseFloat(disposalValue)
            : undefined,
        remarks: remarks.trim() || undefined,
      });
      setCompletingRequest(null);
      setRemarks("");
      setDisposalValue("");
      notify({
        tone: "success",
        title: "Disposal completed",
        description: `${rec.data.assetTag} is now permanently DISPOSED (${rec.data.disposalMethod}).`,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["dashboard", "disposals"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard", "assets"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard", "asset"] }),
      ]);
    } catch (err) {
      const msg = formatQueryError(err);
      setErrorMsg(msg);
      notify({
        tone: "destructive",
        title: "Disposal completion failed",
        description: msg,
      });
    } finally {
      setCompleting(false);
    }
  };

  const columns: readonly DataTableColumn<DisposalRequest>[] = [
    {
      key: "asset",
      header: "Asset & Request",
      cell: (row) => (
        <div>
          <p className="font-mono text-xs font-semibold">
            #{row.id} · {row.assetTag}
          </p>
          <p className="text-xs text-muted-foreground">{row.assetName}</p>
        </div>
      ),
    },
    {
      key: "reason",
      header: "Reason",
      cell: (row) => <p className="text-xs max-w-xs truncate">{row.reason}</p>,
    },
    {
      key: "status",
      header: "Status & Next Step",
      cell: (row) => (
        <div className="space-y-1 text-xs">
          <WorkflowStatusBadge status={row.status} />
          <p className="text-muted-foreground">
            {row.status === "DRAFT"
              ? "Submit draft to Authorized Manager"
              : row.status === "PENDING_APPROVAL"
                ? "Awaiting Authorized Manager decision"
                : row.status === "APPROVED"
                  ? "Ready for Asset Officer finalization"
                  : row.decisionNotes ?? "Finalized"}
          </p>
        </div>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      cell: (row) => (
        <div className="flex flex-wrap gap-1.5">
          {canManage && row.status === "DRAFT" ? (
            <Button
              type="button"
              size="xs"
              disabled={busyId === row.id}
              onClick={() => void handleSubmitDraft(row)}
            >
              <Send className="size-3.5" aria-hidden="true" />
              <span>{busyId === row.id ? "Submitting..." : "Submit"}</span>
            </Button>
          ) : null}
          {canManage && row.status === "APPROVED" ? (
            <Button
              type="button"
              size="xs"
              onClick={() => setCompletingRequest(row)}
            >
              <CheckCheck className="size-3.5" aria-hidden="true" />
              <span>Complete Disposal</span>
            </Button>
          ) : null}
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={() => setInspected(row)}
          >
            Timeline
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {errorMsg ? (
        <FeedbackBanner
          tone="destructive"
          title="Disposal workflow error"
          description={errorMsg}
        />
      ) : null}

      {inspected ? (
        <WorkflowStepper
          title={`Disposal Request #${inspected.id} · ${inspected.assetTag}`}
          reference={inspected.assetName}
          currentStatusLabel={inspected.status}
          nextStepSummary={
            inspected.status === "DRAFT"
              ? "Asset Officer must submit the draft to lock asset status as PENDING_DISPOSAL."
              : inspected.status === "PENDING_APPROVAL"
                ? "Authorized Manager decides approval or rejection in Manager Approvals."
                : inspected.status === "APPROVED"
                  ? "Asset Officer records final disposal method and date to mark asset DISPOSED."
                  : inspected.status === "REJECTED"
                    ? `Rejected: ${inspected.decisionNotes ?? "Returned to pool"}`
                    : "Asset disposed and open assignments ended."
          }
          steps={[
            {
              key: "draft",
              label: "Request Created",
              actor: "ASSET_OFFICER",
              state: "completed",
              timestamp: inspected.createdAt,
            },
            {
              key: "approval",
              label: "Manager Approval",
              actor: "AUTHORIZED_MANAGER",
              state:
                inspected.status === "PENDING_APPROVAL"
                  ? "current"
                  : inspected.status === "REJECTED"
                    ? "rejected"
                    : inspected.status === "DRAFT"
                      ? "upcoming"
                      : "completed",
              timestamp: inspected.decidedAt,
              detail: inspected.decisionNotes,
            },
            {
              key: "complete",
              label: "Final Disposal Execution",
              actor: "ASSET_OFFICER",
              state:
                inspected.status === "APPROVED"
                  ? "current"
                  : inspected.status === "COMPLETED"
                    ? "completed"
                    : "upcoming",
            },
            {
              key: "archived",
              label: "Asset Marked DISPOSED",
              actor: "SYSTEM",
              state:
                inspected.status === "COMPLETED" ? "completed" : "upcoming",
            },
          ]}
        />
      ) : null}

      {canManage ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <AlertOctagon className="size-4 text-primary" aria-hidden="true" />
              <span>Initiate Asset Disposal Request</span>
            </CardTitle>
            <CardDescription>
              Assets are never marked `DISPOSED` until Authorized Manager approves and final disposal details are recorded.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {!assetsQuery.isLoading && eligibleAssets.length === 0 ? (
              <div className="space-y-2.5">
                <FeedbackBanner
                  tone="warning"
                  title="No eligible assets available for a new disposal request"
                  description={
                    unregisteredFixedCount > 0
                      ? `All currently registered assets already have an open disposal/maintenance lifecycle or are disposed, while ${unregisteredFixedCount} qualified FIXED_ASSET item(s) await Step 2 registration.`
                      : "Assets that are already DISPOSED, PENDING_DISPOSAL, UNDER_MAINTENANCE, or linked to an open disposal request cannot open another disposal."
                  }
                />
                <div className="flex flex-wrap gap-2">
                  <Link
                    href="/assets/registration"
                    className="inline-flex items-center rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                  >
                    Go to Qualify &amp; Register
                  </Link>
                  <Link
                    href="/assets/register"
                    className="inline-flex items-center rounded-md border bg-background px-3 py-1.5 text-xs font-medium hover:bg-accent"
                  >
                    Inspect Asset Register
                  </Link>
                </div>
              </div>
            ) : null}
            <form onSubmit={handleCreate} className="grid gap-4 md:grid-cols-2">
              <FormField htmlFor="disp-asset" label="Eligible Asset" required>
                <Select
                  value={selectedAssetId}
                  onValueChange={(v) => v && setSelectedAssetId(v)}
                  disabled={eligibleAssets.length === 0}
                >
                  <SelectTrigger id="disp-asset">
                    <SelectValue
                      placeholder={
                        assetsQuery.isLoading
                          ? "Loading eligible assets..."
                          : eligibleAssets.length === 0
                            ? "No eligible assets available"
                            : "Select asset not under maintenance or disposed"
                      }
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {eligibleAssets.length === 0 ? (
                      <SelectItem value="__none__" disabled>
                        No eligible assets available for disposal
                      </SelectItem>
                    ) : (
                      eligibleAssets.map((a) => (
                        <SelectItem key={a.id} value={String(a.id)}>
                          {a.assetTag} — {a.name} ({a.status})
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              </FormField>

              <FormField htmlFor="disp-date" label="Requested Date">
                <Input
                  id="disp-date"
                  type="date"
                  value={requestedDate}
                  onChange={(e) => setRequestedDate(e.target.value)}
                />
              </FormField>

              <FormField
                htmlFor="disp-reason"
                label="Disposal Reason"
                required
                className="md:col-span-2"
              >
                <Textarea
                  id="disp-reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  rows={2}
                  placeholder="End of useful life, irreparable hardware damage, etc."
                  required
                />
              </FormField>

              <label className="flex items-center gap-2 text-xs font-medium text-foreground md:col-span-2">
                <input
                  type="checkbox"
                  checked={submitNow}
                  onChange={(e) => setSubmitNow(e.target.checked)}
                />
                <span>Submit immediately to Authorized Manager (`PENDING_APPROVAL`)</span>
              </label>

              <div>
                <Button type="submit" disabled={creating || eligibleAssets.length === 0}>
                  {creating
                    ? "Saving..."
                    : submitNow
                      ? "Create & Submit for Approval"
                      : "Save as Draft"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {canManage && completingRequest ? (
        <Card className="border-warning/50">
          <CardHeader>
            <CardTitle className="text-base">
              Complete Approved Disposal #{completingRequest.id} ({completingRequest.assetTag})
            </CardTitle>
            <CardDescription>
              `POST /api/v1/disposals/requests/{completingRequest.id}/complete` — ends open custody assignment and marks asset `DISPOSED`.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <FormField htmlFor="comp-method" label="Disposal Method" required>
                <Input
                  id="comp-method"
                  value={disposalMethod}
                  onChange={(e) => setDisposalMethod(e.target.value)}
                  maxLength={50}
                  placeholder="AUCTION, SCRAP, DONATION, RECYCLE"
                  required
                />
              </FormField>
              <FormField htmlFor="comp-date" label="Disposal Date">
                <Input
                  id="comp-date"
                  type="date"
                  value={disposalDate}
                  onChange={(e) => setDisposalDate(e.target.value)}
                />
              </FormField>
              <FormField htmlFor="comp-value" label="Realized Value">
                <Input
                  id="comp-value"
                  type="number"
                  min={0}
                  step="0.01"
                  value={disposalValue}
                  onChange={(e) => setDisposalValue(e.target.value)}
                  placeholder="0.00"
                />
              </FormField>
              <FormField
                htmlFor="comp-remarks"
                label="Completion Remarks"
                className="sm:col-span-3"
              >
                <Textarea
                  id="comp-remarks"
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  rows={2}
                />
              </FormField>
            </div>
            <div className="flex flex-wrap gap-2">
              <ConfirmationDialog
                title={`Finalize disposal of ${completingRequest.assetTag}?`}
                description="This irreversible action marks the asset DISPOSED and closes any active custody assignment."
                confirmLabel="Confirm Final Disposal"
                destructive
                onConfirm={() => void handleComplete()}
                trigger={
                  <Button type="button" variant="destructive" disabled={completing}>
                    {completing ? "Finalizing..." : "Complete Asset Disposal"}
                  </Button>
                }
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => setCompletingRequest(null)}
              >
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">Disposal Requests</CardTitle>
            <CardDescription>
              Track disposal lifecycle from Draft through Manager Approval and final Disposal Record.
            </CardDescription>
          </div>
          <Select
            value={statusFilter}
            onValueChange={(v) => {
              setStatusFilter(v as "ALL" | DisposalRequestStatus);
              setPage(0);
            }}
          >
            <SelectTrigger className="w-full sm:w-52">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Statuses</SelectItem>
              <SelectItem value="DRAFT">DRAFT</SelectItem>
              <SelectItem value="PENDING_APPROVAL">PENDING APPROVAL</SelectItem>
              <SelectItem value="APPROVED">APPROVED</SelectItem>
              <SelectItem value="COMPLETED">COMPLETED</SelectItem>
              <SelectItem value="REJECTED">REJECTED</SelectItem>
            </SelectContent>
          </Select>
        </CardHeader>
        <CardContent className="space-y-4">
          <DataTable
            columns={columns}
            data={disposalsQuery.data?.content ?? []}
            rowKey={(row) => String(row.id)}
            isLoading={disposalsQuery.isLoading}
            errorMessage={
              disposalsQuery.isError ? formatQueryError(disposalsQuery.error) : null
            }
            onRetry={() => void disposalsQuery.refetch()}
            emptyTitle="No disposal requests found"
            emptyDescription="Create a disposal request above when retiring an eligible asset."
          />
          <Pagination
            page={page}
            pageSize={pageSize}
            totalPages={disposalsQuery.data?.totalPages ?? 0}
            totalElements={disposalsQuery.data?.totalElements ?? 0}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            itemLabel="disposal requests"
            isLoading={disposalsQuery.isFetching}
          />
        </CardContent>
      </Card>
    </div>
  );
}