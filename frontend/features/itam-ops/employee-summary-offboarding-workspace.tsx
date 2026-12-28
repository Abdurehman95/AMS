"use client";

import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  ClipboardCheck,
  ShieldAlert,
  UserCheck,
} from "lucide-react";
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
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { AssetCondition } from "@/entities/asset/model/asset.types";
import type {
  OffboardingChecklist,
  OffboardingChecklistItem,
  OffboardingItemStatus,
} from "@/entities/itam-ops/model/itam-ops.types";
import { useAuth } from "@/features/authentication/hooks/use-auth";
import { hasUserPermission } from "@/features/authentication/utils/roles";
import { resolveErrorMessage } from "@/features/dashboards/shared/format-error";
import { assetServiceClient } from "@/services/asset-service";
import { itamOpsServiceClient } from "@/services/itam-ops-service";
import {
  DataTable,
  type DataTableColumn,
} from "@/shared/components/data-display/data-table";
import { StatusBadge } from "@/shared/components/data-display/status-badge";
import { FeedbackBanner } from "@/shared/components/feedback/feedback-banner";
import { FormField } from "@/shared/components/forms/form-field";
import { Pagination, usePagination } from "@/shared/components/pagination";
import { useToast } from "@/shared/providers/ToastProvider";

interface EmployeeSummaryOffboardingWorkspaceProps {
  mode: "officer" | "custodian" | "manager" | "auditor" | "admin";
  defaultTab?: "summary" | "offboarding";
}

