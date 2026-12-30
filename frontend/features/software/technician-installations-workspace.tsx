"use client";

import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, KeyRound, Laptop, Play, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
  LicenseActivationStatus,
  SoftwareRequest,
} from "@/entities/software/model/software-request.types";
import type {
  InstallationComplianceStatus,
  SoftwareInstallation,
} from "@/entities/software/model/software.types";
import { useAuth } from "@/features/authentication/hooks/use-auth";
import { hasUserPermission } from "@/features/authentication/utils/roles";
import {
  formatQueryError,
  resolveErrorMessage,
} from "@/features/dashboards/shared/format-error";
import { SoftwareRequestStatusBadge } from "@/features/software/software-request-timeline";
import { softwareServiceClient } from "@/services/software-service";
import { softwareRequestClient } from "@/services/software-service/software-requests";
import {
  DataTable,
  type DataTableColumn,
} from "@/shared/components/data-display/data-table";
import { StatusBadge } from "@/shared/components/data-display/status-badge";
import { FeedbackBanner } from "@/shared/components/feedback/feedback-banner";
import { FormField } from "@/shared/components/forms/form-field";
import { ConfirmationDialog } from "@/shared/components/overlays/confirmation-dialog";
import { Pagination, usePagination } from "@/shared/components/pagination";
import {
  useAssetsQuery,
  useSoftwareInstallationsQuery,
  useSoftwareProductsQuery,
} from "@/shared/hooks/use-dashboard-queries";
import { useToast } from "@/shared/providers/ToastProvider";

