"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle2,
  PackageCheck,
  Plus,
  RefreshCw,
  Send,
  ShieldPlus,
  Trash2,
} from "lucide-react";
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
  const [selectedExceptionIds, setSelectedExceptionIds] = useState<number[]>(
    [],
  );
  const [exceptionCategoryTarget, setExceptionCategoryTarget] = useState<{
    categoryId: number;
    categoryName: string;
  } | null>(null);
  const [kitExceptionReason, setKitExceptionReason] = useState("");
  const [requestingKitException, setRequestingKitException] = useState(false);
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

  const issueCustodianSummaryQuery = useQuery({
    queryKey: ["dashboard", "custodian-summary", issueEmpSubject],
    enabled: Boolean(issueModalKit && issueEmpSubject),
    queryFn: async () => {
      const res = await assetServiceClient.getCustodianAssignmentSummary(
        issueEmpSubject,
      );
      return res.data;
    },
  });

  const kitCategoryChecks = useMemo(() => {
    if (!issueModalKit || !issueEmpSubject || !issueCustodianSummaryQuery.data) {
      return [];
    }
    const summary = issueCustodianSummaryQuery.data;
    const byCat = new Map<
      number,
      {
        categoryId: number;
        categoryName: string;
        maxActivePerEmployee: number | null;
        kitQty: number;
      }
    >();
    for (const item of issueModalKit.items) {
      if (item.itemType !== "HARDWARE_MODEL" || !item.categoryId) continue;
      const existing = byCat.get(item.categoryId);
      if (existing) {
        existing.kitQty += item.quantity;
      } else {
        byCat.set(item.categoryId, {
          categoryId: item.categoryId,
          categoryName: item.categoryName ?? `Category #${item.categoryId}`,
          maxActivePerEmployee: item.maxActivePerEmployee ?? null,
          kitQty: item.quantity,
        });
      }
    }
    return Array.from(byCat.values()).map((entry) => {
      const usage = summary.categoryUsage.find(
        (u) => u.categoryId === entry.categoryId,
      );
      const openCount = usage?.totalOpenCount ?? 0;
      const limit = entry.maxActivePerEmployee;
      const excess = limit !== null ? Math.max(0, openCount + entry.kitQty - limit) : 0;
      const matchingApproved = summary.approvedExceptions.filter(
        (ex) => ex.assetCategoryId === entry.categoryId,
      );
      const selectedCount = matchingApproved.filter((ex) =>
        selectedExceptionIds.includes(ex.id),
      ).length;
      return {
        ...entry,
        openCount,
        limit,
        excess,
        matchingApproved,
        selectedCount,
        covered: excess === 0 || selectedCount >= excess,
      };
    });
  }, [
    issueCustodianSummaryQuery.data,
    issueEmpSubject,
    issueModalKit,
    selectedExceptionIds,
  ]);

  const hasUncoveredKitLimit = kitCategoryChecks.some((c) => !c.covered);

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
    setSelectedExceptionIds([]);
    setExceptionCategoryTarget(null);
    setKitExceptionReason("");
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

  const handleRequestKitException = async () => {
    if (
      !exceptionCategoryTarget ||
      !issueDeptId ||
      !issueEmpSubject ||
      !kitExceptionReason.trim()
    ) {
      return;
    }
    setRequestingKitException(true);
    try {
      const res = await assetServiceClient.createAssignmentException({
        custodianSubjectId: issueEmpSubject,
        departmentId: Number(issueDeptId),
        assetCategoryId: exceptionCategoryTarget.categoryId,
        reason: kitExceptionReason.trim(),
      });
      notify({
        tone: "success",
        title: `Exception requested (${res.data.exceptionReference})`,
        description: `Sent to Authorized Manager for ${exceptionCategoryTarget.categoryName}.`,
      });
      setExceptionCategoryTarget(null);
      setKitExceptionReason("");
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["dashboard", "assignment-exceptions"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["dashboard", "custodian-summary", issueEmpSubject],
        }),
      ]);
    } catch (err) {
      notify({
        tone: "destructive",
        title: "Exception request failed",
        description: resolveErrorMessage(err),
      });
    } finally {
      setRequestingKitException(false);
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
    if (hasUncoveredKitLimit) {
      notify({
        tone: "destructive",
        title: "Assignment limit exceeded",
        description:
          "Select approved exceptions for the exceeded categories or request approval first.",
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
          exceptionRequestIds:
            selectedExceptionIds.length > 0 ? selectedExceptionIds : undefined,
        },
      );
      notify({
        tone: "success",
        title: `Onboarding kit issued (${res.data.issueReference})`,
        description: `${res.data.lines.length} resource line(s) issued (${res.data.status}). Pending custodian confirmation for hardware.`,
      });
      setIssueModalKit(null);
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["itam-ops", "onboarding-kit-issues"],
        }),
        queryClient.invalidateQueries({ queryKey: ["itam-ops", "inventory-items"] }),
        queryClient.invalidateQueries({
          queryKey: ["dashboard", "custodian-summary"],
        }),
        queryClient.invalidateQueries({ queryKey: ["dashboard", "assignments"] }),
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
          <p className="font-mono text-xs text-[#04264A]">{row.code}</p>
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
                Issue Kit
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
          <p className="text-xs font-medium text-[#04264A] tabular-nums">
            {row.issueReference}
          </p>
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
          <p className="font-mono text-[#04264A]">{row.employeeSubjectId}</p>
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
                    <PackageCheck className="size-4 text-[#04264A]" />
                    <span>Create Onboarding Kit Template</span>
                  </CardTitle>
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
                          Add Item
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
                                      className="font-semibold text-[#04264A] underline"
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
        <DialogContent className="w-[calc(100vw-2rem)] max-h-[88vh] overflow-y-auto overflow-x-hidden rounded-3xl p-5 sm:max-w-xl sm:p-6">
          <DialogHeader className="pr-8">
            <DialogTitle className="truncate text-lg font-semibold">
              Issue Kit · {issueModalKit?.name}
            </DialogTitle>
          </DialogHeader>

          <div className="min-w-0 space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField label="Department" required className="min-w-0">
                <Select
                  value={issueDeptId}
                  onValueChange={(v) => {
                    setIssueDeptId(v ?? "");
                    setIssueEmpSubject("");
                    setSelectedExceptionIds([]);
                  }}
                >
                  <SelectTrigger className="w-full min-w-0">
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

              <FormField label="Custodian" required className="min-w-0">
                <Select
                  value={issueEmpSubject}
                  onValueChange={(v) => {
                    setIssueEmpSubject(v ?? "");
                    setSelectedExceptionIds([]);
                  }}
                >
                  <SelectTrigger className="w-full min-w-0">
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
              <p className="py-2 text-sm text-muted-foreground">
                Checking availability...
              </p>
            ) : availability ? (
              <div className="min-w-0 space-y-3 rounded-2xl border border-[#DCE2EA] bg-[#F3F5F8]/60 p-3.5 sm:p-4 dark:border-border dark:bg-muted/30">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-foreground">
                    Availability
                  </span>
                  <StatusBadge
                    tone={availability.fullyAvailable ? "success" : "warning"}
                    label={
                      availability.fullyAvailable ? "AVAILABLE" : "PARTIAL"
                    }
                  />
                </div>
                <div className="space-y-2.5">
                  {availability.items.map((item) => (
                    <div
                      key={`${item.itemType}-${item.referenceId}`}
                      className="min-w-0 space-y-2 rounded-xl border border-[#DCE2EA] bg-background p-3 dark:border-border"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs">
                        <span className="truncate font-semibold text-foreground">
                          {item.referenceName}
                        </span>
                        <span
                          className={
                            item.sufficient
                              ? "shrink-0 font-semibold text-[#04264A]"
                              : "shrink-0 font-semibold text-[#9A4802]"
                          }
                        >
                          {item.requiredQuantity} / {item.availableQuantity}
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
                          <SelectTrigger className="w-full min-w-0">
                            <SelectValue placeholder="Auto-select or pick tag..." />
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
                          No available devices linked to this model.
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>
                {!availability.fullyAvailable ? (
                  <label className="flex items-center gap-2 text-xs font-medium text-foreground">
                    <input
                      type="checkbox"
                      checked={allowPartial}
                      onChange={(e) => setAllowPartial(e.target.checked)}
                    />
                    <span>Allow partial issue</span>
                  </label>
                ) : null}
              </div>
            ) : null}

            {kitCategoryChecks.some((c) => c.excess > 0) ? (
              <div className="space-y-2.5 rounded-2xl border border-destructive/40 bg-destructive/5 p-3.5 text-xs">
                <div className="flex items-start gap-2 text-destructive">
                  <AlertTriangle
                    className="mt-0.5 size-4 shrink-0"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="font-semibold">Assignment limit policy</p>
                    <p className="text-foreground/80">
                      This kit exceeds the employee&apos;s category limit. Select
                      approved exception(s) or request manager approval.
                    </p>
                  </div>
                </div>
                {kitCategoryChecks
                  .filter((c) => c.excess > 0)
                  .map((check) => (
                    <div
                      key={check.categoryId}
                      className="space-y-2 rounded-xl border border-destructive/25 bg-background p-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-foreground">
                          {check.categoryName}
                        </span>
                        <span className="text-destructive">
                          Open {check.openCount} + Kit {check.kitQty} / Max{" "}
                          {check.limit} (need {check.excess} exception)
                        </span>
                      </div>
                      {check.matchingApproved.length > 0 ? (
                        <div className="space-y-1">
                          {check.matchingApproved.map((ex) => {
                            const checked = selectedExceptionIds.includes(ex.id);
                            return (
                              <label
                                key={ex.id}
                                className="flex items-center gap-2 text-xs"
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={(e) =>
                                    setSelectedExceptionIds((prev) =>
                                      e.target.checked
                                        ? [...prev, ex.id]
                                        : prev.filter((id) => id !== ex.id),
                                    )
                                  }
                                />
                                <span>
                                  {ex.exceptionReference} —{" "}
                                  {ex.assetTag ?? "Any asset in category"}
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      ) : null}
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        onClick={() =>
                          setExceptionCategoryTarget({
                            categoryId: check.categoryId,
                            categoryName: check.categoryName,
                          })
                        }
                      >
                        <ShieldPlus className="size-3.5" aria-hidden="true" />
                        <span>Request Exception</span>
                      </Button>
                    </div>
                  ))}
                {exceptionCategoryTarget ? (
                  <div className="space-y-2 rounded-xl border bg-background p-2.5">
                    <p className="font-medium text-foreground">
                      Request exception for {exceptionCategoryTarget.categoryName}
                    </p>
                    <Input
                      value={kitExceptionReason}
                      onChange={(e) => setKitExceptionReason(e.target.value)}
                      placeholder="Explain operational need..."
                      className="h-8 text-xs"
                    />
                    <div className="flex justify-end gap-2">
                      <Button
                        type="button"
                        size="xs"
                        variant="ghost"
                        onClick={() => {
                          setExceptionCategoryTarget(null);
                          setKitExceptionReason("");
                        }}
                      >
                        Cancel
                      </Button>
                      <Button
                        type="button"
                        size="xs"
                        disabled={
                          requestingKitException || !kitExceptionReason.trim()
                        }
                        onClick={() => void handleRequestKitException()}
                      >
                        {requestingKitException ? "Sending..." : "Submit"}
                      </Button>
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}

            <FormField label="Notes" className="min-w-0">
              <Input
                value={issueNotes}
                onChange={(e) => setIssueNotes(e.target.value)}
                placeholder="Optional notes"
                className="w-full"
              />
            </FormField>
          </div>

          <DialogFooter className="flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <Button
              variant="outline"
              className="w-full sm:w-auto"
              onClick={() => setIssueModalKit(null)}
            >
              Cancel
            </Button>
            <Button
              className="w-full sm:w-auto"
              disabled={submitting || loadingAvail || hasUncoveredKitLimit}
              onClick={() => void handleConfirmIssue()}
            >
              <CheckCircle2 className="mr-1.5 size-4" />
              {submitting ? "Issuing..." : "Issue Kit"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
