"use client";

import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, CheckCircle2, Eye, Plus, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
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
import { Textarea } from "@/components/ui/textarea";
import type { SoftwareRequest } from "@/entities/software/model/software-request.types";
import { useAuth } from "@/features/authentication/hooks/use-auth";
import {
  formatQueryError,
  formatTimestamp,
  resolveErrorMessage,
} from "@/features/dashboards/shared/format-error";
import {
  SoftwareRequestStatusBadge,
  SoftwareRequestTimeline,
} from "@/features/software/software-request-timeline";
import { softwareRequestClient } from "@/services/software-service/software-requests";
import {
  DataTable,
  type DataTableColumn,
} from "@/shared/components/data-display/data-table";
import { StatusBadge } from "@/shared/components/data-display/status-badge";
import { FeedbackBanner } from "@/shared/components/feedback/feedback-banner";
import { FormField } from "@/shared/components/forms/form-field";
import { Pagination, usePagination } from "@/shared/components/pagination";
import {
  useMyAssignmentHistoryQuery,
  useSoftwareProductsQuery,
} from "@/shared/hooks/use-dashboard-queries";
import { useToast } from "@/shared/providers/ToastProvider";

export function CustodianSoftwareRequestsWorkspace() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const pag = usePagination(10);

  const [productId, setProductId] = useState("");
  const [assetId, setAssetId] = useState("");
  const [justification, setJustification] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [selected, setSelected] = useState<SoftwareRequest | null>(null);
  const [confirmComments, setConfirmComments] = useState("");
  const [problemReason, setProblemReason] = useState("");
  const [actionBusy, setActionBusy] = useState(false);

  const productsQuery = useSoftwareProductsQuery({
    active: true,
    page: 0,
    size: 100,
  });
  const myAssignmentsQuery = useMyAssignmentHistoryQuery({
    status: "ACTIVE",
    page: 0,
    size: 50,
  });
  const requestsQuery = useQuery({
    queryKey: ["software-requests", "custodian", user?.id ?? "", pag.page, pag.size],
    queryFn: async () =>
      (
        await softwareRequestClient.search({
          requesterSubjectId: user?.id || undefined,
          page: pag.page,
          size: pag.size,
        })
      ).data,
  });
  const historyQuery = useQuery({
    queryKey: ["software-requests", "history", selected?.id ?? 0],
    enabled: Boolean(selected),
    queryFn: async () =>
      (await softwareRequestClient.getHistory(selected!.id)).data,
  });

  const products = productsQuery.data?.content ?? [];
  const activeAssets = myAssignmentsQuery.data?.content ?? [];

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!productId || !assetId || !justification.trim()) {
      setErrorMsg("Select a software product, target device, and justification.");
      return;
    }
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await softwareRequestClient.submit({
        softwareProductId: Number(productId),
        assetId: Number(assetId),
        justification: justification.trim(),
        notes: notes.trim() || undefined,
      });
      setProductId("");
      setAssetId("");
      setJustification("");
      setNotes("");
      notify({
        tone: "success",
        title: `Request ${res.data.requestNumber} submitted`,
        description: `${res.data.productName} requested for ${res.data.assetTag}.`,
      });
      await queryClient.invalidateQueries({ queryKey: ["software-requests"] });
    } catch (err) {
      setErrorMsg(resolveErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirm = async () => {
    if (!selected) return;
    setActionBusy(true);
    setErrorMsg(null);
    try {
      const res = await softwareRequestClient.confirmWorking(
        selected.id,
        confirmComments.trim() || undefined,
      );
      setSelected(res.data);
      setConfirmComments("");
      notify({
        tone: "success",
        title: `${res.data.requestNumber} completed`,
        description: "Software installation confirmed working.",
      });
      await queryClient.invalidateQueries({ queryKey: ["software-requests"] });
    } catch (err) {
      setErrorMsg(resolveErrorMessage(err));
    } finally {
      setActionBusy(false);
    }
  };

  const handleReportProblem = async () => {
    if (!selected || !problemReason.trim()) {
      setErrorMsg("Enter a description of the problem.");
      return;
    }
    setActionBusy(true);
    setErrorMsg(null);
    try {
      const res = await softwareRequestClient.reportProblem(
        selected.id,
        problemReason.trim(),
      );
      setSelected(res.data);
      setProblemReason("");
      notify({
        tone: "warning",
        title: `Problem reported on ${res.data.requestNumber}`,
        description: "Asset Officer and technician have been flagged to investigate.",
      });
      await queryClient.invalidateQueries({ queryKey: ["software-requests"] });
    } catch (err) {
      setErrorMsg(resolveErrorMessage(err));
    } finally {
      setActionBusy(false);
    }
  };

  const columns: readonly DataTableColumn<SoftwareRequest>[] = [
    {
      key: "ref",
      header: "Request",
      cell: (r) => (
        <div>
          <p className="text-xs font-medium text-[#04264A] tabular-nums">
            {r.requestNumber}
          </p>
          <p className="text-xs text-muted-foreground">
            {formatTimestamp(r.submittedAt)}
          </p>
        </div>
      ),
    },
    {
      key: "software",
      header: "Software & Device",
      cell: (r) => (
        <div className="text-xs">
          <p className="font-medium">{r.productName}</p>
          <p className="font-mono text-muted-foreground">
            {r.assetTag} — {r.assetName}
          </p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (r) => (
        <div className="space-y-1">
          <SoftwareRequestStatusBadge status={r.status} />
          {r.complianceStatus ? (
            <StatusBadge
              label={r.complianceStatus.replaceAll("_", " ")}
              tone={
                r.complianceStatus === "COMPLIANT"
                  ? "success"
                  : r.complianceStatus === "NON_COMPLIANT"
                    ? "danger"
                    : "warning"
              }
            />
          ) : null}
        </div>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      cell: (r) => (
        <Button
          type="button"
          size="xs"
          variant={
            r.status === "AWAITING_EMPLOYEE_CONFIRMATION" &&
            (!user?.id || r.requesterSubjectId === user.id)
              ? "default"
              : "outline"
          }
          onClick={() => {
            setSelected(r);
            setConfirmComments("");
            setProblemReason("");
          }}
        >
          <Eye className="size-3.5" aria-hidden="true" />
          <span>
            {r.status === "AWAITING_EMPLOYEE_CONFIRMATION" &&
            (!user?.id || r.requesterSubjectId === user.id)
              ? "Confirm"
              : "Details"}
          </span>
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {errorMsg ? (
        <FeedbackBanner
          tone="destructive"
          title="Software request error"
          description={errorMsg}
        />
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Plus className="size-4 text-primary" aria-hidden="true" />
            <span>Request Software Installation</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {activeAssets.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No active assigned hardware. Confirm receipt of an assigned device before submitting a software request.
            </p>
          ) : (
            <form onSubmit={handleSubmit} className="grid gap-3 md:grid-cols-2">
              <FormField htmlFor="swr-prod" label="Software Product" required>
                <Select value={productId} onValueChange={(v) => v && setProductId(v)}>
                  <SelectTrigger id="swr-prod" className="w-full min-w-0">
                    <SelectValue placeholder="Select software product" />
                  </SelectTrigger>
                  <SelectContent>
                    {products.map((p) => (
                      <SelectItem key={p.id} value={String(p.id)}>
                        {p.name} ({p.publisher})
                        {p.licenseRequired ? "" : " · Free"}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
              <FormField htmlFor="swr-asset" label="Target Hardware" required>
                <Select value={assetId} onValueChange={(v) => v && setAssetId(v)}>
                  <SelectTrigger id="swr-asset" className="w-full min-w-0">
                    <SelectValue placeholder="Select your assigned device" />
                  </SelectTrigger>
                  <SelectContent>
                    {activeAssets.map((a) => (
                      <SelectItem key={a.assetId} value={String(a.assetId)}>
                        {a.assetTag} — {a.assetName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
              <FormField
                htmlFor="swr-justification"
                label="Business Justification"
                required
                className="md:col-span-2"
              >
                <Textarea
                  id="swr-justification"
                  rows={2}
                  value={justification}
                  onChange={(e) => setJustification(e.target.value)}
                  placeholder="Why do you need this software?"
                  required
                />
              </FormField>
              <FormField
                htmlFor="swr-notes"
                label="Additional Notes"
                className="md:col-span-2"
              >
                <Textarea
                  id="swr-notes"
                  rows={1}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional details"
                />
              </FormField>
              <div className="md:col-span-2">
                <Button type="submit" disabled={submitting}>
                  <Send className="size-4" aria-hidden="true" />
                  <span>{submitting ? "Submitting..." : "Submit Request"}</span>
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            My Software Requests ({requestsQuery.data?.totalElements ?? 0})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <DataTable
            columns={columns}
            data={requestsQuery.data?.content ?? []}
            rowKey={(r) => String(r.id)}
            isLoading={requestsQuery.isLoading}
            errorMessage={
              requestsQuery.isError
                ? formatQueryError(requestsQuery.error)
                : null
            }
            emptyTitle="No software requests yet"
            emptyDescription="Submit a request above to install approved software on your device."
          />
          <Pagination
            page={pag.page}
            pageSize={pag.size}
            totalPages={requestsQuery.data?.totalPages ?? 0}
            totalElements={requestsQuery.data?.totalElements ?? 0}
            onPageChange={pag.setPage}
            onPageSizeChange={pag.setSize}
            itemLabel="requests"
          />
        </CardContent>
      </Card>

      <Dialog open={Boolean(selected)} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="w-[calc(100vw-2rem)] max-h-[88vh] overflow-y-auto overflow-x-hidden rounded-3xl p-5 sm:max-w-2xl sm:p-6">
          <DialogHeader className="pr-8">
            <DialogTitle className="text-lg">
              {selected?.requestNumber} · {selected?.productName}
            </DialogTitle>
          </DialogHeader>
          {selected ? (
            <div className="space-y-4 text-xs">
              <SoftwareRequestTimeline req={selected} />
              <div className="grid gap-2.5 sm:grid-cols-2">
                <div className="rounded-lg border p-2.5">
                  <p className="text-muted-foreground">Device</p>
                  <p className="font-medium tabular-nums">
                    {selected.assetTag} — {selected.assetName}
                  </p>
                </div>
                <div className="rounded-lg border p-2.5">
                  <p className="text-muted-foreground">Version &amp; License</p>
                  <p className="font-medium">
                    {selected.installedVersion ? `v${selected.installedVersion}` : "Not installed yet"}
                    {selected.allocatedLicenseCode ? ` · ${selected.allocatedLicenseCode}` : ""}
                  </p>
                </div>
              </div>
              {selected.rejectionReason ? (
                <FeedbackBanner
                  tone="destructive"
                  title="Request Rejected"
                  description={selected.rejectionReason}
                />
              ) : null}
              {selected.preliminaryLicenseNote &&
              selected.status === "PENDING_LICENSE_AVAILABILITY" ? (
                <FeedbackBanner
                  tone="warning"
                  title="Waiting for License Availability"
                  description={selected.preliminaryLicenseNote}
                />
              ) : null}

              {selected.status === "AWAITING_EMPLOYEE_CONFIRMATION" &&
              (!user?.id || selected.requesterSubjectId === user.id) ? (
                <div className="space-y-3 rounded-xl border bg-muted/30 p-3.5">
                  <FormField htmlFor="swr-confirm-msg" label="Confirmation Notes (Optional)">
                    <Textarea
                      id="swr-confirm-msg"
                      rows={2}
                      value={confirmComments}
                      onChange={(e) => setConfirmComments(e.target.value)}
                      placeholder="Software opens and works properly"
                    />
                  </FormField>
                  <FormField htmlFor="swr-problem-msg" label="Report a Problem">
                    <Textarea
                      id="swr-problem-msg"
                      rows={2}
                      value={problemReason}
                      onChange={(e) => setProblemReason(e.target.value)}
                      placeholder="Describe the issue if it is not working"
                    />
                  </FormField>
                  <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                    <Button
                      type="button"
                      variant="destructive"
                      disabled={actionBusy}
                      onClick={() => void handleReportProblem()}
                    >
                      <AlertCircle className="size-4" aria-hidden="true" />
                      <span>Report Problem</span>
                    </Button>
                    <Button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => void handleConfirm()}
                    >
                      <CheckCircle2 className="size-4" aria-hidden="true" />
                      <span>Confirm Working</span>
                    </Button>
                  </div>
                </div>
              ) : null}

              <div className="space-y-1.5">
                <p className="font-semibold">History</p>
                <div className="max-h-40 space-y-1.5 overflow-y-auto rounded-lg border p-2.5">
                  {(historyQuery.data ?? []).map((h) => (
                    <div key={h.id} className="border-b pb-1 last:border-b-0 last:pb-0">
                      <p className="font-medium">
                        {h.action.replaceAll("_", " ")} ·{" "}
                        <span className="text-muted-foreground">
                          {formatTimestamp(h.occurredAt)}
                        </span>
                      </p>
                      {h.remarks ? (
                        <p className="text-muted-foreground">{h.remarks}</p>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setSelected(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