export function EmployeeSummaryOffboardingWorkspace({
  mode,
  defaultTab = "summary",
}: EmployeeSummaryOffboardingWorkspaceProps) {
  const { user } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();

  const canManageOffboarding =
    mode === "officer" && hasUserPermission(user, "OFFBOARDING_MANAGE");
  const canApproveException =
    mode === "manager" &&
    hasUserPermission(user, "OFFBOARDING_EXCEPTION_APPROVE");

  const [selectedSubjectId, setSelectedSubjectId] = useState("");
  const [initSubjectId, setInitSubjectId] = useState("");
  const [initNotes, setInitNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [resolveModal, setResolveModal] = useState<{
    checklistId: number;
    item: OffboardingChecklistItem;
  } | null>(null);
  const [actionStatus, setActionStatus] =
    useState<OffboardingItemStatus>("RETURNED");
  const [condition, setCondition] = useState<AssetCondition>("GOOD");
  const [returnedQuantity, setReturnedQuantity] = useState("1");
  const [exceptionReason, setExceptionReason] = useState("");
  const [evidenceReference, setEvidenceReference] = useState("");
  const [resolveNotes, setResolveNotes] = useState("");

  const [approveModal, setApproveModal] = useState<{
    checklistId: number;
    item: OffboardingChecklistItem;
  } | null>(null);
  const [approveRemarks, setApproveRemarks] = useState("");

  const [feedback, setFeedback] = useState<{
    tone: "success" | "destructive";
    title: string;
    message: string;
  } | null>(null);

  const offboardingPagination = usePagination(10);

  const custodiansQuery = useQuery({
    queryKey: ["itam-ops", "custodians-for-summary"],
    enabled: mode !== "custodian",
    queryFn: async () => {
      const res = await assetServiceClient.listCustodians({
        page: 0,
        size: 100,
      });
      return res.data;
    },
  });

  const summaryQuery = useQuery({
    queryKey: [
      "itam-ops",
      "employee-asset-summary",
      mode === "custodian" ? "me" : selectedSubjectId,
    ],
    enabled: mode === "custodian" || Boolean(selectedSubjectId),
    queryFn: async () => {
      const res =
        mode === "custodian"
          ? await itamOpsServiceClient.getMyAssetSummary()
          : await itamOpsServiceClient.getEmployeeAssetSummary(
              selectedSubjectId,
            );
      return res.data;
    },
  });

  const checklistsQuery = useQuery({
    queryKey: [
      "itam-ops",
      "offboarding-checklists",
      {
        page: offboardingPagination.page,
        pageSize: offboardingPagination.size,
      },
    ],
    queryFn: async () => {
      const res = await itamOpsServiceClient.listOffboardingChecklists({
        page: offboardingPagination.page,
        size: offboardingPagination.size,
      });
      return res.data;
    },
  });

  const invalidateAll = async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ["itam-ops", "offboarding-checklists"],
      }),
      queryClient.invalidateQueries({
        queryKey: ["itam-ops", "employee-asset-summary"],
      }),
    ]);
  };

  const handleInitiate = async (e: FormEvent) => {
    e.preventDefault();
    if (!canManageOffboarding || !initSubjectId) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await itamOpsServiceClient.initiateOffboarding({
        employeeSubjectId: initSubjectId,
        notes: initNotes.trim() || undefined,
      });
      notify({
        tone: "success",
        title: "Offboarding checklist generated",
        description: `${res.data.checklistReference} created with ${res.data.totalItems} assigned item(s).`,
      });
      setInitNotes("");
      await invalidateAll();
    } catch (err) {
      setFeedback({
        tone: "destructive",
        title: "Checklist creation failed",
        message: resolveErrorMessage(err),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleResolveItem = async () => {
    if (!resolveModal) return;
    setSubmitting(true);
    try {
      await itamOpsServiceClient.resolveOffboardingItem(
        resolveModal.checklistId,
        resolveModal.item.id,
        {
          actionStatus,
          condition:
            resolveModal.item.resourceType === "HARDWARE_ASSET" ||
            actionStatus === "DAMAGED"
              ? condition
              : undefined,
          returnedQuantity:
            resolveModal.item.resourceType === "ACCESSORY" &&
            actionStatus === "RETURNED"
              ? Number(returnedQuantity)
              : undefined,
          exceptionReason: exceptionReason.trim() || undefined,
          evidenceReference: evidenceReference.trim() || undefined,
          notes: resolveNotes.trim() || undefined,
        },
      );
      notify({
        tone: "success",
        title: "Return checklist item updated",
        description: `${resolveModal.item.resourceIdentifier} marked ${actionStatus}.`,
      });
      setResolveModal(null);
      await invalidateAll();
    } catch (err) {
      notify({
        tone: "destructive",
        title: "Resolution failed",
        description: resolveErrorMessage(err),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleApproveException = async () => {
    if (!approveModal || !approveRemarks.trim()) {
      notify({
        tone: "destructive",
        title: "Remarks required",
        description: "Provide authorization remarks for the exception.",
      });
      return;
    }
    setSubmitting(true);
    try {
      await itamOpsServiceClient.approveOffboardingException(
        approveModal.checklistId,
        approveModal.item.id,
        approveRemarks.trim(),
      );
      notify({
        tone: "success",
        title: "Exception authorized",
        description: `${approveModal.item.resourceIdentifier} approved for closure.`,
      });
      setApproveModal(null);
      setApproveRemarks("");
      await invalidateAll();
    } catch (err) {
      notify({
        tone: "destructive",
        title: "Approval failed",
        description: resolveErrorMessage(err),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCloseChecklist = async (checklist: OffboardingChecklist) => {
    setSubmitting(true);
    try {
      const res = await itamOpsServiceClient.closeOffboardingChecklist(checklist.id);
      notify({
        tone: "success",
        title: "Offboarding checklist closed",
        description: res.data.deactivationTaskReference
          ? `${checklist.checklistReference} closed. Account deactivation task ${res.data.deactivationTaskReference} generated for System Administrator.`
          : `${checklist.checklistReference} closed. Account deactivation awaits System Administrator.`,
      });
      await invalidateAll();
    } catch (err) {
      notify({
        tone: "destructive",
        title: "Cannot close checklist",
        description: resolveErrorMessage(err),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const summary = summaryQuery.data;

  return (
    <div className="space-y-6">
      {feedback ? (
        <FeedbackBanner
          tone={feedback.tone}
          title={feedback.title}
          description={feedback.message}
        />
      ) : null}

      <Tabs defaultValue={defaultTab} className="space-y-4">
        <TabsList>
          <TabsTrigger value="summary">
            {mode === "custodian"
              ? "My Consolidated Asset Summary"
              : "Employee Asset Summary"}
          </TabsTrigger>
          <TabsTrigger value="offboarding">
            {mode === "custodian"
              ? "My Return Checklist"
              : `Offboarding Return Checklists (${checklistsQuery.data?.totalElements ?? 0})`}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="summary" className="space-y-6">
          {mode !== "custodian" ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <UserCheck className="size-4 text-[#04264A]" />
                  <span>Inspect Employee Holdings</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <FormField label="Select Custodian / Employee">
                  <Select
                    value={selectedSubjectId}
                    onValueChange={(v) => setSelectedSubjectId(v ?? "")}
                  >
                    <SelectTrigger className="max-w-lg">
                      <SelectValue placeholder="Choose custodian to inspect summary" />
                    </SelectTrigger>
                    <SelectContent>
                      {(custodiansQuery.data?.content ?? []).map((c) => (
                        <SelectItem
                          key={c.keycloakUserId}
                          value={c.keycloakUserId}
                        >
                          {c.fullName} ({c.employeeCode}) —{" "}
                          {c.departmentName ?? "No dept"}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>
              </CardContent>
            </Card>
          ) : null}

          {summaryQuery.isLoading ? (
            <p className="text-sm text-muted-foreground">
              Loading consolidated employee summary...
            </p>
          ) : summaryQuery.isError ? (
            <FeedbackBanner
              tone="destructive"
              title="Unable to load asset summary"
              description={resolveErrorMessage(summaryQuery.error)}
            />
          ) : summary ? (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Card>
                  <CardHeader className="pb-2">
                    <CardDescription>Employee</CardDescription>
                    <CardTitle className="text-base">{summary.fullName}</CardTitle>
                  </CardHeader>
                  <CardContent className="text-xs text-muted-foreground">
                    {summary.departmentName ?? "Unassigned"} ·{" "}
                    {summary.employeeCode ?? summary.keycloakUserId}
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardDescription>Active Hardware</CardDescription>
                    <CardTitle className="text-2xl text-[#04264A]">
                      {summary.activeHardwareAssignments.length}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="text-xs text-muted-foreground">
                    Historical returned: {summary.historicalAssignments.length}
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardDescription>Software Seats</CardDescription>
                    <CardTitle className="text-2xl text-[#04264A]">
                      {summary.activeLicenseAllocations.length}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="text-xs text-muted-foreground">
                    Released seats: {summary.releasedLicenseAllocations.length}
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardDescription>Issued Accessories</CardDescription>
                    <CardTitle className="text-2xl text-[#F58220]">
                      {summary.assignedAccessories.reduce(
                        (acc, item) => acc + item.netQuantity,
                        0,
                      )}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="text-xs text-muted-foreground">
                    Across {summary.assignedAccessories.length} item SKU(s)
                  </CardContent>
                </Card>
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">
                      Current Hardware Holdings
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {summary.activeHardwareAssignments.length === 0 ? (
                      <p className="text-sm text-muted-foreground">
                        No active or pending hardware assignments.
                      </p>
                    ) : (
                      <ul className="divide-y divide-[#DCE2EA] text-sm">
                        {summary.activeHardwareAssignments.map((a) => (
                          <li
                            key={a.id}
                            className="flex items-center justify-between py-2.5"
                          >
                            <div>
                              <p className="font-semibold text-[#252B35]">
                                {a.assetTag} — {a.assetName}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {a.departmentCode} · Assigned{" "}
                                {new Date(a.assignedAt).toLocaleDateString()}
                              </p>
                            </div>
                            <StatusBadge
                              tone={
                                a.status === "ACTIVE" ? "success" : "warning"
                              }
                              label={a.status}
                            />
                          </li>
                        ))}
                      </ul>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">
                      Current Software Seats & Accessories
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {summary.activeLicenseAllocations.length === 0 &&
                    summary.assignedAccessories.length === 0 ? (
                      <p className="text-sm text-muted-foreground">
                        No active software seats or accessory holdings.
                      </p>
                    ) : (
                      <ul className="divide-y divide-[#DCE2EA] text-sm">
                        {summary.activeLicenseAllocations.map((la) => (
                          <li
                            key={`lic-${la.id}`}
                            className="flex items-center justify-between py-2"
                          >
                            <div>
                              <p className="font-semibold text-[#252B35]">
                                {la.productName}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {la.licenseCode}
                              </p>
                            </div>
                            <StatusBadge tone="info" label="LICENSE" />
                          </li>
                        ))}
                        {summary.assignedAccessories.map((acc) => (
                          <li
                            key={`acc-${acc.inventoryItemId}`}
                            className="flex items-center justify-between py-2"
                          >
                            <div>
                              <p className="font-semibold text-[#252B35]">
                                {acc.name}
                              </p>
                              <p className="font-mono text-xs text-muted-foreground">
                                {acc.sku}
                              </p>
                            </div>
                            <span className="font-semibold text-[#04264A]">
                              {acc.netQuantity} {acc.unitOfMeasure}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>
          ) : null}
        </TabsContent>

        <TabsContent value="offboarding" className="space-y-6">
          {canManageOffboarding ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <ClipboardCheck className="size-4 text-[#04264A]" />
                  <span>Initiate Employee Offboarding Return Checklist</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={handleInitiate}
                  className="grid items-end gap-4 sm:grid-cols-12"
                >
                  <div className="sm:col-span-5">
                    <FormField label="Employee / Custodian" required>
                      <Select
                        value={initSubjectId}
                        onValueChange={(v) => setInitSubjectId(v ?? "")}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select employee" />
                        </SelectTrigger>
                        <SelectContent>
                          {(custodiansQuery.data?.content ?? []).map((c) => (
                            <SelectItem
                              key={c.keycloakUserId}
                              value={c.keycloakUserId}
                            >
                              {c.fullName} ({c.employeeCode})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormField>
                  </div>
                  <div className="sm:col-span-5">
                    <FormField label="Return / Offboarding Notes">
                      <Input
                        value={initNotes}
                        onChange={(e) => setInitNotes(e.target.value)}
                        placeholder="e.g. Department exit or resignation"
                      />
                    </FormField>
                  </div>
                  <div className="sm:col-span-2">
                    <Button
                      type="submit"
                      className="w-full"
                      disabled={submitting || !initSubjectId}
                    >
                      Initiate
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          ) : null}

          <div className="space-y-4">
            {(checklistsQuery.data?.content ?? []).map((cl) => {
              const itemColumns: DataTableColumn<OffboardingChecklistItem>[] = [
                {
                  key: "resource",
                  header: "Resource",
                  cell: (row) => (
                    <div>
                      <p className="font-semibold text-[#252B35]">
                        {row.resourceName}
                      </p>
                      <p className="font-mono text-xs text-[#04264A]">
                        {row.resourceIdentifier} · {row.resourceType}
                      </p>
                    </div>
                  ),
                },
                {
                  key: "qty",
                  header: "Expected / Returned",
                  cell: (row) => (
                    <span className="text-xs font-medium">
                      {row.returnedQuantity} / {row.expectedQuantity}
                    </span>
                  ),
                },
                {
                  key: "status",
                  header: "Return State",
                  cell: (row) => (
                    <div className="space-y-1">
                      <StatusBadge
                        tone={
                          row.status === "RETURNED" ||
                          row.status === "RELEASED" ||
                          row.status === "EXCEPTION_APPROVED"
                            ? "success"
                            : row.status === "PENDING"
                              ? "info"
                              : "warning"
                        }
                        label={row.status}
                      />
                      {row.exceptionReason ? (
                        <p className="text-xs text-muted-foreground">
                          {row.exceptionReason}
                        </p>
                      ) : null}
                    </div>
                  ),
                },
                ...(canManageOffboarding || canApproveException
                  ? [
                      {
                        key: "actions",
                        header: "Action",
                        cell: (row: OffboardingChecklistItem) => (
                          <div className="flex flex-wrap gap-1.5">
                            {canManageOffboarding &&
                            cl.status !== "CLOSED" &&
                            row.status !== "RETURNED" &&
                            row.status !== "RELEASED" &&
                            row.status !== "EXCEPTION_APPROVED" ? (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setResolveModal({
                                    checklistId: cl.id,
                                    item: row,
                                  });
                                  setActionStatus(
                                    row.resourceType === "SOFTWARE_LICENSE"
                                      ? "RELEASED"
                                      : "RETURNED",
                                  );
                                  setReturnedQuantity(
                                    String(row.expectedQuantity),
                                  );
                                  setExceptionReason("");
                                  setEvidenceReference("");
                                  setResolveNotes("");
                                }}
                              >
                                Process Return
                              </Button>
                            ) : null}
                            {canApproveException &&
                            cl.status !== "CLOSED" &&
                            (row.status === "MISSING" ||
                              row.status === "DAMAGED" ||
                              row.status === "DISPUTED") ? (
                              <Button
                                type="button"
                                size="sm"
                                onClick={() =>
                                  setApproveModal({
                                    checklistId: cl.id,
                                    item: row,
                                  })
                                }
                              >
                                <ShieldAlert className="mr-1 size-3.5" />
                                Approve Exception
                              </Button>
                            ) : null}
                          </div>
                        ),
                      },
                    ]
                  : []),
              ];

              return (
                <Card key={cl.id}>
                  <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <CardTitle className="flex flex-wrap items-center gap-2 text-base">
                        <span>{cl.checklistReference}</span>
                        <StatusBadge
                          tone={cl.status === "CLOSED" ? "success" : "warning"}
                          label={cl.status}
                        />
                        {cl.deactivationTaskStatus ? (
                          <StatusBadge
                            tone={
                              cl.deactivationTaskStatus === "COMPLETED"
                                ? "success"
                                : cl.deactivationTaskStatus === "FAILED"
                                  ? "danger"
                                  : "warning"
                            }
                            label={`Account: ${cl.deactivationTaskStatus.replaceAll("_", " ")}`}
                          />
                        ) : null}
                      </CardTitle>
                      {cl.deactivationTaskReference ? (
                        <p className="mt-1 text-xs text-muted-foreground">
                          Deactivation Task:{" "}
                          <span className="font-mono font-medium">
                            {cl.deactivationTaskReference}
                          </span>
                          {cl.deactivationTaskStatus === "PENDING_DEACTIVATION"
                            ? " — Awaiting System Administrator"
                            : cl.deactivationTaskStatus === "COMPLETED" && cl.deactivationCompletedAt
                              ? ` — Deactivated ${new Date(cl.deactivationCompletedAt).toLocaleString()}`
                              : ""}
                        </p>
                      ) : null}
                    </div>
                    {canManageOffboarding && cl.status !== "CLOSED" ? (
                      <Button
                        type="button"
                        size="sm"
                        disabled={submitting || cl.outstandingItems > 0}
                        onClick={() => void handleCloseChecklist(cl)}
                      >
                        <CheckCircle2 className="mr-1.5 size-4" />
                        Close Checklist
                      </Button>
                    ) : null}
                  </CardHeader>
                  <CardContent>
                    <DataTable
                      columns={itemColumns}
                      data={cl.items}
                      rowKey={(row) => String(row.id)}
                      emptyTitle="No active holdings recorded in this checklist"
                      emptyDescription="All resources were cleared."
                    />
                  </CardContent>
                </Card>
              );
            })}

            {!checklistsQuery.isLoading &&
            (checklistsQuery.data?.content ?? []).length === 0 ? (
              <Card>
                <CardContent className="py-8 text-center text-sm text-muted-foreground">
                  No offboarding return checklists found.
                </CardContent>
              </Card>
            ) : null}

            <Pagination
              page={offboardingPagination.page}
              pageSize={offboardingPagination.size}
              totalPages={checklistsQuery.data?.totalPages ?? 0}
              totalElements={checklistsQuery.data?.totalElements ?? 0}
              onPageChange={offboardingPagination.setPage}
              onPageSizeChange={offboardingPagination.setSize}
              itemLabel="checklists"
              isLoading={checklistsQuery.isFetching}
            />
          </div>
        </TabsContent>
      </Tabs>

      <Dialog
        open={Boolean(resolveModal)}
        onOpenChange={(open) => !open && setResolveModal(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Process Offboarding Item</DialogTitle>
            <DialogDescription>
              {resolveModal
                ? `${resolveModal.item.resourceIdentifier} — ${resolveModal.item.resourceName}`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <FormField label="Resolution Outcome" required>
              <Select
                value={actionStatus}
                onValueChange={(v) =>
                  setActionStatus((v as OffboardingItemStatus) ?? "RETURNED")
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {resolveModal?.item.resourceType === "SOFTWARE_LICENSE" ? (
                    <SelectItem value="RELEASED">
                      RELEASED (Deallocate License Seat)
                    </SelectItem>
                  ) : (
                    <SelectItem value="RETURNED">
                      RETURNED (Checked In)
                    </SelectItem>
                  )}
                  <SelectItem value="MISSING">MISSING (Exception)</SelectItem>
                  <SelectItem value="DAMAGED">DAMAGED (Exception)</SelectItem>
                  <SelectItem value="DISPUTED">DISPUTED (Exception)</SelectItem>
                </SelectContent>
              </Select>
            </FormField>

            {resolveModal?.item.resourceType === "HARDWARE_ASSET" ||
            actionStatus === "DAMAGED" ? (
              <FormField label="Inspected Condition">
                <Select
                  value={condition}
                  onValueChange={(v) =>
                    setCondition((v as AssetCondition) ?? "GOOD")
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="NEW">NEW</SelectItem>
                    <SelectItem value="GOOD">GOOD</SelectItem>
                    <SelectItem value="FAIR">FAIR</SelectItem>
                    <SelectItem value="POOR">POOR</SelectItem>
                    <SelectItem value="DAMAGED">DAMAGED</SelectItem>
                  </SelectContent>
                </Select>
              </FormField>
            ) : null}

            {resolveModal?.item.resourceType === "ACCESSORY" &&
            actionStatus === "RETURNED" ? (
              <FormField label="Returned Quantity" required>
                <Input
                  type="number"
                  min={1}
                  max={resolveModal.item.expectedQuantity}
                  value={returnedQuantity}
                  onChange={(e) => setReturnedQuantity(e.target.value)}
                />
              </FormField>
            ) : null}

            {actionStatus === "MISSING" ||
            actionStatus === "DAMAGED" ||
            actionStatus === "DISPUTED" ? (
              <>
                <FormField label="Exception Reason" required>
                  <Input
                    value={exceptionReason}
                    onChange={(e) => setExceptionReason(e.target.value)}
                    placeholder="Document why item is missing, damaged, or disputed"
                  />
                </FormField>
                <FormField label="Evidence / Incident Reference">
                  <Input
                    value={evidenceReference}
                    onChange={(e) => setEvidenceReference(e.target.value)}
                    placeholder="Optional report or document ID"
                  />
                </FormField>
              </>
            ) : null}

            <FormField label="Notes">
              <Input
                value={resolveNotes}
                onChange={(e) => setResolveNotes(e.target.value)}
                placeholder="Handover notes"
              />
            </FormField>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setResolveModal(null)}>
              Cancel
            </Button>
            <Button
              disabled={submitting}
              onClick={() => void handleResolveItem()}
            >
              {submitting ? "Updating..." : "Save Resolution"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(approveModal)}
        onOpenChange={(open) => !open && setApproveModal(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Authorize Offboarding Exception</DialogTitle>
            <DialogDescription>
              {approveModal
                ? `${approveModal.item.resourceIdentifier}: ${approveModal.item.exceptionReason ?? ""}`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <FormField label="Manager Authorization Remarks" required>
            <Input
              value={approveRemarks}
              onChange={(e) => setApproveRemarks(e.target.value)}
              placeholder="Approve write-off or follow-up settlement"
            />
          </FormField>
          <DialogFooter>
            <Button variant="outline" onClick={() => setApproveModal(null)}>
              Cancel
            </Button>
            <Button
              disabled={submitting}
              onClick={() => void handleApproveException()}
            >
              {submitting ? "Approving..." : "Approve Exception"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
