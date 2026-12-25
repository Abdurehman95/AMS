"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, CheckCircle2, FileCheck2, PlusCircle } from "lucide-react";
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
  Asset,
  AssetCondition,
} from "@/entities/asset/model/asset.types";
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
  const [assetTag, setAssetTag] = useState("");
  const [assetName, setAssetName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [serialNumber, setSerialNumber] = useState("");
  const [model, setModel] = useState("");
  const [manufacturer, setManufacturer] = useState("");
  const [acquisitionDate, setAcquisitionDate] = useState("");
  const [acquisitionCost, setAcquisitionCost] = useState("");
  const [currencyCode, setCurrencyCode] = useState("ETB");
  const [initialCondition, setInitialCondition] =
    useState<AssetCondition>("NEW");
  const [hardwareModelId, setHardwareModelId] = useState("");
  const [locationId, setLocationId] = useState("");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [notes, setNotes] = useState("");
  const [warrantyExpiryDate, setWarrantyExpiryDate] = useState("");
  const [processor, setProcessor] = useState("");
  const [ramSpec, setRamSpec] = useState("");
  const [storageSpec, setStorageSpec] = useState("");
  const [operatingSystem, setOperatingSystem] = useState("");
  const [hostname, setHostname] = useState("");
  const [ipAddress, setIpAddress] = useState("");
  const [macAddress, setMacAddress] = useState("");
  const [registering, setRegistering] = useState(false);
  const [createdAsset, setCreatedAsset] = useState<Asset | null>(null);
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

  const buildSuggestedTag = (item: ReceivedItem, nextUnitNumber: number) => {
    const year = new Date().getFullYear();
    return item.quantity > 1
      ? `IT-${item.id}-${String(nextUnitNumber).padStart(3, "0")}-${year}`
      : `IT-${item.id}-${year}`;
  };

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

  const prefillRegistrationForm = (item: ReceivedItem) => {
    const registered = getRegisteredCount(item);
    setSelectedItem(item);
    setAssetName(item.itemName);
    setDescription(item.description ?? "");
    // Only prefill the line-level serial number for the first unit so subsequent units get unique serials
    setSerialNumber(registered === 0 ? item.serialNumber ?? "" : "");
    setModel(item.model ?? "");
    setManufacturer(item.manufacturer ?? "");
    if (item.itemCondition) {
      setInitialCondition(item.itemCondition);
    }
    setAcquisitionDate(item.receivedDate ?? "");
    setAcquisitionCost(
      item.unitCost !== null ? String(item.unitCost) : "",
    );
    setAssetTag(buildSuggestedTag(item, registered + 1));
    setHostname("");
    setIpAddress("");
    setMacAddress("");
    if (selectedItem?.id !== item.id) {
      setHardwareModelId("");
      setProcessor("");
      setRamSpec("");
      setStorageSpec("");
      setOperatingSystem("");
    }
    if (!categoryId && activeCategories.length > 0) {
      setCategoryId(String(activeCategories[0].id));
    }
    requestAnimationFrame(() => {
      registrationFormRef.current?.scrollIntoView?.({
        behavior: "smooth",
        block: "nearest",
      });
    });
  };

  const handleRegisterAsset = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedItem || !effectiveCategoryId) {
      setErrorMsg("Select an eligible received item and an active category.");
      return;
    }
    if (!hardwareModelId) {
      setErrorMsg(
        "Select an active Hardware Model template before registering. Create reusable laptop/desktop models in Models & Locations if none exist.",
      );
      return;
    }
    setErrorMsg(null);
    setRegistering(true);
    try {
      const res = await assetServiceClient.registerAsset({
        receivedItemId: selectedItem.id,
        assetTag: assetTag.trim(),
        name: assetName.trim(),
        categoryId: Number(effectiveCategoryId),
        description: description.trim() || undefined,
        serialNumber: serialNumber.trim() || undefined,
        model: model.trim() || undefined,
        manufacturer: manufacturer.trim() || undefined,
        acquisitionDate: acquisitionDate || undefined,
        acquisitionCost:
          acquisitionCost.trim() !== ""
            ? Number.parseFloat(acquisitionCost)
            : undefined,
        currencyCode: currencyCode.trim().toUpperCase() || undefined,
        initialCondition,
        location: location.trim() || undefined,
        hardwareModelId: Number(hardwareModelId),
        locationId: locationId ? Number(locationId) : undefined,
        notes: notes.trim() || undefined,
        warrantyExpiryDate: warrantyExpiryDate || undefined,
        processor: processor.trim() || undefined,
        ramSpec: ramSpec.trim() || undefined,
        storageSpec: storageSpec.trim() || undefined,
        operatingSystem: operatingSystem.trim() || undefined,
        hostname: hostname.trim() || undefined,
        ipAddress: ipAddress.trim() || undefined,
        macAddress: macAddress.trim() || undefined,
      });
      const prevRegistered = getRegisteredCount(selectedItem);
      const nextRegistered = prevRegistered + 1;
      const remainingAfter = Math.max(0, selectedItem.quantity - nextRegistered);

      setCreatedAsset(res.data);
      setSerialNumber("");
      setHostname("");
      setIpAddress("");
      setMacAddress("");

      if (remainingAfter > 0) {
        const updatedItem: ReceivedItem = {
          ...selectedItem,
          qualifiedAssetId: selectedItem.qualifiedAssetId ?? res.data.id,
          registeredAssetCount: nextRegistered,
          remainingAssetQuantity: remainingAfter,
        };
        setSelectedItem(updatedItem);
        setAssetTag(buildSuggestedTag(updatedItem, nextRegistered + 1));
        notify({
          tone: "success",
          title: `Asset ${res.data.assetTag} registered (${nextRegistered}/${selectedItem.quantity})`,
          description: `${remainingAfter} unit(s) remaining on "${selectedItem.itemName}". Form is ready for the next physical unit.`,
        });
      } else {
        setSelectedItem(null);
        setAssetTag("");
        setAssetName("");
        setModel("");
        setManufacturer("");
        setDescription("");
        setNotes("");
        setLocation("");
        setHardwareModelId("");
        setLocationId("");
        setWarrantyExpiryDate("");
        setProcessor("");
        setRamSpec("");
        setStorageSpec("");
        setOperatingSystem("");
        notify({
          tone: "success",
          title: "All verified units registered",
          description: `Asset ${res.data.assetTag} saved (${nextRegistered}/${selectedItem.quantity}). All units from "${selectedItem.itemName}" are now in the Asset Register.`,
        });
      }
      await queryClient.invalidateQueries({
        queryKey: ["dashboard", "received-items"],
      });
      await queryClient.invalidateQueries({ queryKey: ["dashboard", "assets"] });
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
            <p className="font-mono font-semibold text-[#252B35]">
              {registered} / {row.quantity} registered
            </p>
            <p className="text-[#0756A5]">{remaining} remaining</p>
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

      {createdAsset ? (
        <FeedbackBanner
          tone="success"
          title={`Asset ${createdAsset.assetTag} Registered (${createdAsset.status})`}
          description={`Persisted "${createdAsset.name}" in Asset Register. Next step: inspect asset record or assign to a department custodian.`}
        />
      ) : null}

      {createdAsset ? (
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/assets/${createdAsset.id}`}
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
          >
            <span>Open Asset #{createdAsset.assetTag}</span>
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
          <Link
            href="/assets/assignments"
            className="inline-flex items-center gap-1.5 rounded-md border bg-background px-3 py-1.5 text-xs font-medium hover:bg-accent"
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
          <CardDescription>
            Store items verified as acceptable await Asset Officer classification (`FIXED_ASSET`, `INVENTORY_ITEM`, or `REJECTED`).
          </CardDescription>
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
          <CardDescription>
            Items qualified as `FIXED_ASSET` with remaining unregistered units. Each physical device receives its own unique asset tag and serial number.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {canRegister && eligibleForRegistration.length > 0 && !selectedItem ? (
            <FeedbackBanner
              tone="info"
              title={`${eligibleForRegistration.length} qualified Fixed Asset item(s) ready to register`}
              description="Qualified items do not enter the Asset Register (or Assignments / Transfers / Disposals) until you click 'Prepare Registration' and submit the registration form."
            />
          ) : null}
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
          <CardHeader>
            <CardTitle className="text-base">
              Register Fixed Asset from Item #{selectedItem.id} ({selectedItem.itemName}) — Unit{" "}
              {getRegisteredCount(selectedItem) + 1} of {selectedItem.quantity}
            </CardTitle>
            <CardDescription>
              `POST /api/v1/assets` — {getRemainingCount(selectedItem)} unit(s) remaining to register from this verified batch line. Enter a unique asset tag and serial number for each physical device.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleRegisterAsset} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <FormField htmlFor="reg-tag" label="Asset Tag" required>
                  <Input
                    id="reg-tag"
                    value={assetTag}
                    onChange={(e) => setAssetTag(e.target.value)}
                    maxLength={60}
                    required
                  />
                </FormField>
                <FormField htmlFor="reg-name" label="Asset Name" required>
                  <Input
                    id="reg-name"
                    value={assetName}
                    onChange={(e) => setAssetName(e.target.value)}
                    maxLength={180}
                    required
                  />
                </FormField>
                <FormField htmlFor="reg-category" label="Asset Category" required>
                  <Select value={effectiveCategoryId} onValueChange={(v) => v && setCategoryId(v)}>
                    <SelectTrigger id="reg-category">
                      <SelectValue placeholder="Select active category">
                        {(val: string | null) => {
                          const cat = activeCategories.find(
                            (c) => String(c.id) === String(val),
                          );
                          return cat
                            ? `${cat.code} — ${cat.name}`
                            : "Select active category";
                        }}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {activeCategories.map((cat) => (
                        <SelectItem key={cat.id} value={String(cat.id)}>
                          {cat.code} — {cat.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>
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
                      setModel(chosen.modelName);
                      setManufacturer(chosen.manufacturer);
                      setProcessor(chosen.defaultProcessor ?? "");
                      setRamSpec(chosen.defaultRamSpec ?? "");
                      setStorageSpec(chosen.defaultStorageSpec ?? "");
                      setOperatingSystem(chosen.defaultOperatingSystem ?? "");
                    }}
                  />
                </FormField>
                <FormField htmlFor="reg-serial" label="Serial Number">
                  <Input
                    id="reg-serial"
                    value={serialNumber}
                    onChange={(e) => setSerialNumber(e.target.value)}
                    maxLength={120}
                  />
                </FormField>
                <FormField htmlFor="reg-model" label="Model">
                  <Input
                    id="reg-model"
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    maxLength={100}
                  />
                </FormField>
                <FormField htmlFor="reg-mfg" label="Manufacturer">
                  <Input
                    id="reg-mfg"
                    value={manufacturer}
                    onChange={(e) => setManufacturer(e.target.value)}
                    maxLength={100}
                  />
                </FormField>
                <FormField htmlFor="reg-acq-date" label="Acquisition Date">
                  <Input
                    id="reg-acq-date"
                    type="date"
                    value={acquisitionDate}
                    onChange={(e) => setAcquisitionDate(e.target.value)}
                  />
                </FormField>
                <FormField htmlFor="reg-acq-cost" label="Acquisition Cost">
                  <Input
                    id="reg-acq-cost"
                    type="number"
                    min={0}
                    step="0.01"
                    value={acquisitionCost}
                    onChange={(e) => setAcquisitionCost(e.target.value)}
                  />
                </FormField>
                <FormField htmlFor="reg-currency" label="Currency Code (ISO 3-letter)">
                  <Input
                    id="reg-currency"
                    value={currencyCode}
                    onChange={(e) => setCurrencyCode(e.target.value.toUpperCase())}
                    maxLength={3}
                    pattern="^[A-Z]{3}$"
                  />
                </FormField>
                <FormField htmlFor="reg-cond" label="Initial Condition">
                  <Select
                    value={initialCondition}
                    onValueChange={(v) => setInitialCondition(v as AssetCondition)}
                  >
                    <SelectTrigger id="reg-cond">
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
                <FormField htmlFor="reg-location" label="Initial Location">
                  {activeLocations.length > 0 ? (
                    <Select
                      value={locationId || "__TEXT__"}
                      onValueChange={(v) => {
                        const nextId = !v || v === "__TEXT__" ? "" : v;
                        setLocationId(nextId);
                        const chosen = activeLocations.find(
                          (l) => String(l.id) === nextId,
                        );
                        if (chosen) {
                          setLocation(chosen.name);
                        }
                      }}
                    >
                      <SelectTrigger id="reg-location">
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
                        <SelectItem value="__TEXT__">Custom / Text Location</SelectItem>
                        {activeLocations.map((l) => (
                          <SelectItem key={l.id} value={String(l.id)}>
                            {l.code} — {l.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <Input
                      id="reg-location"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      maxLength={180}
                      placeholder="HQ Vault / IT Stockroom"
                    />
                  )}
                </FormField>
                <FormField htmlFor="reg-warranty" label="Warranty Expiry Date">
                  <Input
                    id="reg-warranty"
                    type="date"
                    value={warrantyExpiryDate}
                    onChange={(e) => setWarrantyExpiryDate(e.target.value)}
                  />
                </FormField>
              </div>
              <div className="rounded-lg border bg-muted/20 p-3">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  IT Hardware Technical Specifications
                </p>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <FormField htmlFor="reg-cpu" label="Processor">
                    <Input
                      id="reg-cpu"
                      value={processor}
                      onChange={(e) => setProcessor(e.target.value)}
                      placeholder="Intel Core Ultra 7 / EPYC"
                      maxLength={150}
                    />
                  </FormField>
                  <FormField htmlFor="reg-ram" label="RAM Specification">
                    <Input
                      id="reg-ram"
                      value={ramSpec}
                      onChange={(e) => setRamSpec(e.target.value)}
                      placeholder="32GB DDR5"
                      maxLength={80}
                    />
                  </FormField>
                  <FormField htmlFor="reg-storage" label="Storage">
                    <Input
                      id="reg-storage"
                      value={storageSpec}
                      onChange={(e) => setStorageSpec(e.target.value)}
                      placeholder="1TB NVMe SSD"
                      maxLength={120}
                    />
                  </FormField>
                  <FormField htmlFor="reg-os" label="Operating System">
                    <Input
                      id="reg-os"
                      value={operatingSystem}
                      onChange={(e) => setOperatingSystem(e.target.value)}
                      placeholder="Windows 11 Pro / Ubuntu 24.04"
                      maxLength={120}
                    />
                  </FormField>
                  <FormField htmlFor="reg-hostname" label="Hostname">
                    <Input
                      id="reg-hostname"
                      value={hostname}
                      onChange={(e) => setHostname(e.target.value)}
                      placeholder="eng-lt-01.corp.local"
                      maxLength={120}
                    />
                  </FormField>
                  <FormField htmlFor="reg-ip" label="IP Address">
                    <Input
                      id="reg-ip"
                      value={ipAddress}
                      onChange={(e) => setIpAddress(e.target.value)}
                      placeholder="10.20.1.44"
                      maxLength={60}
                    />
                  </FormField>
                  <FormField htmlFor="reg-mac" label="MAC Address">
                    <Input
                      id="reg-mac"
                      value={macAddress}
                      onChange={(e) => setMacAddress(e.target.value)}
                      placeholder="AA:BB:CC:DD:EE:01"
                      maxLength={60}
                    />
                  </FormField>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <FormField htmlFor="reg-desc" label="Description">
                  <Textarea
                    id="reg-desc"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={2}
                  />
                </FormField>
                <FormField htmlFor="reg-notes" label="Registration Notes">
                  <Textarea
                    id="reg-notes"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={2}
                  />
                </FormField>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="submit" disabled={registering}>
                  {registering ? "Registering..." : "Register Fixed Asset"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setSelectedItem(null)}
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