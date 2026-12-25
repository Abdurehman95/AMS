"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  PackageCheck,
  Plus,
  RefreshCw,
  Send,
  Trash2,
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
import type {
  KitAvailability,
  KitItemInput,
  KitItemType,
  OnboardingKit,
  OnboardingKitIssue,
} from "@/entities/itam-ops/model/itam-ops.types";
import { useAuth } from "@/features/authentication/hooks/use-auth";
import { hasUserPermission } from "@/features/authentication/utils/roles";
import { resolveErrorMessage } from "@/features/dashboards/shared/format-error";
import { HardwareModelPicker } from "@/features/itam-ops/hardware-model-picker";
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
import { useDepartmentsQuery } from "@/shared/hooks/use-dashboard-queries";
import { useToast } from "@/shared/providers/ToastProvider";

interface OnboardingKitsWorkspaceProps {
  readOnly?: boolean;
  custodianOnly?: boolean;
}

export function OnboardingKitsWorkspace({
  readOnly = false,
  custodianOnly = false,
}: OnboardingKitsWorkspaceProps) {
  const { user } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();

  const canManage =
    !readOnly && !custodianOnly && hasUserPermission(user, "KIT_MANAGE");
  const canIssue =
    !readOnly && !custodianOnly && hasUserPermission(user, "KIT_ISSUE");
  const canReadModels =
    canManage && hasUserPermission(user, "HARDWARE_MODEL_READ");
  const canReadInventory =
    canManage && hasUserPermission(user, "INVENTORY_READ");

  const kitsPagination = usePagination(10);
  const issuesPagination = usePagination(10);

  const [kitCode, setKitCode] = useState("");
  const [kitName, setKitName] = useState("");
  const [kitDesc, setKitDesc] = useState("");
  const [draftItems, setDraftItems] = useState<KitItemInput[]>([
    { itemType: "HARDWARE_MODEL", quantity: 1 },
  ]);

  const [issueModalKit, setIssueModalKit] = useState<OnboardingKit | null>(null);
  const [availability, setAvailability] = useState<KitAvailability | null>(
    null,
  );
  const [loadingAvail, setLoadingAvail] = useState(false);
  const [issueDeptId, setIssueDeptId] = useState("");
  const [issueEmpSubject, setIssueEmpSubject] = useState("");
  const [selectedAssetByModel, setSelectedAssetByModel] = useState<
    Record<number, string>
  >({});
  const [allowPartial, setAllowPartial] = useState(false);
  const [issueNotes, setIssueNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: "success" | "destructive";
    title: string;
    message: string;
  } | null>(null);

  const kitsQuery = useQuery({
    queryKey: [
      "itam-ops",
      "onboarding-kits",
      { page: kitsPagination.page, pageSize: kitsPagination.size },
    ],
    enabled: !custodianOnly,
    queryFn: async () => {
      const res = await itamOpsServiceClient.listOnboardingKits({
        page: kitsPagination.page,
        size: kitsPagination.size,
      });
      return res.data;
    },
  });

  const issuesQuery = useQuery({
    queryKey: [
      "itam-ops",
      "onboarding-kit-issues",
      { page: issuesPagination.page, pageSize: issuesPagination.size },
    ],
    queryFn: async () => {
      const res = await itamOpsServiceClient.listOnboardingKitIssues({
        page: issuesPagination.page,
        size: issuesPagination.size,
      });
      return res.data;
    },
  });

  const modelsQuery = useQuery({
    queryKey: ["itam-ops", "hardware-models", "kit-builder"],
    enabled: canReadModels,
    queryFn: async () => {
      const res = await itamOpsServiceClient.listHardwareModels({
        page: 0,
        size: 100,
        active: true,
      });
      return res.data;
    },
  });

  const invQuery = useQuery({
    queryKey: ["itam-ops", "inventory-items", "kit-builder"],
    enabled: canReadInventory,
    queryFn: async () => {
      const res = await itamOpsServiceClient.listInventoryItems({
        page: 0,
        size: 100,
        active: true,
      });
      return res.data;
    },
  });

  const activeHardwareModels = (modelsQuery.data?.content ?? []).filter(
    (m) => m.active,
  );
  const activeInventoryItems = (invQuery.data?.content ?? []).filter(
    (inv) => inv.active,
  );

  const deptsQuery = useDepartmentsQuery(
    { page: 0, size: 100, active: true },
    canIssue,
  );
  const custodiansQuery = useQuery({
    queryKey: ["itam-ops", "kit-custodians", issueDeptId],
    enabled: canIssue,
    queryFn: async () => {
      const res = await assetServiceClient.listCustodians({
        departmentId: issueDeptId ? Number(issueDeptId) : undefined,
        active: true,
        page: 0,
        size: 100,
      });
      return res.data;
    },
  });

  const handleCreateKit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canManage) return;
    const validItems = draftItems.filter(
      (i) =>
        (i.itemType === "HARDWARE_MODEL" && i.hardwareModelId) ||
        (i.itemType === "INVENTORY_ITEM" && i.inventoryItemId),
    );
    if (!kitCode.trim() || !kitName.trim() || validItems.length === 0) {
      setFeedback({
        tone: "destructive",
        title: "Invalid kit definition",
        message: "Provide code, name, and at least one configured kit item.",
      });
      return;
    }
    setSubmitting(true);
    setFeedback(null);
    try {
      await itamOpsServiceClient.createOnboardingKit({
        code: kitCode.trim().toUpperCase(),
        name: kitName.trim(),
        description: kitDesc.trim() || undefined,
        items: validItems,
      });
      notify({
        tone: "success",
        title: "Onboarding kit created",
        description: `${kitName} template saved.`,
      });
      setKitCode("");
      setKitName("");
      setKitDesc("");
      setDraftItems([{ itemType: "HARDWARE_MODEL", quantity: 1 }]);
      await queryClient.invalidateQueries({
        queryKey: ["itam-ops", "onboarding-kits"],
      });
    } catch (err) {
      setFeedback({
        tone: "destructive",
        title: "Failed to create kit",
        message: resolveErrorMessage(err),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const openIssueModal = async (kit: OnboardingKit) => {
    setIssueModalKit(kit);
    setAvailability(null);
    setSelectedAssetByModel({});
    setIssueDeptId("");
    setIssueEmpSubject("");
    setAllowPartial(false);
    setIssueNotes("");
    setLoadingAvail(true);
    try {
      const res = await itamOpsServiceClient.checkKitAvailability(kit.id);
      setAvailability(res.data);
    } catch (err) {
      notify({
        tone: "destructive",
        title: "Availability check failed",
        description: resolveErrorMessage(err),
      });
    } finally {
      setLoadingAvail(false);
    }
  };

  const handleConfirmIssue = async () => {
    if (!issueModalKit || !issueDeptId || !issueEmpSubject) {
      notify({
        tone: "destructive",
        title: "Missing assignment details",
        description: "Select a department and active custodian.",
      });
      return;
    }
    setSubmitting(true);
    try {
      const selectedAssets = Object.entries(selectedAssetByModel)
        .filter(([, assetId]) => Boolean(assetId))
        .map(([modelId, assetId]) => ({
          hardwareModelId: Number(modelId),
          assetId: Number(assetId),
        }));

      const idempotencyKey = `kit-${issueModalKit.id}-${issueEmpSubject}-${Date.now()}`;
      const res = await itamOpsServiceClient.issueOnboardingKit(
        issueModalKit.id,
        {
          employeeSubjectId: issueEmpSubject,
          departmentId: Number(issueDeptId),
          idempotencyKey,
          selectedAssets,
          allowPartial,
          notes: issueNotes.trim() || undefined,
        },
      );
      notify({
        tone: "success",
        title: "Onboarding kit issued",
        description: `${res.data.lines.length} resource line(s) issued (${res.data.status}). Pending custodian confirmation for hardware.`,
      });
      setIssueModalKit(null);
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["itam-ops", "onboarding-kit-issues"],
        }),
        queryClient.invalidateQueries({ queryKey: ["itam-ops", "inventory-items"] }),
      ]);
    } catch (err) {
      notify({
        tone: "destructive",
        title: "Kit issue failed",
        description: resolveErrorMessage(err),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const kitColumns: DataTableColumn<OnboardingKit>[] = [
    {
      key: "kit",
      header: "Kit Template",
      cell: (row) => (
        <div>
          <p className="font-semibold text-[#252B35]">{row.name}</p>
          <p className="font-mono text-xs text-[#0756A5]">{row.code}</p>
        </div>
      ),
    },
    {
      key: "items",
      header: "Included Items",
      cell: (row) => (
        <ul className="space-y-0.5 text-xs text-muted-foreground">
          {row.items.map((item) => (
            <li key={item.id}>
              {item.quantity}×{" "}
              {item.hardwareModelName ?? item.inventoryItemName ?? item.itemType}
            </li>
          ))}
        </ul>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (row) => (
        <StatusBadge
          tone={row.active ? "success" : "neutral"}
          label={row.active ? "ACTIVE" : "INACTIVE"}
        />
      ),
    },
    ...(canIssue
      ? [
          {
            key: "actions",
            header: "Actions",
            cell: (row: OnboardingKit) => (
              <Button
                type="button"
                size="sm"
                disabled={!row.active}
                onClick={() => void openIssueModal(row)}
              >
                <Send className="mr-1.5 size-3.5" />
                Check & Issue Kit
              </Button>
            ),
          },
        ]
      : []),
  ];

  const issueColumns: DataTableColumn<OnboardingKitIssue>[] = [
    {
      key: "kit",
      header: "Kit Issued",
      cell: (row) => (
        <div>
          <p className="font-semibold text-[#252B35]">
            {row.kitNameSnapshot}
          </p>
          <p className="font-mono text-xs text-muted-foreground">
            {new Date(row.issuedAt).toLocaleString()}
          </p>
        </div>
      ),
    },
    {
      key: "recipient",
      header: "Custodian & Dept",
      cell: (row) => (
        <div className="text-xs">
          <p className="font-mono text-[#0756A5]">{row.employeeSubjectId}</p>
          <p className="text-muted-foreground">{row.departmentCode}</p>
        </div>
      ),
    },
    {
      key: "lines",
      header: "Issued Resources",
      cell: (row) => (
        <ul className="space-y-0.5 text-xs">
          {row.lines.map((l) => (
            <li key={l.id}>
              {l.quantityIssued}×{" "}
              {l.assetTagSnapshot
                ? `${l.assetTagSnapshot} (Assignment #${l.assignmentId})`
                : `Inventory #${l.inventoryItemId}`}
            </li>
          ))}
        </ul>
      ),
    },
    {
      key: "status",
      header: "Outcome",
      cell: (row) => (
        <StatusBadge
          tone={row.status === "ISSUED" ? "success" : "warning"}
          label={row.status}
        />
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {feedback ? (
        <FeedbackBanner
          tone={feedback.tone}
          title={feedback.title}
          description={feedback.message}
        />
      ) : null}

      <Tabs
        defaultValue={custodianOnly ? "issues" : "templates"}
        className="space-y-4"
      >
        <TabsList>
          {!custodianOnly ? (
            <TabsTrigger value="templates">Kit Templates</TabsTrigger>
          ) : null}
          <TabsTrigger value="issues">
            {custodianOnly ? "My Issued Onboarding Kits" : "Kit Issue History"}
          </TabsTrigger>
        </TabsList>

        {!custodianOnly ? (
          <TabsContent value="templates" className="space-y-6">
            {canManage ? (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <PackageCheck className="size-4 text-[#0756A5]" />
                    <span>Create Onboarding Kit Template</span>
                  </CardTitle>
                  <CardDescription>
                    Bundle reusable hardware models and accessories. Issuing a
                    kit creates individual traceable assignments requiring
                    custodian confirmation.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleCreateKit} className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-3">
                      <FormField label="Kit Code" required>
                        <Input
                          value={kitCode}
                          onChange={(e) => setKitCode(e.target.value)}
                          placeholder="e.g. KIT-DEV-01"
                        />
                      </FormField>
                      <FormField label="Kit Name" required>
                        <Input
                          value={kitName}
                          onChange={(e) => setKitName(e.target.value)}
                          placeholder="e.g. Developer Kit"
                        />
                      </FormField>
                      <FormField label="Description">
                        <Input
                          value={kitDesc}
                          onChange={(e) => setKitDesc(e.target.value)}
                          placeholder="Standard workstation package"
                        />
                      </FormField>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-semibold text-[#252B35]">
                          Kit Items
                        </p>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            setDraftItems((p) => [
                              ...p,
                              { itemType: "INVENTORY_ITEM", quantity: 1 },
                            ])
                          }
                        >
                          <Plus className="mr-1 size-3.5" />
                          Add Item Row
                        </Button>
                      </div>

                      {draftItems.map((item, idx) => (
                        <div
                          key={idx}
                          className="grid items-end gap-3 rounded-lg border border-[#DCE2EA] bg-[#F3F5F8]/60 p-3 sm:grid-cols-12"
                        >
                          <div className="sm:col-span-3">
                            <FormField label="Type">
                              <Select
                                value={item.itemType}
                                onValueChange={(v) => {
                                  const nextType = v as KitItemType;
                                  setDraftItems((prev) =>
                                    prev.map((row, i) =>
                                      i === idx
                                        ? {
                                            itemType: nextType,
                                            quantity: row.quantity,
                                          }
                                        : row,
                                    ),
                                  );
                                  if (
                                    nextType === "HARDWARE_MODEL" &&
                                    canReadModels
                                  ) {
                                    void modelsQuery.refetch();
                                  } else if (
                                    nextType === "INVENTORY_ITEM" &&
                                    canReadInventory
                                  ) {
                                    void invQuery.refetch();
                                  }
                                }}
                              >
                                <SelectTrigger>
                                  <SelectValue>
                                    {(val) =>
                                      val === "INVENTORY_ITEM"
                                        ? "Accessory / Consumable"
                                        : "Hardware Model"
                                    }
                                  </SelectValue>
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="HARDWARE_MODEL">
                                    Hardware Model
                                  </SelectItem>
                                  <SelectItem value="INVENTORY_ITEM">
                                    Accessory / Consumable
                                  </SelectItem>
                                </SelectContent>
                              </Select>
                            </FormField>
                          </div>

                          <div className="sm:col-span-6">
                            {item.itemType === "HARDWARE_MODEL" ? (
                              <FormField label="Hardware Model">
                                <HardwareModelPicker
                                  ariaLabel="Hardware Model"
                                  models={activeHardwareModels}
                                  value={
                                    item.hardwareModelId
                                      ? String(item.hardwareModelId)
                                      : ""
                                  }
                                  isLoading={modelsQuery.isLoading}
                                  isError={modelsQuery.isError}
                                  error={modelsQuery.error}
                                  permissionMissing={!canReadModels}
                                  onRetry={() => void modelsQuery.refetch()}
                                  placeholder="Select model"
                                  onSelect={(chosen) =>
                                    setDraftItems((prev) =>
                                      prev.map((row, i) =>
                                        i === idx
                                          ? {
                                              ...row,
                                              hardwareModelId: chosen?.id,
                                              inventoryItemId: undefined,
                                            }
                                          : row,
                                      ),
                                    )
                                  }
                                />
                              </FormField>
                            ) : (
                              <FormField label="Inventory Item">
                                <Select
                                  value={
                                    item.inventoryItemId
                                      ? String(item.inventoryItemId)
                                      : ""
                                  }
                                  disabled={
                                    !canReadInventory ||
                                    invQuery.isLoading ||
                                    invQuery.isError ||
                                    activeInventoryItems.length === 0
                                  }
                                  onValueChange={(v) =>
                                    setDraftItems((prev) =>
                                      prev.map((row, i) =>
                                        i === idx
                                          ? {
                                              ...row,
                                              inventoryItemId: v
                                                ? Number(v)
                                                : undefined,
                                              hardwareModelId: undefined,
                                            }
                                          : row,
                                      ),
                                    )
                                  }
                                >
                                  <SelectTrigger aria-label="Inventory Item">
                                    <SelectValue
                                      placeholder={
                                        !canReadInventory
                                          ? "Permission required"
                                          : invQuery.isLoading
                                            ? "Loading inventory items..."
                                            : invQuery.isError
                                              ? "Failed to load inventory items"
                                              : activeInventoryItems.length ===
                                                  0
                                                ? "No active inventory items"
                                                : "Select accessory"
                                      }
                                    >
                                      {(val) => {
                                        if (!val) {
                                          if (!canReadInventory) {
                                            return "Permission required";
                                          }
                                          if (invQuery.isLoading) {
                                            return "Loading inventory items...";
                                          }
                                          if (invQuery.isError) {
                                            return "Failed to load inventory items";
                                          }
                                          if (
                                            activeInventoryItems.length === 0
                                          ) {
                                            return "No active inventory items";
                                          }
                                          return "Select accessory";
                                        }
                                        const found = activeInventoryItems.find(
                                          (inv) =>
                                            String(inv.id) === String(val),
                                        );
                                        return found
                                          ? `${found.name} (${found.availableQuantity} avail)`
                                          : "Select accessory";
                                      }}
                                    </SelectValue>
                                  </SelectTrigger>
                                  <SelectContent>
                                    {activeInventoryItems.map((inv) => (
                                      <SelectItem
                                        key={inv.id}
                                        value={String(inv.id)}
                                      >
                                        {inv.name} ({inv.availableQuantity}{" "}
                                        avail)
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                                {!canReadInventory ? (
                                  <p className="mt-1 text-xs text-destructive">
                                    Missing INVENTORY_READ permission to view
                                    accessories and consumables.
                                  </p>
                                ) : invQuery.isError ? (
                                  <div className="mt-1 flex items-center gap-2 text-xs text-destructive">
                                    <span>
                                      {resolveErrorMessage(invQuery.error)}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => void invQuery.refetch()}
                                      className="inline-flex items-center gap-1 font-semibold underline"
                                    >
                                      <RefreshCw className="size-3" />
                                      Retry
                                    </button>
                                  </div>
                                ) : !invQuery.isLoading &&
                                  activeInventoryItems.length === 0 ? (
                                  <p className="mt-1 text-xs text-muted-foreground">
                                    No active accessories or consumables found.
                                    Add stock items in{" "}
                                    <Link
                                      href="/assets/inventory"
                                      className="font-semibold text-[#0756A5] underline"
                                    >
                                      Inventory &amp; Alerts
                                    </Link>
                                    .
                                  </p>
                                ) : null}
                              </FormField>
                            )}
                          </div>

                          <div className="sm:col-span-2">
                            <FormField label="Qty">
                              <Input
                                type="number"
                                min={1}
                                value={item.quantity}
                                onChange={(e) =>
                                  setDraftItems((prev) =>
                                    prev.map((row, i) =>
                                      i === idx
                                        ? {
                                            ...row,
                                            quantity: Math.max(
                                              1,
                                              Number(e.target.value) || 1,
                                            ),
                                          }
                                        : row,
                                    ),
                                  )
                                }
                              />
                            </FormField>
                          </div>

                          <div className="flex justify-end sm:col-span-1">
                            {draftItems.length > 1 ? (
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                onClick={() =>
                                  setDraftItems((prev) =>
                                    prev.filter((_, i) => i !== idx),
                                  )
                                }
                              >
                                <Trash2 className="size-4 text-destructive" />
                              </Button>
                            ) : null}
                          </div>
                        </div>
                      ))}
                    </div>

                    <Button type="submit" disabled={submitting}>
                      {submitting ? "Creating..." : "Create Kit Template"}
                    </Button>
                  </form>
                </CardContent>
              </Card>
            ) : null}

            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Onboarding Kit Templates (
                  {kitsQuery.data?.totalElements ?? 0})
                </CardTitle>
                <CardDescription>
                  Verify stock and select individual hardware tags prior to
                  issuing.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <DataTable
                  columns={kitColumns}
                  data={kitsQuery.data?.content ?? []}
                  rowKey={(row) => String(row.id)}
                  loading={kitsQuery.isLoading}
                  error={
                    kitsQuery.isError
                      ? resolveErrorMessage(kitsQuery.error)
                      : null
                  }
                  onRetry={() => void kitsQuery.refetch()}
                  emptyTitle="No onboarding kits configured"
                  emptyDescription="Create a kit template above to accelerate employee onboarding."
                />
                <Pagination
                  page={kitsPagination.page}
                  pageSize={kitsPagination.size}
                  totalPages={kitsQuery.data?.totalPages ?? 0}
                  totalElements={kitsQuery.data?.totalElements ?? 0}
                  onPageChange={kitsPagination.setPage}
                  onPageSizeChange={kitsPagination.setSize}
                  itemLabel="kits"
                  isLoading={kitsQuery.isFetching}
                />
              </CardContent>
            </Card>
          </TabsContent>
        ) : null}

        <TabsContent value="issues">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                {custodianOnly
                  ? "My Issued Onboarding Kits"
                  : "Onboarding Kit Issue History"}{" "}
                ({issuesQuery.data?.totalElements ?? 0})
              </CardTitle>
              <CardDescription>
                Immutable snapshots preserving exact issued tags and quantities
                regardless of later template edits.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <DataTable
                columns={issueColumns}
                data={issuesQuery.data?.content ?? []}
                rowKey={(row) => String(row.id)}
                loading={issuesQuery.isLoading}
                error={
                  issuesQuery.isError
                    ? resolveErrorMessage(issuesQuery.error)
                    : null
                }
                onRetry={() => void issuesQuery.refetch()}
                emptyTitle="No kit issues recorded yet"
                emptyDescription="Issued kits appear here with full assignment and stock links."
              />
              <Pagination
                page={issuesPagination.page}
                pageSize={issuesPagination.size}
                totalPages={issuesQuery.data?.totalPages ?? 0}
                totalElements={issuesQuery.data?.totalElements ?? 0}
                onPageChange={issuesPagination.setPage}
                onPageSizeChange={issuesPagination.setSize}
                itemLabel="issues"
                isLoading={issuesQuery.isFetching}
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog
        open={Boolean(issueModalKit)}
        onOpenChange={(open) => !open && setIssueModalKit(null)}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              Issue Onboarding Kit — {issueModalKit?.name}
            </DialogTitle>
            <DialogDescription>
              Review live stock availability and pick physical tagged devices for
              the custodian. Custody confirmation remains required.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Active Department" required>
                <Select
                  value={issueDeptId}
                  onValueChange={(v) => {
                    setIssueDeptId(v ?? "");
                    setIssueEmpSubject("");
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select department" />
                  </SelectTrigger>
                  <SelectContent>
                    {(deptsQuery.data?.content ?? []).map((d) => (
                      <SelectItem key={d.id} value={String(d.id)}>
                        {d.name} ({d.code})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>

              <FormField label="Eligible Custodian" required>
                <Select
                  value={issueEmpSubject}
                  onValueChange={(v) => setIssueEmpSubject(v ?? "")}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select custodian" />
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

            {loadingAvail ? (
              <p className="text-sm text-muted-foreground">
                Checking live asset & inventory availability...
              </p>
            ) : availability ? (
              <div className="space-y-3 rounded-xl border border-[#DCE2EA] bg-[#F3F5F8]/60 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-[#252B35]">
                    Availability Check
                  </span>
                  <StatusBadge
                    tone={availability.fullyAvailable ? "success" : "warning"}
                    label={
                      availability.fullyAvailable
                        ? "FULLY AVAILABLE"
                        : "PARTIAL AVAILABILITY"
                    }
                  />
                </div>
                {availability.items.map((item) => (
                  <div
                    key={`${item.itemType}-${item.referenceId}`}
                    className="space-y-2 rounded-lg border border-[#DCE2EA] bg-white p-3"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#252B35]">
                        {item.referenceName}
                      </span>
                      <span
                        className={
                          item.sufficient
                            ? "font-semibold text-[#0756A5]"
                            : "font-semibold text-[#9A4802]"
                        }
                      >
                        Need {item.requiredQuantity} / {item.availableQuantity}{" "}
                        available
                      </span>
                    </div>
                    {item.itemType === "HARDWARE_MODEL" &&
                    item.candidateAssets.length > 0 ? (
                      <Select
                        value={selectedAssetByModel[item.referenceId] ?? ""}
                        onValueChange={(v) =>
                          setSelectedAssetByModel((p) => ({
                            ...p,
                            [item.referenceId]: v ?? "",
                          }))
                        }
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Auto-pick available device or select tag..." />
                        </SelectTrigger>
                        <SelectContent>
                          {item.candidateAssets.map((ca) => (
                            <SelectItem
                              key={ca.assetId}
                              value={String(ca.assetId)}
                            >
                              {ca.assetTag} — {ca.name}
                              {ca.serialNumber ? ` (${ca.serialNumber})` : ""}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : item.itemType === "HARDWARE_MODEL" ? (
                      <p className="text-xs text-[#9A4802]">
                        No registered assets with status AVAILABLE are currently
                        linked to this hardware model. Register or link a device
                        in Qualify &amp; Register before issuing.
                      </p>
                    ) : null}
                  </div>
                ))}
                {!availability.fullyAvailable ? (
                  <label className="flex items-center gap-2 text-xs font-medium text-[#252B35]">
                    <input
                      type="checkbox"
                      checked={allowPartial}
                      onChange={(e) => setAllowPartial(e.target.checked)}
                    />
                    <span>
                      Allow partial kit issuance for currently available items
                    </span>
                  </label>
                ) : null}
              </div>
            ) : null}

            <FormField label="Issuance Notes">
              <Input
                value={issueNotes}
                onChange={(e) => setIssueNotes(e.target.value)}
                placeholder="Optional handover remarks"
              />
            </FormField>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIssueModalKit(null)}>
              Cancel
            </Button>
            <Button
              disabled={submitting || loadingAvail}
              onClick={() => void handleConfirmIssue()}
            >
              <CheckCircle2 className="mr-1.5 size-4" />
              {submitting ? "Issuing Kit..." : "Confirm & Create Assignments"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
