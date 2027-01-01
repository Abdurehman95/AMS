"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  CheckCircle2,
  FileCheck2,
  ImagePlus,
  Plus,
  PlusCircle,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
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
  Asset,
  AssetCondition,
  RegisterAssetDeviceEntry,
} from "@/entities/asset/model/asset.types";
import {
  CATEGORY_EXTRA_FIELDS,
  composeOtherSpecs,
  resolveCategorySpecProfile,
  type CategorySpecField,
} from "@/features/asset-registration/device-spec-config";
import type {
  QualificationStatus,
  ReceivedItem,
} from "@/entities/receiving/model/receiving.types";
import { useAuth } from "@/features/authentication/hooks/use-auth";
import { hasUserPermission } from "@/features/authentication/utils/roles";
import { formatQueryError, resolveErrorMessage } from "@/features/dashboards/shared/format-error";
import { HardwareModelPicker } from "@/features/itam-ops/hardware-model-picker";
import { assetServiceClient } from "@/services/asset-service";
import { itamOpsServiceClient } from "@/services/itam-ops-service";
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
import {
  useCategoriesQuery,
  useReceivedItemsQuery,
} from "@/shared/hooks/use-dashboard-queries";
import { useToast } from "@/shared/providers/ToastProvider";

interface DeviceDraft {
  key: string;
  name: string;
  serialNumber: string;
  acquisitionDate: string;
  acquisitionCost: string;
  currencyCode: string;
  initialCondition: AssetCondition;
  locationId: string;
  location: string;
  warrantyStartDate: string;
  warrantyExpiryDate: string;
  processor: string;
  ramSpec: string;
  storageSpec: string;
  operatingSystem: string;
  hostname: string;
  ipAddress: string;
  macAddress: string;
  extraFields: Partial<Record<CategorySpecField["key"], string>>;
  otherSpecs: string;
  description: string;
  notes: string;
  imageFile: File | null;
  imagePreviewUrl: string | null;
}

const ALLOWED_IMAGE_TYPES = new Set(["image/png", "image/jpeg"]);
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

function revokePreviewUrl(url: string | null) {
  if (url && typeof URL !== "undefined" && typeof URL.revokeObjectURL === "function") {
    URL.revokeObjectURL(url);
  }
}

const CONDITIONS: readonly AssetCondition[] = [
  "NEW",
  "GOOD",
  "FAIR",
  "POOR",
  "DAMAGED",
];

