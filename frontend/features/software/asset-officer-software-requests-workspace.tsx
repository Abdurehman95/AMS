"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Eye, KeyRound, XCircle } from "lucide-react";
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
import type {
  SoftwareRequest,
  SoftwareRequestStatus,
} from "@/entities/software/model/software-request.types";
import type { AllocationTargetType } from "@/entities/software/model/software.types";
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
import { useSoftwareLicensesQuery } from "@/shared/hooks/use-dashboard-queries";
import { useToast } from "@/shared/providers/ToastProvider";

const STATUS_OPTIONS: readonly ("ALL" | SoftwareRequestStatus)[] = [
  "ALL",
  "SUBMITTED",
  "PENDING_LICENSE_AVAILABILITY",
  "APPROVED_FOR_INSTALLATION",
  "INSTALLATION_IN_PROGRESS",
  "INSTALLED_PENDING_LICENSE",
  "ACTIVATION_PENDING",
  "PENDING_COMPLIANCE_CHECK",
  "AWAITING_EMPLOYEE_CONFIRMATION",
  "COMPLETED",
  "REJECTED",
  "CANCELLED",
];

export function AssetOfficerSoftwareRequestsWorkspace() {
  const queryClient = useQueryClient();
  const { roles } = useAuth();
  const { notify } = useToast();
  const canAct = roles.includes("ASSET_OFFICER");
  const pag = usePagination(10);

  const [statusFilter, setStatusFilter] = useState<"ALL" | SoftwareRequestStatus>("ALL");
  const [selected, setSelected] = useState<SoftwareRequest | null>(null);
  const [reviewRemarks, setReviewRemarks] = useState("");
  const [licenseId, setLicenseId] = useState("");
  const [targetType, setTargetType] = useState<AllocationTargetType>("DEVICE");
  const [activationRequired, setActivationRequired] = useState(false);
  const [allocNotes, setAllocNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const requestsQuery = useQuery({
    queryKey: ["software-requests", "officer", statusFilter, pag.page, pag.size],
    queryFn: async () =>
      (
        await softwareRequestClient.search({
          status: statusFilter === "ALL" ? undefined : statusFilter,
          page: pag.page,
          size: pag.size,
        })
      ).data,
  });

  const licensesQuery = useSoftwareLicensesQuery({
    softwareProductId: selected?.softwareProductId,
    page: 0,
    size: 50,
  });

  const historyQuery = useQuery({
    queryKey: ["software-requests", "history", selected?.id ?? 0],
    enabled: Boolean(selected),
    queryFn: async () =>
      (await softwareRequestClient.getHistory(selected!.id)).data,
  });

  const matchingLicenses = (licensesQuery.data?.content ?? []).filter(
    (l) => l.availableQuantity > 0 && l.status !== "EXPIRED" && l.status !== "RETIRED" && l.status !== "SUSPENDED",
  );

  const handleReview = async (approved: boolean) => {
    if (!selected) return;
    if (!approved && !reviewRemarks.trim()) {
      setErrorMsg("Enter a rejection reason.");
      return;
    }
    setErrorMsg(null);
    setBusy(true);
    try {
      const res = await softwareRequestClient.review(selected.id, {
        approved,
        remarks: reviewRemarks.trim() || undefined,
      });
      setSelected(res.data);
      setReviewRemarks("");
      notify({
        tone: approved ? "success" : "warning",
        title: `${res.data.requestNumber} → ${res.data.status.replaceAll("_", " ")}`,
        description: res.data.preliminaryLicenseNote ?? "Review saved.",
      });
      await queryClient.invalidateQueries({ queryKey: ["software-requests"] });
    } catch (err) {
      setErrorMsg(resolveErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleReserveSeat = async () => {
    if (!selected) return;
    setErrorMsg(null);
    setBusy(true);
    try {
      const res = await softwareRequestClient.reserveLicense(selected.id, {
        softwareLicenseId: licenseId ? Number(licenseId) : undefined,
        allocationTargetType: targetType,
        notes: reviewRemarks.trim() || undefined,
      });
      setSelected(res.data);
      notify({
        tone: "success",
        title: `Seat reserved (${res.data.reservationCode ?? ""})`,
        description: `Reserved on ${res.data.reservedLicenseCode ?? "eligible license"}.`,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["software-requests"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard", "software"] }),
        queryClient.invalidateQueries({ queryKey: ["software", "reservations"] }),
      ]);
    } catch (err) {
      setErrorMsg(resolveErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleAllocate = async () => {
    if (!selected || (!licenseId && !selected.reservedLicenseCode)) {
      setErrorMsg("Select a valid license entitlement to allocate.");
      return;
    }
    setErrorMsg(null);
    setBusy(true);
    try {
      const reservedMatch = (licensesQuery.data?.content ?? []).find(
        (l) => l.licenseCode === selected.reservedLicenseCode,
      );
      const effectiveLicenseId = licenseId ? Number(licenseId) : reservedMatch?.id;
      if (!effectiveLicenseId) {
        setErrorMsg("Select a valid license entitlement to allocate.");
        setBusy(false);
        return;
      }
      const res = await softwareRequestClient.allocateLicense(selected.id, {
        softwareLicenseId: effectiveLicenseId,
        allocationTargetType: targetType,
        activationRequired,
        notes: allocNotes.trim() || undefined,
      });
      setSelected(res.data);
      setLicenseId("");
      setAllocNotes("");
      notify({
        tone: "success",
        title: `License allocated (${res.data.allocatedLicenseCode ?? ""})`,
        description: `Request ${res.data.requestNumber} moved to ${res.data.status.replaceAll("_", " ")}.`,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["software-requests"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard", "software"] }),
      ]);
    } catch (err) {
      setErrorMsg(resolveErrorMessage(err));
    } finally {
      setBusy(false);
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
            {r.departmentCode} · {formatTimestamp(r.submittedAt)}
          </p>
        </div>
      ),
    },
    {
      key: "item",
      header: "Software & Target Device",
      cell: (r) => (
        <div className="text-xs">
          <p className="font-medium">{r.productName}</p>
          <p className="font-mono text-muted-foreground">
            {r.assetTag} · {r.employeeName ?? r.requesterSubjectId}
          </p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Stage & Seat",
      cell: (r) => (
        <div className="space-y-1">
          <SoftwareRequestStatusBadge status={r.status} />
          {r.reservationCode ? (
            <StatusBadge
              label={`${r.reservationCode}: ${r.reservationStatus ?? "RESERVED"}`}
              tone={
                r.reservationStatus === "ALLOCATED"
                  ? "success"
                  : r.reservationStatus === "RESERVED"
                    ? "info"
                    : r.reservationStatus === "EXPIRED"
                      ? "danger"
                      : "neutral"
              }
            />
          ) : null}
          {r.installationTaskStatus ? (
            <StatusBadge label={`Task: ${r.installationTaskStatus}`} tone="neutral" />
          ) : null}
        </div>
      ),
    },
    {
      key: "actions",
      header: "Action",
      cell: (r) => (
        <Button
          type="button"
          size="xs"
          variant={
            r.status === "SUBMITTED" ||
            r.status === "INSTALLED_PENDING_LICENSE" ||
            r.status === "PENDING_LICENSE_AVAILABILITY"
              ? "default"
              : "outline"
          }
          onClick={() => {
            setSelected(r);
            setErrorMsg(null);
            setReviewRemarks("");
            setLicenseId("");
            setAllocNotes("");
            setActivationRequired(false);
          }}
        >
          <Eye className="size-3.5" aria-hidden="true" />
          <span>
            {canAct && r.status === "INSTALLED_PENDING_LICENSE"
              ? "Allocate License"
              : canAct && r.status === "SUBMITTED"
                ? "Review"
                : "Inspect"}
          </span>
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {errorMsg ? (
        <FeedbackBanner tone="destructive" title="Action failed" description={errorMsg} />
      ) : null}

      <Card>
        <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="text-base">
            Software Requests ({requestsQuery.data?.totalElements ?? 0})
          </CardTitle>
          <Select
            value={statusFilter}
            onValueChange={(v) => {
              if (v) {
                setStatusFilter(v as "ALL" | SoftwareRequestStatus);
                pag.setPage(0);
              }
            }}
          >
            <SelectTrigger className="w-60">
              <SelectValue>
                {(val: string | null) =>
                  !val || val === "ALL"
                    ? "All Statuses"
                    : val.replaceAll("_", " ")
                }
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {STATUS_OPTIONS.map((s) => (
                <SelectItem key={s} value={s}>
                  {s === "ALL" ? "All Statuses" : s.replaceAll("_", " ")}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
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
            emptyTitle="No software requests"
            emptyDescription="Submitted employee software requests appear here for review and post-installation licensing."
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
                  <p className="text-muted-foreground">Requester &amp; Department</p>
                  <p className="font-semibold">
                    {selected.employeeName ?? selected.requesterSubjectId} ({selected.departmentCode})
                  </p>
                </div>
                <div className="rounded-lg border p-2.5">
                  <p className="text-muted-foreground">Target Hardware</p>
                  <p className="font-medium tabular-nums">
                    {selected.assetTag} — {selected.assetName}
                  </p>
                </div>
                <div className="rounded-lg border p-2.5 sm:col-span-2">
                  <p className="text-muted-foreground">Justification</p>
                  <p>{selected.justification}</p>
                </div>
              </div>

              {selected.reservationCode ? (
                <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-3 dark:border-sky-900 dark:bg-sky-950/30">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-[#04264A] dark:text-sky-200">
                      License Seat Reservation: {selected.reservationCode}
                    </p>
                    <StatusBadge
                      label={selected.reservationStatus ?? "RESERVED"}
                      tone={
                        selected.reservationStatus === "ALLOCATED"
                          ? "success"
                          : selected.reservationStatus === "RESERVED"
                            ? "info"
                            : selected.reservationStatus === "EXPIRED"
                              ? "danger"
                              : "neutral"
                      }
                    />
                  </div>
                  <p className="mt-1 text-muted-foreground">
                    Entitlement: {selected.reservedLicenseCode ?? "—"}
                    {selected.reservationExpiresAt
                      ? ` · Expires: ${formatTimestamp(selected.reservationExpiresAt)}`
                      : ""}
                    {selected.reservationProtectedDuringInstall
                      ? " · Protected during active installation"
                      : ""}
                  </p>
                </div>
              ) : null}

              {canAct &&
              (selected.status === "SUBMITTED" ||
                selected.status === "PENDING_LICENSE_AVAILABILITY") ? (
                <div className="space-y-3 rounded-xl border bg-muted/30 p-3.5">
                  <p className="font-semibold">
                    Review &amp; Reserve License Seat
                  </p>
                  <Textarea
                    rows={2}
                    value={reviewRemarks}
                    onChange={(e) => setReviewRemarks(e.target.value)}
                    placeholder="Approval note or mandatory rejection reason"
                  />
                  <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                    <Button
                      type="button"
                      variant="destructive"
                      disabled={busy}
                      onClick={() => void handleReview(false)}
                    >
                      <XCircle className="size-4" aria-hidden="true" />
                      <span>Reject</span>
                    </Button>
                    <Button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleReview(true)}
                    >
                      <CheckCircle2 className="size-4" aria-hidden="true" />
                      <span>Approve &amp; Reserve</span>
                    </Button>
                  </div>
                </div>
              ) : null}

              {canAct &&
              selected.licenseRequired &&
              selected.status === "APPROVED_FOR_INSTALLATION" &&
              selected.reservationStatus !== "RESERVED" ? (
                <div className="space-y-2 rounded-xl border border-amber-300/60 bg-amber-50/70 p-3.5 dark:border-amber-800 dark:bg-amber-950/30">
                  <p className="font-semibold">
                    Seat Reservation Required Before Installation
                  </p>
                  <p className="text-muted-foreground">
                    Previous reservation is missing, released, or expired. Reserve an eligible seat before the technician can start.
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    disabled={busy}
                    onClick={() => void handleReserveSeat()}
                  >
                    <KeyRound className="size-4" aria-hidden="true" />
                    <span>{busy ? "Reserving..." : "Reserve Seat"}</span>
                  </Button>
                </div>
              ) : null}

              {canAct && selected.status === "INSTALLED_PENDING_LICENSE" ? (
                <div className="space-y-3 rounded-xl border border-primary/30 bg-primary/5 p-3.5">
                  <p className="font-semibold">
                    Allocate License After Installation (v{selected.installedVersion ?? "N/A"})
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <FormField htmlFor="swr-alloc-lic" label="License Entitlement" required>
                      <Select value={licenseId} onValueChange={(v) => v && setLicenseId(v)}>
                        <SelectTrigger id="swr-alloc-lic" className="w-full min-w-0">
                          <SelectValue placeholder="Select valid license">
                            {(val: string | null) => {
                              const found = matchingLicenses.find(
                                (l) => String(l.id) === String(val),
                              );
                              return found
                                ? `${found.licenseCode} — ${found.licenseName} (${found.availableQuantity} left)`
                                : "Select valid license";
                            }}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          {matchingLicenses.map((l) => (
                            <SelectItem key={l.id} value={String(l.id)}>
                              {l.licenseCode} — {l.licenseName} ({l.availableQuantity} left)
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormField>
                    <FormField htmlFor="swr-alloc-type" label="Scope" required>
                      <Select
                        value={targetType}
                        onValueChange={(v) =>
                          v && setTargetType(v as AllocationTargetType)
                        }
                      >
                        <SelectTrigger id="swr-alloc-type" className="w-full min-w-0">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="DEVICE">DEVICE ({selected.assetTag})</SelectItem>
                          <SelectItem value="EMPLOYEE">
                            EMPLOYEE ({selected.employeeName ?? "Requester"})
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </FormField>
                  </div>
                  <label className="flex items-center gap-2 font-medium">
                    <input
                      type="checkbox"
                      checked={activationRequired}
                      onChange={(e) => setActivationRequired(e.target.checked)}
                    />
                    <span>Requires technical activation by Workshop Technician</span>
                  </label>
                  <Textarea
                    rows={1}
                    value={allocNotes}
                    onChange={(e) => setAllocNotes(e.target.value)}
                    placeholder="Allocation notes"
                  />
                  <Button type="button" disabled={busy || matchingLicenses.length === 0} onClick={() => void handleAllocate()}>
                    <KeyRound className="size-4" aria-hidden="true" />
                    <span>{busy ? "Allocating..." : "Allocate License"}</span>
                  </Button>
                </div>
              ) : null}

              <div className="space-y-1.5">
                <p className="font-semibold">Audit History</p>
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