export function TechnicianInstallationsWorkspace() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { notify } = useToast();
  const canManageInstalls = hasUserPermission(user, "SOFTWARE_INSTALL_MANAGE");

  const pag = usePagination(10);
  const [complianceFilter, setComplianceFilter] = useState<
    "ALL" | InstallationComplianceStatus
  >("ALL");

  const [assetId, setAssetId] = useState("");
  const [productId, setProductId] = useState("");
  const [version, setVersion] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [resultTask, setResultTask] = useState<SoftwareRequest | null>(null);
  const [taskSucceeded, setTaskSucceeded] = useState<"true" | "false">("true");
  const [taskVersion, setTaskVersion] = useState("");
  const [taskNotes, setTaskNotes] = useState("");
  const [taskFailureReason, setTaskFailureReason] = useState("");
  const [taskBusy, setTaskBusy] = useState(false);

  const [activationTask, setActivationTask] = useState<SoftwareRequest | null>(
    null,
  );
  const [activationStatus, setActivationStatus] =
    useState<LicenseActivationStatus>("ACTIVATED");
  const [activationNotes, setActivationNotes] = useState("");

  const assignedTasksQuery = useQuery({
    queryKey: ["software-requests", "technician-tasks"],
    enabled: canManageInstalls,
    queryFn: async () => {
      const res = await softwareRequestClient.search({ page: 0, size: 50 });
      return res.data.content.filter(
        (r) =>
          r.status === "APPROVED_FOR_INSTALLATION" ||
          r.status === "INSTALLATION_IN_PROGRESS" ||
          r.status === "ACTIVATION_PENDING",
      );
    },
  });

  const assetsQuery = useAssetsQuery({ page: 0, size: 100 });
  const productsQuery = useSoftwareProductsQuery({
    active: true,
    page: 0,
    size: 100,
  });
  const installationsQuery = useSoftwareInstallationsQuery({
    complianceStatus:
      complianceFilter === "ALL" ? undefined : complianceFilter,
    page: pag.page,
    size: pag.size,
  });

  const eligibleAssets = (assetsQuery.data?.content ?? []).filter(
    (a) => a.status !== "DISPOSED" && a.status !== "PENDING_DISPOSAL",
  );
  const products = productsQuery.data?.content ?? [];

  const handleInstall = async (e: FormEvent) => {
    e.preventDefault();
    if (!assetId || !productId) {
      setErrorMsg("Select a hardware asset and software product.");
      return;
    }
    setErrorMsg(null);
    setSaving(true);
    try {
      const res = await softwareServiceClient.recordInstallation({
        assetId: Number(assetId),
        softwareProductId: Number(productId),
        installedVersion: version.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      setVersion("");
      setNotes("");
      const status = res.data.complianceStatus;
      notify({
        tone:
          status === "COMPLIANT"
            ? "success"
            : status === "NON_COMPLIANT"
              ? "destructive"
              : "warning",
        title: "Software installation logged",
        description:
          status === "COMPLIANT"
            ? `Installation verified as COMPLIANT${res.data.licenseCode ? ` (${res.data.licenseCode})` : ""}.`
            : status === "NON_COMPLIANT"
              ? "Matching license entitlement is expired or invalid (NON_COMPLIANT). Asset Officer review required."
              : "No matching active license allocation found — flagged REVIEW REQUIRED for Asset Officer resolution.",
      });
      await queryClient.invalidateQueries({
        queryKey: ["dashboard", "software"],
      });
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setErrorMsg(msg);
      notify({
        tone: "destructive",
        title: "Failed to record installation",
        description: msg,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async (inst: SoftwareInstallation) => {
    setErrorMsg(null);
    try {
      await softwareServiceClient.removeInstallation(
        inst.id,
        "Removed during IT support / workshop servicing",
      );
      notify({
        tone: "info",
        title: "Installation marked REMOVED",
        description: `${inst.productName} removed from ${inst.assetTag}.`,
      });
      await queryClient.invalidateQueries({
        queryKey: ["dashboard", "software"],
      });
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setErrorMsg(msg);
      notify({
        tone: "destructive",
        title: "Removal failed",
        description: msg,
      });
    }
  };

  const assignedTasks = assignedTasksQuery.data ?? [];

  const handleStartTask = async (task: SoftwareRequest) => {
    setErrorMsg(null);
    setTaskBusy(true);
    try {
      await softwareRequestClient.startInstallation(task.id);
      notify({
        tone: "info",
        title: `${task.requestNumber} started`,
        description: `Installation in progress for ${task.productName} on ${task.assetTag}.`,
      });
      await queryClient.invalidateQueries({ queryKey: ["software-requests"] });
    } catch (err) {
      setErrorMsg(resolveErrorMessage(err));
    } finally {
      setTaskBusy(false);
    }
  };

  const handleRecordTaskResult = async (e: FormEvent) => {
    e.preventDefault();
    if (!resultTask) return;
    const succeeded = taskSucceeded === "true";
    if (!succeeded && !taskFailureReason.trim()) {
      setErrorMsg("Enter a failure reason.");
      return;
    }
    setErrorMsg(null);
    setTaskBusy(true);
    try {
      const res = await softwareRequestClient.recordInstallationResult(
        resultTask.id,
        {
          succeeded,
          installedVersion: succeeded ? taskVersion.trim() || undefined : undefined,
          notes: taskNotes.trim() || undefined,
          failureReason: succeeded ? undefined : taskFailureReason.trim(),
        },
      );
      notify({
        tone: succeeded ? "success" : "warning",
        title: succeeded
          ? `${res.data.requestNumber} installed`
          : `${res.data.requestNumber} installation failed`,
        description: succeeded
          ? `Moved to ${res.data.status.replaceAll("_", " ")}.`
          : taskFailureReason.trim(),
      });
      setResultTask(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["software-requests"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard", "software"] }),
      ]);
    } catch (err) {
      setErrorMsg(resolveErrorMessage(err));
    } finally {
      setTaskBusy(false);
    }
  };

  const handleRecordActivation = async (e: FormEvent) => {
    e.preventDefault();
    if (!activationTask) return;
    setErrorMsg(null);
    setTaskBusy(true);
    try {
      const res = await softwareRequestClient.recordActivation(
        activationTask.id,
        {
          activationStatus,
          notes: activationNotes.trim() || undefined,
        },
      );
      notify({
        tone:
          activationStatus === "ACTIVATION_FAILED" ? "warning" : "success",
        title: `${res.data.requestNumber} activation saved`,
        description: `Moved to ${res.data.status.replaceAll("_", " ")}.`,
      });
      setActivationTask(null);
      await queryClient.invalidateQueries({ queryKey: ["software-requests"] });
    } catch (err) {
      setErrorMsg(resolveErrorMessage(err));
    } finally {
      setTaskBusy(false);
    }
  };

  const taskColumns: readonly DataTableColumn<SoftwareRequest>[] = [
    {
      key: "ref",
      header: "Request",
      cell: (r) => (
        <div>
          <p className="text-xs font-medium text-[#04264A] tabular-nums">
            {r.requestNumber}
          </p>
          <p className="text-xs text-muted-foreground">{r.assetTag}</p>
        </div>
      ),
    },
    {
      key: "software",
      header: "Software",
      cell: (r) => (
        <div>
          <p className="text-xs font-medium">{r.productName}</p>
          <p className="text-[11px] text-muted-foreground">
            {r.employeeName ?? r.requesterSubjectId}
            {r.allocatedLicenseCode ? ` · Seat: ${r.allocatedLicenseCode}` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status & Reservation",
      cell: (r) => (
        <div className="flex flex-wrap gap-1">
          <SoftwareRequestStatusBadge status={r.status} />
          {r.licenseRequired ? (
            <StatusBadge
              label={
                r.reservationCode
                  ? `${r.reservationCode} (${r.reservationStatus ?? "RESERVED"})`
                  : "NO RESERVATION"
              }
              tone={
                r.reservationStatus === "ALLOCATED"
                  ? "success"
                  : r.reservationStatus === "RESERVED"
                    ? "info"
                    : "danger"
              }
            />
          ) : (
            <StatusBadge label="UNLICENSED" tone="neutral" />
          )}
          {r.installationTaskStatus ? (
            <StatusBadge
              label={r.installationTaskStatus.replaceAll("_", " ")}
              tone="neutral"
            />
          ) : null}
        </div>
      ),
    },
    {
      key: "actions",
      header: "Action",
      cell: (r) => (
        <div className="flex flex-wrap gap-1.5">
          {(r.installationTaskStatus === "ASSIGNED" ||
            r.installationTaskStatus === "INSTALLATION_FAILED") &&
          r.status !== "ACTIVATION_PENDING" ? (
            <Button
              type="button"
              size="xs"
              variant="outline"
              disabled={
                taskBusy ||
                (r.licenseRequired && r.reservationStatus !== "RESERVED")
              }
              title={
                r.licenseRequired && r.reservationStatus !== "RESERVED"
                  ? "Valid license seat reservation required before starting installation"
                  : "Start installation"
              }
              onClick={() => void handleStartTask(r)}
            >
              <Play className="size-3" aria-hidden="true" />
              <span>Start</span>
            </Button>
          ) : null}
          {r.status === "APPROVED_FOR_INSTALLATION" ||
          r.status === "INSTALLATION_IN_PROGRESS" ? (
            <Button
              type="button"
              size="xs"
              disabled={taskBusy || !r.assignedTechnicianSubjectId}
              onClick={() => {
                setErrorMsg(null);
                setResultTask(r);
                setTaskSucceeded("true");
                setTaskVersion(r.installedVersion ?? "");
                setTaskNotes("");
                setTaskFailureReason("");
              }}
            >
              <CheckCircle2 className="size-3" aria-hidden="true" />
              <span>Record Result</span>
            </Button>
          ) : null}
          {r.status === "ACTIVATION_PENDING" ? (
            <Button
              type="button"
              size="xs"
              disabled={taskBusy}
              onClick={() => {
                setErrorMsg(null);
                setActivationTask(r);
                setActivationStatus("ACTIVATED");
                setActivationNotes("");
              }}
            >
              <KeyRound className="size-3" aria-hidden="true" />
              <span>Record Activation</span>
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  const columns: readonly DataTableColumn<SoftwareInstallation>[] = [
    {
      key: "asset",
      header: "Hardware Asset",
      cell: (r) => (
        <div>
          <p className="text-xs font-medium tabular-nums">{r.assetTag}</p>
          <p className="text-xs text-muted-foreground">{r.assetName}</p>
        </div>
      ),
    },
    {
      key: "product",
      header: "Installed Software",
      cell: (r) => (
        <div>
          <p className="font-medium">{r.productName}</p>
          <p className="text-xs text-muted-foreground">
            {r.publisher} {r.installedVersion ? `· v${r.installedVersion}` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "compliance",
      header: "Compliance",
      cell: (r) => (
        <div className="space-y-0.5">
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
          {r.licenseCode ? (
            <p className="font-mono text-[11px] text-muted-foreground">
              Seat: {r.licenseCode}
            </p>
          ) : null}
          {!r.licenseCode && r.notes ? (
            <p className="max-w-xs text-[11px] text-muted-foreground">
              {r.notes}
            </p>
          ) : null}
        </div>
      ),
    },
    {
      key: "actions",
      header: "Action",
      cell: (r) =>
        canManageInstalls && r.status === "INSTALLED" ? (
          <ConfirmationDialog
            title={`Mark ${r.productName} removed from ${r.assetTag}?`}
            description="Sets installation status to REMOVED and preserves technical service history."
            confirmLabel="Remove"
            destructive
            onConfirm={() => void handleRemove(r)}
            trigger={
              <Button type="button" size="xs" variant="outline">
                <Trash2 className="size-3" aria-hidden="true" />
                <span>Remove</span>
              </Button>
            }
          />
        ) : (
          <StatusBadge label={r.status} tone="neutral" />
        ),
    },
  ];

  return (
    <div className="space-y-6">
      {errorMsg ? (
        <FeedbackBanner
          tone="destructive"
          title="Software installation notice"
          description={errorMsg}
        />
      ) : null}

      {canManageInstalls ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <KeyRound className="size-4 text-[#04264A]" aria-hidden="true" />
              <span>Assigned Software Request Tasks ({assignedTasks.length})</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <DataTable
              columns={taskColumns}
              data={assignedTasks}
              rowKey={(r) => String(r.id)}
              isLoading={assignedTasksQuery.isLoading}
              errorMessage={
                assignedTasksQuery.isError
                  ? formatQueryError(assignedTasksQuery.error)
                  : null
              }
              onRetry={() => void assignedTasksQuery.refetch()}
              emptyTitle="No assigned software request tasks"
              emptyDescription="Software installation and activation tasks assigned to you appear here."
            />
          </CardContent>
        </Card>
      ) : null}

      {canManageInstalls ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Laptop className="size-4 text-primary" aria-hidden="true" />
              <span>Record Software Installation on Hardware</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleInstall} className="grid gap-3 md:grid-cols-3">
              <FormField htmlFor="tech-asset" label="Hardware Asset" required>
                <Select value={assetId} onValueChange={(v) => v && setAssetId(v)}>
                  <SelectTrigger id="tech-asset">
                    <SelectValue placeholder="Select asset">
                      {(val) => {
                        const found = eligibleAssets.find(
                          (a) => String(a.id) === String(val),
                        );
                        return found ? `${found.assetTag} — ${found.name}` : "Select asset";
                      }}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {eligibleAssets.map((a) => (
                      <SelectItem key={a.id} value={String(a.id)}>
                        {a.assetTag} — {a.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
              <FormField htmlFor="tech-prod" label="Software Product" required>
                <Select value={productId} onValueChange={(v) => v && setProductId(v)}>
                  <SelectTrigger id="tech-prod">
                    <SelectValue placeholder="Select software">
                      {(val) => {
                        const found = products.find(
                          (p) => String(p.id) === String(val),
                        );
                        return found ? `${found.productCode} — ${found.name}` : "Select software";
                      }}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {products.map((p) => (
                      <SelectItem key={p.id} value={String(p.id)}>
                        {p.productCode} — {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
              <FormField htmlFor="tech-ver" label="Installed Version">
                <Input
                  id="tech-ver"
                  value={version}
                  onChange={(e) => setVersion(e.target.value)}
                  placeholder="24H2 / 26.01"
                />
              </FormField>
              <FormField htmlFor="tech-notes" label="Work Order / Imaging Note" className="md:col-span-2">
                <Input
                  id="tech-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="OS re-image or approved software setup ticket note"
                />
              </FormField>
              <div className="flex items-end">
                <Button type="submit" disabled={saving} className="w-full">
                  <Plus className="size-4" aria-hidden="true" />
                  <span>{saving ? "Saving..." : "Record Installation"}</span>
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="text-base">
            Hardware Software Installations
          </CardTitle>
          <Select
            value={complianceFilter}
            onValueChange={(v) => {
              if (v) {
                setComplianceFilter(v as "ALL" | InstallationComplianceStatus);
                pag.setPage(0);
              }
            }}
          >
            <SelectTrigger className="w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All States</SelectItem>
              <SelectItem value="COMPLIANT">COMPLIANT</SelectItem>
              <SelectItem value="REVIEW_REQUIRED">REVIEW_REQUIRED</SelectItem>
              <SelectItem value="NON_COMPLIANT">NON_COMPLIANT</SelectItem>
              <SelectItem value="REMOVED">REMOVED</SelectItem>
            </SelectContent>
          </Select>
        </CardHeader>
        <CardContent className="space-y-4">
          <DataTable
            columns={columns}
            data={installationsQuery.data?.content ?? []}
            rowKey={(r) => String(r.id)}
            isLoading={installationsQuery.isLoading}
            errorMessage={
              installationsQuery.isError
                ? formatQueryError(installationsQuery.error)
                : null
            }
            emptyTitle="No installations tracked"
            emptyDescription="Installations logged by IT technicians will appear here."
          />
          <Pagination
            page={pag.page}
            pageSize={pag.size}
            totalPages={installationsQuery.data?.totalPages ?? 0}
            totalElements={installationsQuery.data?.totalElements ?? 0}
            onPageChange={pag.setPage}
            onPageSizeChange={pag.setSize}
            itemLabel="installations"
          />
        </CardContent>
      </Card>

      <Dialog
        open={Boolean(resultTask)}
        onOpenChange={(open) => !open && setResultTask(null)}
      >
        <DialogContent className="w-[calc(100vw-2rem)] overflow-x-hidden rounded-3xl sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              Record Result — {resultTask?.requestNumber}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleRecordTaskResult} className="space-y-4">
            <FormField htmlFor="sw-task-outcome" label="Outcome" required>
              <Select
                value={taskSucceeded}
                onValueChange={(v) =>
                  v && setTaskSucceeded(v as "true" | "false")
                }
              >
                <SelectTrigger id="sw-task-outcome">
                  <SelectValue>
                    {(val) =>
                      val === "false"
                        ? "Installation Failed"
                        : "Installation Succeeded"
                    }
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="true">Installation Succeeded</SelectItem>
                  <SelectItem value="false">Installation Failed</SelectItem>
                </SelectContent>
              </Select>
            </FormField>
            {taskSucceeded === "true" ? (
              <FormField
                htmlFor="sw-task-version"
                label="Installed Version"
              >
                <Input
                  id="sw-task-version"
                  value={taskVersion}
                  onChange={(e) => setTaskVersion(e.target.value)}
                  placeholder="24H2 / 26.01"
                />
              </FormField>
            ) : (
              <FormField
                htmlFor="sw-task-fail"
                label="Failure Reason"
                required
              >
                <Textarea
                  id="sw-task-fail"
                  rows={2}
                  value={taskFailureReason}
                  onChange={(e) => setTaskFailureReason(e.target.value)}
                  placeholder="Describe why installation failed..."
                />
              </FormField>
            )}
            <FormField htmlFor="sw-task-notes" label="Notes">
              <Textarea
                id="sw-task-notes"
                rows={2}
                value={taskNotes}
                onChange={(e) => setTaskNotes(e.target.value)}
                placeholder="Optional installation remarks"
              />
            </FormField>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setResultTask(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={taskBusy}>
                {taskBusy ? "Saving..." : "Submit Result"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(activationTask)}
        onOpenChange={(open) => !open && setActivationTask(null)}
      >
        <DialogContent className="w-[calc(100vw-2rem)] overflow-x-hidden rounded-3xl sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              Record Activation — {activationTask?.requestNumber}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleRecordActivation} className="space-y-4">
            <FormField
              htmlFor="sw-activation-status"
              label="Activation Result"
              required
            >
              <Select
                value={activationStatus}
                onValueChange={(v) =>
                  v && setActivationStatus(v as LicenseActivationStatus)
                }
              >
                <SelectTrigger id="sw-activation-status">
                  <SelectValue>
                    {(val) =>
                      typeof val === "string"
                        ? val.replaceAll("_", " ")
                        : "Select result"
                    }
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ACTIVATED">ACTIVATED</SelectItem>
                  <SelectItem value="ACTIVATION_FAILED">
                    ACTIVATION FAILED
                  </SelectItem>
                  <SelectItem value="NOT_REQUIRED">NOT REQUIRED</SelectItem>
                </SelectContent>
              </Select>
            </FormField>
            <FormField htmlFor="sw-activation-notes" label="Notes">
              <Textarea
                id="sw-activation-notes"
                rows={2}
                value={activationNotes}
                onChange={(e) => setActivationNotes(e.target.value)}
                placeholder="Optional activation remarks (do not paste raw license keys)"
              />
            </FormField>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setActivationTask(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={taskBusy}>
                {taskBusy ? "Saving..." : "Save Activation"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