export function RegistrationWorkspace() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { notify } = useToast();
  const canQualify = hasUserPermission(user, "ITEM_QUALIFY");
  const canRegister = hasUserPermission(user, "ASSET_REGISTER_UPDATE");
  const canReadModels =
    canRegister && hasUserPermission(user, "HARDWARE_MODEL_READ");
  const canReadLocations =
    canRegister && hasUserPermission(user, "LOCATION_READ");

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [notesByItem, setNotesByItem] = useState<Record<number, string>>({});
  const [qualifyBusyId, setQualifyBusyId] = useState<number | null>(null);

  // Selected qualified item for registration
  const [selectedItem, setSelectedItem] = useState<ReceivedItem | null>(null);
  const [categoryId, setCategoryId] = useState("");
  const [hardwareModelId, setHardwareModelId] = useState("");
  const [deviceDrafts, setDeviceDrafts] = useState<DeviceDraft[]>([]);
  const draftCounterRef = useRef(1);
  const [registering, setRegistering] = useState(false);
  const [createdAssets, setCreatedAssets] = useState<Asset[]>([]);
  const registrationFormRef = useRef<HTMLDivElement | null>(null);
  const qualPagination = usePagination(10);
  const regPagination = usePagination(10);

  const awaitingQualificationQuery = useReceivedItemsQuery({
    verificationStatus: "VERIFIED",
    qualificationStatus: "PENDING",
    page: qualPagination.page,
    size: qualPagination.size,
  });

  const qualifiedFixedQuery = useReceivedItemsQuery({
    verificationStatus: "VERIFIED",
    qualificationStatus: "FIXED_ASSET",
    page: regPagination.page,
    size: regPagination.size,
  });

  const categoriesQuery = useCategoriesQuery({ active: true, page: 0, size: 100 });

  const hardwareModelsQuery = useQuery({
    queryKey: ["itam-ops", "hardware-models", "reg-picker"],
    enabled: canReadModels,
    queryFn: async () => {
      const res = await itamOpsServiceClient.listHardwareModels({
        active: true,
        page: 0,
        size: 100,
      });
      return res.data;
    },
  });

  const locationsQuery = useQuery({
    queryKey: ["itam-ops", "locations", "reg-picker"],
    enabled: canReadLocations,
    queryFn: async () => {
      const res = await itamOpsServiceClient.listLocations({
        active: true,
        page: 0,
        size: 100,
      });
      return res.data;
    },
  });

  const activeHardwareModels = (hardwareModelsQuery.data?.content ?? []).filter(
    (m) => m.active,
  );
  const activeLocations = (locationsQuery.data?.content ?? []).filter(
    (l) => l.active,
  );

  const getRegisteredCount = (item: ReceivedItem) =>
    item.registeredAssetCount ?? (item.qualifiedAssetId !== null ? 1 : 0);

  const getRemainingCount = (item: ReceivedItem) =>
    item.remainingAssetQuantity ??
    Math.max(0, item.quantity - getRegisteredCount(item));

  const eligibleForRegistration = (
    qualifiedFixedQuery.data?.content ?? []
  ).filter((item) => getRemainingCount(item) > 0);

  const activeCategories = (categoriesQuery.data?.content ?? []).filter(
    (cat) => cat.active && cat.categoryType !== "SOFTWARE",
  );
  const effectiveCategoryId =
    categoryId || (activeCategories[0] ? String(activeCategories[0].id) : "");

  const handleQualify = async (
    item: ReceivedItem,
    outcome: Exclude<QualificationStatus, "PENDING">,
  ) => {
    const itemNotes = (notesByItem[item.id] ?? "").trim();
    if (outcome === "REJECTED" && !itemNotes) {
      setErrorMsg(`Notes are required when rejecting "${item.itemName}".`);
      return;
    }
    setErrorMsg(null);
    setQualifyBusyId(item.id);
    try {
      const res = await assetServiceClient.qualifyReceivedItem(item.id, {
        outcome,
        notes: itemNotes || undefined,
      });
      notify({
        tone: outcome === "REJECTED" ? "warning" : "success",
        title: `Item qualified as ${outcome.replaceAll("_", " ")}`,
        description:
          outcome === "FIXED_ASSET"
            ? `${res.data.itemName} is now eligible for fixed asset registration below.`
            : `${res.data.itemName} qualification saved.`,
      });
      if (outcome === "FIXED_ASSET") {
        prefillRegistrationForm(res.data);
      }
      await queryClient.invalidateQueries({
        queryKey: ["dashboard", "received-items"],
      });
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setErrorMsg(msg);
      notify({
        tone: "destructive",
        title: "Qualification failed",
        description: msg,
      });
    } finally {
      setQualifyBusyId(null);
    }
  };

  const createDeviceDraft = (
    item: ReceivedItem,
    includeItemSerial: boolean,
  ): DeviceDraft => {
    const key = `device-${draftCounterRef.current++}`;
    return {
      key,
      name: item.itemName,
      serialNumber: includeItemSerial ? item.serialNumber ?? "" : "",
      acquisitionDate: item.receivedDate ?? "",
      acquisitionCost: item.unitCost !== null ? String(item.unitCost) : "",
      currencyCode: "ETB",
      initialCondition: item.itemCondition ?? "NEW",
      locationId: "",
      location: "",
      warrantyStartDate: "",
      warrantyExpiryDate: "",
      processor: "",
      ramSpec: "",
      storageSpec: "",
      operatingSystem: "",
      hostname: "",
      ipAddress: "",
      macAddress: "",
      extraFields: {},
      otherSpecs: "",
      description: item.description ?? "",
      notes: "",
      imageFile: null,
      imagePreviewUrl: null,
    };
  };

  const prefillRegistrationForm = (item: ReceivedItem) => {
    const registered = getRegisteredCount(item);
    setSelectedItem(item);
    setErrorMsg(null);
    if (selectedItem?.id !== item.id) {
      setHardwareModelId("");
      setCategoryId(activeCategories[0] ? String(activeCategories[0].id) : "");
    }
    setDeviceDrafts((prev) => {
      prev.forEach((d) => revokePreviewUrl(d.imagePreviewUrl));
      return [createDeviceDraft(item, registered === 0)];
    });
    requestAnimationFrame(() => {
      registrationFormRef.current?.scrollIntoView?.({
        behavior: "smooth",
        block: "nearest",
      });
    });
  };

  const updateDraft = (key: string, patch: Partial<DeviceDraft>) => {
    setDeviceDrafts((prev) =>
      prev.map((d) => (d.key === key ? { ...d, ...patch } : d)),
    );
  };

  const updateDraftExtra = (
    key: string,
    fieldKey: CategorySpecField["key"],
    value: string,
  ) => {
    setDeviceDrafts((prev) =>
      prev.map((d) =>
        d.key === key
          ? { ...d, extraFields: { ...d.extraFields, [fieldKey]: value } }
          : d,
      ),
    );
  };

  const selectedModel = activeHardwareModels.find(
    (m) => String(m.id) === hardwareModelId,
  );
  const effectiveCategory = activeCategories.find(
    (cat) => String(cat.id) === (selectedModel ? String(selectedModel.categoryId) : effectiveCategoryId),
  );
  const specProfile = resolveCategorySpecProfile(
    effectiveCategory?.code,
    effectiveCategory?.name,
  );

  const handleAddDeviceEntry = () => {
    if (!selectedItem) return;
    const remaining = getRemainingCount(selectedItem);
    if (deviceDrafts.length >= remaining) {
      setErrorMsg("Registration quantity exceeds the remaining quantity.");
      return;
    }
    setErrorMsg(null);
    setDeviceDrafts((prev) => [...prev, createDeviceDraft(selectedItem, false)]);
  };

  const handleRemoveDeviceEntry = (key: string) => {
    setDeviceDrafts((prev) => {
      if (prev.length <= 1) return prev;
      const target = prev.find((d) => d.key === key);
      if (target) revokePreviewUrl(target.imagePreviewUrl);
      return prev.filter((d) => d.key !== key);
    });
  };

  const handleSelectDeviceImage = (key: string, file: File | null) => {
    if (!file) return;
    if (!ALLOWED_IMAGE_TYPES.has(file.type.toLowerCase())) {
      setErrorMsg("Asset image must be a PNG or JPEG file.");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setErrorMsg("Asset image must be 10 MB or smaller.");
      return;
    }
    setErrorMsg(null);
    const previewUrl =
      typeof URL !== "undefined" && typeof URL.createObjectURL === "function"
        ? URL.createObjectURL(file)
        : null;
    setDeviceDrafts((prev) =>
      prev.map((d) => {
        if (d.key !== key) return d;
        revokePreviewUrl(d.imagePreviewUrl);
        return { ...d, imageFile: file, imagePreviewUrl: previewUrl };
      }),
    );
  };

  const handleClearDeviceImage = (key: string) => {
    setDeviceDrafts((prev) =>
      prev.map((d) => {
        if (d.key !== key) return d;
        revokePreviewUrl(d.imagePreviewUrl);
        return { ...d, imageFile: null, imagePreviewUrl: null };
      }),
    );
  };

  const handleRegisterAssets = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedItem) return;
    if (!hardwareModelId || !selectedModel) {
      setErrorMsg("Please select a hardware model.");
      return;
    }
    const remaining = getRemainingCount(selectedItem);
    if (remaining <= 0) {
      setErrorMsg("This received item has already been fully registered.");
      return;
    }
    if (deviceDrafts.length === 0) {
      setErrorMsg("Add at least one physical device to register.");
      return;
    }
    if (deviceDrafts.length > remaining) {
      setErrorMsg("Registration quantity exceeds the remaining quantity.");
      return;
    }

    const seenSerials = new Set<string>();
    for (const draft of deviceDrafts) {
      if (!draft.name.trim()) {
        setErrorMsg("Please provide the required device identification information.");
        return;
      }
      const cleanSerial = draft.serialNumber.trim().toLowerCase();
      if (cleanSerial) {
        if (seenSerials.has(cleanSerial)) {
          setErrorMsg("Serial number already exists.");
          return;
        }
        seenSerials.add(cleanSerial);
      }
    }

    setErrorMsg(null);
    setRegistering(true);
    try {
      const devices: RegisterAssetDeviceEntry[] = deviceDrafts.map((d) => ({
        name: d.name.trim(),
        description: d.description.trim() || undefined,
        serialNumber: d.serialNumber.trim() || undefined,
        acquisitionDate: d.acquisitionDate || undefined,
        acquisitionCost:
          d.acquisitionCost.trim() !== ""
            ? Number.parseFloat(d.acquisitionCost)
            : undefined,
        currencyCode: d.currencyCode.trim().toUpperCase() || undefined,
        initialCondition: d.initialCondition,
        location: d.location.trim() || undefined,
        locationId: d.locationId ? Number(d.locationId) : undefined,
        notes: d.notes.trim() || undefined,
        warrantyStartDate: d.warrantyStartDate || undefined,
        warrantyExpiryDate: d.warrantyExpiryDate || undefined,
        processor: specProfile === "COMPUTER" ? d.processor.trim() || undefined : undefined,
        ramSpec: specProfile === "COMPUTER" ? d.ramSpec.trim() || undefined : undefined,
        storageSpec: specProfile === "COMPUTER" ? d.storageSpec.trim() || undefined : undefined,
        operatingSystem: specProfile === "COMPUTER" ? d.operatingSystem.trim() || undefined : undefined,
        hostname: specProfile === "COMPUTER" ? d.hostname.trim() || undefined : undefined,
        ipAddress: specProfile === "COMPUTER" ? d.ipAddress.trim() || undefined : undefined,
        macAddress: specProfile === "COMPUTER" ? d.macAddress.trim() || undefined : undefined,
        otherSpecs: composeOtherSpecs(specProfile, d.extraFields, d.otherSpecs),
      }));

      const pendingImages = deviceDrafts.map((d) => d.imageFile);
      const pendingPreviews = deviceDrafts.map((d) => d.imagePreviewUrl);

      const res = await assetServiceClient.registerAssetBatch({
        receivedItemId: selectedItem.id,
        hardwareModelId: Number(hardwareModelId),
        categoryId: selectedModel.categoryId,
        devices,
      });

      const registeredList = res.data;
      const tags = registeredList.map((a) => a.assetTag).join(", ");
      const uploadTasks: Promise<unknown>[] = [];
      const failedUploadTags: string[] = [];

      registeredList.forEach((asset, idx) => {
        const img = pendingImages[idx];
        if (img) {
          uploadTasks.push(
            assetServiceClient
              .uploadAssetDocument(asset.id, "ASSET_IMAGE", img)
              .catch(() => {
                failedUploadTags.push(asset.assetTag);
              }),
          );
        }
      });
      if (uploadTasks.length > 0) {
        await Promise.allSettled(uploadTasks);
      }
      pendingPreviews.forEach((url) => revokePreviewUrl(url));

      const prevRegistered = getRegisteredCount(selectedItem);
      const nextRegistered = prevRegistered + registeredList.length;
      const remainingAfter = Math.max(0, selectedItem.quantity - nextRegistered);

      setCreatedAssets(registeredList);

      if (failedUploadTags.length > 0) {
        notify({
          tone: "warning",
          title: "Asset registered, image upload failed",
          description: `Could not upload image for ${failedUploadTags.join(", ")}. You can upload it from the asset detail page.`,
        });
      }

      if (remainingAfter > 0) {
        const updatedItem: ReceivedItem = {
          ...selectedItem,
          qualifiedAssetId: selectedItem.qualifiedAssetId ?? registeredList[0]?.id ?? null,
          registeredAssetCount: nextRegistered,
          remainingAssetQuantity: remainingAfter,
        };
        setSelectedItem(updatedItem);
        setDeviceDrafts([createDeviceDraft(updatedItem, false)]);
        if (failedUploadTags.length === 0) {
          notify({
            tone: "success",
            title: `${registeredList.length} device(s) registered (${nextRegistered}/${selectedItem.quantity})`,
            description: `Generated tag(s): ${tags}. ${remainingAfter} unit(s) remaining on "${selectedItem.itemName}".`,
          });
        }
      } else {
        setSelectedItem(null);
        setHardwareModelId("");
        setDeviceDrafts([]);
        if (failedUploadTags.length === 0) {
          notify({
            tone: "success",
            title: "All verified units registered",
            description: `Generated tag(s): ${tags}. All ${selectedItem.quantity} unit(s) from "${selectedItem.itemName}" are now in the Asset Register.`,
          });
        }
      }
      await queryClient.invalidateQueries({
        queryKey: ["dashboard", "received-items"],
      });
      await queryClient.invalidateQueries({ queryKey: ["dashboard", "assets"] });
      await queryClient.invalidateQueries({
        queryKey: ["itam-ops", "hardware-models"],
      });
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setErrorMsg(msg);
      notify({
        tone: "destructive",
        title: "Asset registration failed",
        description: msg,
      });
    } finally {
      setRegistering(false);
    }
  };

  const qualificationColumns: readonly DataTableColumn<ReceivedItem>[] = [
    {
      key: "item",
      header: "Verified Item",
      cell: (row) => (
        <div>
          <p className="font-medium">{row.itemName}</p>
          <p className="font-mono text-xs text-muted-foreground">
            {row.receivingReference} · {row.receivingType} · {row.itemType ?? "HARDWARE"} · Qty {row.quantity}
          </p>
          {row.serialNumber || row.model || row.softwarePublisher ? (
            <p className="text-[11px] text-muted-foreground">
              {row.itemType === "SOFTWARE"
                ? `${row.softwarePublisher ?? "Publisher"} · ${row.licenseType ?? "License"} (${row.licensingModel ?? "Model"})`
                : `${row.manufacturer ?? ""} ${row.model ?? ""} ${row.serialNumber ? `· S/N ${row.serialNumber}` : ""}`.trim()}
            </p>
          ) : null}
        </div>
      ),
    },
    {
      key: "source",
      header: "Source / Verified By",
      cell: (row) => (
        <div className="text-xs">
          <p>{row.sourceName}</p>
          <p className="font-mono text-muted-foreground">
            Verified: {row.verifiedBy ?? "—"}
          </p>
        </div>
      ),
    },
    {
      key: "actions",
      header: "Qualify Decision",
      cell: (row) => {
        if (!canQualify) {
          return (
            <span className="text-xs text-muted-foreground">
              Requires ASSET_OFFICER
            </span>
          );
        }
        const busy = qualifyBusyId === row.id;
        return (
          <div className="w-full space-y-2 sm:min-w-60">
            <Textarea
              rows={1}
              value={notesByItem[row.id] ?? ""}
              onChange={(e) =>
                setNotesByItem((p) => ({ ...p, [row.id]: e.target.value }))
              }
              placeholder="Qualification notes (required to reject)"
            />
            <div className="flex flex-wrap gap-1.5">
              {row.itemType === "SOFTWARE" ? (
                <Button
                  type="button"
                  size="xs"
                  disabled={busy}
                  onClick={() => void handleQualify(row, "SOFTWARE_LICENSE")}
                >
                  <CheckCircle2 className="size-3.5" aria-hidden="true" />
                  <span>Software License</span>
                </Button>
              ) : (
                <>
                  <Button
                    type="button"
                    size="xs"
                    disabled={busy}
                    onClick={() => void handleQualify(row, "FIXED_ASSET")}
                  >
                    <CheckCircle2 className="size-3.5" aria-hidden="true" />
                    <span>Fixed Asset</span>
                  </Button>
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    disabled={busy}
                    onClick={() => void handleQualify(row, "INVENTORY_ITEM")}
                  >
                    Inventory Item
                  </Button>
                </>
              )}
              <ConfirmationDialog
                title={`Reject qualification for "${row.itemName}"?`}
                description="Rejected items cannot be registered into the fixed asset register."
                confirmLabel="Reject"
                destructive
                onConfirm={() => void handleQualify(row, "REJECTED")}
                trigger={
                  <Button type="button" size="xs" variant="destructive" disabled={busy}>
                    Reject
                  </Button>
                }
              />
            </div>
          </div>
        );
      },
    },
  ];

  const registrationQueueColumns: readonly DataTableColumn<ReceivedItem>[] = [
    {
      key: "item",
      header: "Qualified Fixed Asset Item",
      cell: (row) => (
        <div>
          <p className="font-medium">{row.itemName}</p>
          <p className="font-mono text-xs text-muted-foreground">
            #{row.id} · {row.receivingReference} · {row.receivedDate}
          </p>
        </div>
      ),
    },
    {
      key: "cost",
      header: "Unit Cost",
      cell: (row) => (
        <span className="font-mono text-xs">
          {row.unitCost !== null ? row.unitCost.toLocaleString() : "—"}
        </span>
      ),
    },
    {
      key: "progress",
      header: "Registered / Total",
      cell: (row) => {
        const registered = getRegisteredCount(row);
        const remaining = getRemainingCount(row);
        return (
          <div className="space-y-0.5 text-xs">
            <p className="font-medium text-[#252B35] tabular-nums">
              {registered} / {row.quantity} registered
            </p>
            <p className="text-[#04264A]">{remaining} remaining</p>
          </div>
        );
      },
    },
    {
      key: "status",
      header: "Status",
      cell: (row) => <WorkflowStatusBadge status={row.qualificationStatus} />,
    },
    {
      key: "action",
      header: "Register",
      cell: (row) => {
        if (!canRegister) {
          return (
            <span className="text-xs text-muted-foreground">ASSET_OFFICER only</span>
          );
        }
        const remaining = getRemainingCount(row);
        return (
          <Button
            type="button"
            size="xs"
            variant={selectedItem?.id === row.id ? "default" : "outline"}
            onClick={() => prefillRegistrationForm(row)}
          >
            <PlusCircle className="size-3.5" aria-hidden="true" />
            <span>
              {getRegisteredCount(row) > 0
                ? `Register Next (${remaining} left)`
                : "Prepare Registration"}
            </span>
          </Button>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      {errorMsg ? (
        <FeedbackBanner
          tone="destructive"
          title="Qualification / registration error"
          description={errorMsg}
        />
      ) : null}

      {createdAssets.length > 0 ? (
        <FeedbackBanner
          tone="success"
          title={`${createdAssets.length} Asset(s) Registered (${createdAssets.map((a) => a.assetTag).join(", ")})`}
          description={`Persisted ${createdAssets.length} physical device record(s) with unique auto-generated asset tags in the Asset Register.`}
        />
      ) : null}

      {createdAssets.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {createdAssets.slice(0, 5).map((asset) => (
            <Link
              key={asset.id}
              href={`/assets/${asset.id}`}
              className="inline-flex items-center gap-1.5 rounded-[20px] bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
            >
              <span>Open {asset.assetTag}</span>
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          ))}
          <Link
            href="/assets/assignments"
            className="inline-flex items-center gap-1.5 rounded-[20px] border bg-background px-3 py-1.5 text-xs font-medium hover:bg-accent"
          >
            <span>Assign to Department Custodian</span>
          </Link>
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <FileCheck2 className="size-4 text-primary" aria-hidden="true" />
            <span>Step 1 · Qualify Verified Store Items</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <DataTable
            columns={qualificationColumns}
            data={awaitingQualificationQuery.data?.content ?? []}
            rowKey={(row) => String(row.id)}
            isLoading={awaitingQualificationQuery.isLoading}
            errorMessage={
              awaitingQualificationQuery.isError
                ? formatQueryError(awaitingQualificationQuery.error)
                : null
            }
            onRetry={() => void awaitingQualificationQuery.refetch()}
            emptyTitle="No verified items awaiting qualification"
            emptyDescription="Store Officer must create and verify intake items in Store Operations first."
          />
          <Pagination
            page={qualPagination.page}
            pageSize={qualPagination.size}
            totalPages={awaitingQualificationQuery.data?.totalPages ?? 0}
            totalElements={awaitingQualificationQuery.data?.totalElements ?? 0}
            onPageChange={qualPagination.setPage}
            onPageSizeChange={qualPagination.setSize}
            itemLabel="items awaiting qualification"
            isLoading={awaitingQualificationQuery.isFetching}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Step 2 · Eligible Items Ready for Fixed Asset Registration
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <DataTable
            columns={registrationQueueColumns}
            data={eligibleForRegistration}
            rowKey={(row) => String(row.id)}
            isLoading={qualifiedFixedQuery.isLoading}
            errorMessage={
              qualifiedFixedQuery.isError
                ? formatQueryError(qualifiedFixedQuery.error)
                : null
            }
            onRetry={() => void qualifiedFixedQuery.refetch()}
            emptyTitle="No qualified items awaiting registration"
            emptyDescription="Qualify a verified store item as FIXED_ASSET above to register it."
          />
          <Pagination
            page={regPagination.page}
            pageSize={regPagination.size}
            totalPages={qualifiedFixedQuery.data?.totalPages ?? 0}
            totalElements={qualifiedFixedQuery.data?.totalElements ?? 0}
            onPageChange={regPagination.setPage}
            onPageSizeChange={regPagination.setSize}
            itemLabel="qualified items"
            isLoading={qualifiedFixedQuery.isFetching}
          />
        </CardContent>
      </Card>

      {canRegister && selectedItem ? (
        <div ref={registrationFormRef}>
          <Card className="border-primary/40">
            <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <CardTitle className="text-base">
                Register Physical Assets — {selectedItem.itemName} ({deviceDrafts.length} of{" "}
                {getRemainingCount(selectedItem)} remaining unit(s))
              </CardTitle>
              <Link
                href="/assets/models-locations"
                className="text-xs font-medium text-primary hover:underline"
              >
                + Manage / Create Hardware Models
              </Link>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleRegisterAssets} className="space-y-5">
                {/* Section A: Receiving Information & Hardware Model */}
                <div className="space-y-3 rounded-lg border bg-muted/20 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Section A · Receiving Information &amp; Product Model
                  </p>
                  <div className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
                    <div className="rounded-md border bg-background p-2.5">
                      <p className="text-muted-foreground">Receiving Reference</p>
                      <p className="mt-0.5 font-medium tabular-nums">
                        {selectedItem.receivingReference} (Item #{selectedItem.id})
                      </p>
                    </div>
                    <div className="rounded-md border bg-background p-2.5">
                      <p className="text-muted-foreground">Item Description</p>
                      <p className="mt-0.5 font-medium">
                        {selectedItem.itemName}
                        {selectedItem.description ? ` — ${selectedItem.description}` : ""}
                      </p>
                    </div>
                    <div className="rounded-md border bg-background p-2.5">
                      <p className="text-muted-foreground">Received / Registered</p>
                      <p className="mt-0.5 font-semibold">
                        {selectedItem.quantity} received · {getRegisteredCount(selectedItem)} registered
                      </p>
                    </div>
                    <div className="rounded-md border bg-background p-2.5">
                      <p className="text-muted-foreground">Remaining Unregistered</p>
                      <p className="mt-0.5 font-semibold text-primary">
                        {getRemainingCount(selectedItem)} unit(s)
                      </p>
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <FormField htmlFor="reg-hw-model" label="Hardware Model" required>
                      <HardwareModelPicker
                        id="reg-hw-model"
                        ariaLabel="Hardware Model"
                        models={activeHardwareModels}
                        value={hardwareModelId}
                        isLoading={hardwareModelsQuery.isLoading}
                        isError={hardwareModelsQuery.isError}
                        error={hardwareModelsQuery.error}
                        permissionMissing={!canReadModels}
                        onRetry={() => void hardwareModelsQuery.refetch()}
                        placeholder="Select active hardware model"
                        onSelect={(chosen) => {
                          if (!chosen) {
                            setHardwareModelId("");
                            return;
                          }
                          setHardwareModelId(String(chosen.id));
                          setCategoryId(String(chosen.categoryId));
                        }}
                      />
                    </FormField>
                    <FormField htmlFor="reg-model-cat" label="Category (from Model)">
                      <Input
                        id="reg-model-cat"
                        value={
                          selectedModel
                            ? `${selectedModel.categoryName} (${selectedModel.manufacturer})`
                            : "Select a hardware model"
                        }
                        readOnly
                        disabled
                        className="bg-muted text-muted-foreground"
                      />
                    </FormField>
                  </div>
                </div>

                {/* Per-Device Entries (Sections B, C, D) */}
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Physical Device Entries ({deviceDrafts.length} /{" "}
                      {getRemainingCount(selectedItem)} remaining)
                    </p>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={deviceDrafts.length >= getRemainingCount(selectedItem)}
                      onClick={handleAddDeviceEntry}
                    >
                      <Plus className="size-3.5" aria-hidden="true" />
                      <span>Add Another Device</span>
                    </Button>
                  </div>

                  {deviceDrafts.map((draft, index) => (
                    <div
                      key={draft.key}
                      className="space-y-4 rounded-xl border border-border bg-card p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold">
                          Device #{index + 1}
                          {selectedModel ? ` · ${selectedModel.modelName}` : ""}
                        </p>
                        {deviceDrafts.length > 1 ? (
                          <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            className="text-destructive"
                            onClick={() => handleRemoveDeviceEntry(draft.key)}
                          >
                            <Trash2 className="size-3.5" aria-hidden="true" />
                            <span>Remove</span>
                          </Button>
                        ) : null}
                      </div>

                      {/* Section B: Physical Device Identification */}
                      <div className="space-y-2">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                          Section B · Physical Device Identification
                        </p>
                        <div className="grid gap-3 sm:grid-cols-3">
                          <FormField
                            htmlFor={`${draft.key}-tag`}
                            label="Asset Tag (System Generated)"
                          >
                            <Input
                              id={`${draft.key}-tag`}
                              value="Auto-generated (AST-XXXX)"
                              readOnly
                              disabled
                              aria-readonly="true"
                              className="bg-muted font-mono text-muted-foreground"
                            />
                          </FormField>
                          <FormField
                            htmlFor={`${draft.key}-name`}
                            label="Device Name"
                            required
                          >
                            <Input
                              id={`${draft.key}-name`}
                              value={draft.name}
                              onChange={(e) =>
                                updateDraft(draft.key, { name: e.target.value })
                              }
                              maxLength={180}
                              required
                            />
                          </FormField>
                          <FormField
                            htmlFor={`${draft.key}-serial`}
                            label="Serial Number"
                          >
                            <Input
                              id={`${draft.key}-serial`}
                              value={draft.serialNumber}
                              onChange={(e) =>
                                updateDraft(draft.key, {
                                  serialNumber: e.target.value,
                                })
                              }
                              maxLength={120}
                              placeholder="Unique device serial"
                            />
                          </FormField>
                        </div>
                      </div>

                      {/* Section C: Actual Hardware Configuration (category-aware) */}
                      <div className="space-y-2 rounded-lg border bg-muted/20 p-3">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                          Section C · Actual Hardware Configuration (Optional)
                        </p>
                        {specProfile === "COMPUTER" ? (
                          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                            <FormField htmlFor={`${draft.key}-cpu`} label="Processor">
                              <Input
                                id={`${draft.key}-cpu`}
                                value={draft.processor}
                                onChange={(e) =>
                                  updateDraft(draft.key, {
                                    processor: e.target.value,
                                  })
                                }
                                placeholder="e.g. Core i7-1365U"
                                maxLength={150}
                              />
                            </FormField>
                            <FormField htmlFor={`${draft.key}-ram`} label="RAM">
                              <Input
                                id={`${draft.key}-ram`}
                                value={draft.ramSpec}
                                onChange={(e) =>
                                  updateDraft(draft.key, {
                                    ramSpec: e.target.value,
                                  })
                                }
                                placeholder="e.g. 16 GB DDR5"
                                maxLength={80}
                              />
                            </FormField>
                            <FormField
                              htmlFor={`${draft.key}-storage`}
                              label="Storage"
                            >
                              <Input
                                id={`${draft.key}-storage`}
                                value={draft.storageSpec}
                                onChange={(e) =>
                                  updateDraft(draft.key, {
                                    storageSpec: e.target.value,
                                  })
                                }
                                placeholder="e.g. 512 GB NVMe"
                                maxLength={120}
                              />
                            </FormField>
                            <FormField
                              htmlFor={`${draft.key}-os`}
                              label="Operating System"
                            >
                              <Input
                                id={`${draft.key}-os`}
                                value={draft.operatingSystem}
                                onChange={(e) =>
                                  updateDraft(draft.key, {
                                    operatingSystem: e.target.value,
                                  })
                                }
                                placeholder="e.g. Windows 11 Pro"
                                maxLength={120}
                              />
                            </FormField>
                            <FormField
                              htmlFor={`${draft.key}-host`}
                              label="Hostname"
                            >
                              <Input
                                id={`${draft.key}-host`}
                                value={draft.hostname}
                                onChange={(e) =>
                                  updateDraft(draft.key, {
                                    hostname: e.target.value,
                                  })
                                }
                                maxLength={120}
                              />
                            </FormField>
                            <FormField htmlFor={`${draft.key}-ip`} label="IP Address">
                              <Input
                                id={`${draft.key}-ip`}
                                value={draft.ipAddress}
                                onChange={(e) =>
                                  updateDraft(draft.key, {
                                    ipAddress: e.target.value,
                                  })
                                }
                                maxLength={60}
                              />
                            </FormField>
                            <FormField
                              htmlFor={`${draft.key}-mac`}
                              label="MAC Address"
                            >
                              <Input
                                id={`${draft.key}-mac`}
                                value={draft.macAddress}
                                onChange={(e) =>
                                  updateDraft(draft.key, {
                                    macAddress: e.target.value,
                                  })
                                }
                                maxLength={60}
                              />
                            </FormField>
                          </div>
                        ) : specProfile !== "OTHER" ? (
                          <div className="grid gap-3 sm:grid-cols-3">
                            {CATEGORY_EXTRA_FIELDS[specProfile].map((field) => (
                              <FormField
                                key={field.key}
                                htmlFor={`${draft.key}-${field.key}`}
                                label={field.label}
                              >
                                <Input
                                  id={`${draft.key}-${field.key}`}
                                  value={draft.extraFields[field.key] ?? ""}
                                  onChange={(e) =>
                                    updateDraftExtra(
                                      draft.key,
                                      field.key,
                                      e.target.value,
                                    )
                                  }
                                  placeholder={field.placeholder}
                                />
                              </FormField>
                            ))}
                          </div>
                        ) : null}
                        <FormField
                          htmlFor={`${draft.key}-other-specs`}
                          label="Other Specifications"
                        >
                          <Input
                            id={`${draft.key}-other-specs`}
                            value={draft.otherSpecs}
                            onChange={(e) =>
                              updateDraft(draft.key, {
                                otherSpecs: e.target.value,
                              })
                            }
                            placeholder="Optional extra device specifications"
                          />
                        </FormField>
                      </div>

                      {/* Section D: Acquisition Information */}
                      <div className="space-y-2">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                          Section D · Acquisition Information
                        </p>
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                          <FormField
                            htmlFor={`${draft.key}-acq-cost`}
                            label="Acquisition Cost"
                          >
                            <Input
                              id={`${draft.key}-acq-cost`}
                              type="number"
                              min={0}
                              step="0.01"
                              value={draft.acquisitionCost}
                              onChange={(e) =>
                                updateDraft(draft.key, {
                                  acquisitionCost: e.target.value,
                                })
                              }
                            />
                          </FormField>
                          <FormField
                            htmlFor={`${draft.key}-currency`}
                            label="Currency"
                          >
                            <Input
                              id={`${draft.key}-currency`}
                              value={draft.currencyCode}
                              onChange={(e) =>
                                updateDraft(draft.key, {
                                  currencyCode: e.target.value.toUpperCase(),
                                })
                              }
                              maxLength={3}
                              pattern="^[A-Z]{3}$"
                            />
                          </FormField>
                          <FormField
                            htmlFor={`${draft.key}-acq-date`}
                            label="Acquisition Date"
                          >
                            <Input
                              id={`${draft.key}-acq-date`}
                              type="date"
                              value={draft.acquisitionDate}
                              onChange={(e) =>
                                updateDraft(draft.key, {
                                  acquisitionDate: e.target.value,
                                })
                              }
                            />
                          </FormField>
                          <FormField
                            htmlFor={`${draft.key}-cond`}
                            label="Initial Condition"
                          >
                            <Select
                              value={draft.initialCondition}
                              onValueChange={(v) =>
                                updateDraft(draft.key, {
                                  initialCondition: v as AssetCondition,
                                })
                              }
                            >
                              <SelectTrigger id={`${draft.key}-cond`}>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {CONDITIONS.map((cond) => (
                                  <SelectItem key={cond} value={cond}>
                                    {cond}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </FormField>
                          <FormField
                            htmlFor={`${draft.key}-w-start`}
                            label="Warranty Start Date"
                          >
                            <Input
                              id={`${draft.key}-w-start`}
                              type="date"
                              value={draft.warrantyStartDate}
                              onChange={(e) =>
                                updateDraft(draft.key, {
                                  warrantyStartDate: e.target.value,
                                })
                              }
                            />
                          </FormField>
                          <FormField
                            htmlFor={`${draft.key}-w-end`}
                            label="Warranty End Date"
                          >
                            <Input
                              id={`${draft.key}-w-end`}
                              type="date"
                              value={draft.warrantyExpiryDate}
                              onChange={(e) =>
                                updateDraft(draft.key, {
                                  warrantyExpiryDate: e.target.value,
                                })
                              }
                            />
                          </FormField>
                          <FormField
                            htmlFor={`${draft.key}-location`}
                            label="Initial Location"
                            className="sm:col-span-2"
                          >
                            {activeLocations.length > 0 ? (
                              <Select
                                value={draft.locationId || "__TEXT__"}
                                onValueChange={(v) => {
                                  const nextId =
                                    !v || v === "__TEXT__" ? "" : v;
                                  const chosen = activeLocations.find(
                                    (l) => String(l.id) === nextId,
                                  );
                                  updateDraft(draft.key, {
                                    locationId: nextId,
                                    location: chosen
                                      ? chosen.name
                                      : draft.location,
                                  });
                                }}
                              >
                                <SelectTrigger id={`${draft.key}-location`}>
                                  <SelectValue placeholder="Select structured location">
                                    {(val: string | null) => {
                                      if (!val || val === "__TEXT__") {
                                        return "Custom / Text Location";
                                      }
                                      const chosen = activeLocations.find(
                                        (l) => String(l.id) === String(val),
                                      );
                                      return chosen
                                        ? `${chosen.code} — ${chosen.name}`
                                        : "Select structured location";
                                    }}
                                  </SelectValue>
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="__TEXT__">
                                    Custom / Text Location
                                  </SelectItem>
                                  {activeLocations.map((l) => (
                                    <SelectItem key={l.id} value={String(l.id)}>
                                      {l.code} — {l.name}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            ) : (
                              <Input
                                id={`${draft.key}-location`}
                                value={draft.location}
                                onChange={(e) =>
                                  updateDraft(draft.key, {
                                    location: e.target.value,
                                  })
                                }
                                maxLength={180}
                                placeholder="HQ Vault / IT Stockroom"
                              />
                            )}
                          </FormField>
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <FormField
                            htmlFor={`${draft.key}-desc`}
                            label="Description"
                          >
                            <Textarea
                              id={`${draft.key}-desc`}
                              value={draft.description}
                              onChange={(e) =>
                                updateDraft(draft.key, {
                                  description: e.target.value,
                                })
                              }
                              rows={2}
                            />
                          </FormField>
                          <FormField
                            htmlFor={`${draft.key}-notes`}
                            label="Additional Notes"
                          >
                            <Textarea
                              id={`${draft.key}-notes`}
                              value={draft.notes}
                              onChange={(e) =>
                                updateDraft(draft.key, {
                                  notes: e.target.value,
                                })
                              }
                              rows={2}
                            />
                          </FormField>
                        </div>
                        <FormField
                          htmlFor={`${draft.key}-image`}
                          label="Asset Image (Optional — PNG or JPEG, max 10 MB)"
                        >
                          <div className="flex flex-wrap items-center gap-3 rounded-lg border border-dashed border-input bg-muted/20 p-3">
                            {draft.imagePreviewUrl ? (
                              <img
                                src={draft.imagePreviewUrl}
                                alt={`Preview for ${draft.name || `Device ${index + 1}`}`}
                                className="h-20 w-24 rounded-md border bg-white object-cover"
                              />
                            ) : null}
                            <div className="flex flex-wrap items-center gap-2">
                              <label
                                htmlFor={`${draft.key}-image`}
                                className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border bg-background px-3 py-1.5 text-xs font-medium hover:bg-accent"
                              >
                                <ImagePlus className="size-3.5" aria-hidden="true" />
                                <span>
                                  {draft.imageFile ? "Change Image" : "Add Image"}
                                </span>
                              </label>
                              <input
                                id={`${draft.key}-image`}
                                type="file"
                                accept="image/png,image/jpeg"
                                className="sr-only"
                                onChange={(e) => {
                                  const file = e.target.files?.[0] ?? null;
                                  handleSelectDeviceImage(draft.key, file);
                                  e.target.value = "";
                                }}
                              />
                              {draft.imageFile ? (
                                <>
                                  <span className="max-w-48 truncate text-xs text-muted-foreground">
                                    {draft.imageFile.name} (
                                    {Math.max(
                                      1,
                                      Math.round(draft.imageFile.size / 1024),
                                    )}{" "}
                                    KB)
                                  </span>
                                  <Button
                                    type="button"
                                    size="xs"
                                    variant="ghost"
                                    onClick={() =>
                                      handleClearDeviceImage(draft.key)
                                    }
                                  >
                                    <X className="size-3.5" aria-hidden="true" />
                                    <span>Remove</span>
                                  </Button>
                                </>
                              ) : (
                                <span className="text-xs text-muted-foreground">
                                  Shown alongside the description on the Asset
                                  Detail page.
                                </span>
                              )}
                            </div>
                          </div>
                        </FormField>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button type="submit" disabled={registering}>
                    {registering
                      ? "Registering..."
                      : deviceDrafts.length > 1
                        ? `Register ${deviceDrafts.length} Devices`
                        : "Register Asset"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      deviceDrafts.forEach((d) =>
                        revokePreviewUrl(d.imagePreviewUrl),
                      );
                      setSelectedItem(null);
                      setDeviceDrafts([]);
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}