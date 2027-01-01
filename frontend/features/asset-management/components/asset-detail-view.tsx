"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Download,
  FileText,
  History,
  Upload,
  Wrench,
} from "lucide-react";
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
  AssetCondition,
  AssetDocument,
} from "@/entities/asset/model/asset.types";
import { useAuth } from "@/features/authentication/hooks/use-auth";
import { hasRole, hasUserPermission } from "@/features/authentication/utils/roles";
import { formatQueryError, resolveErrorMessage } from "@/features/dashboards/shared/format-error";
import { HardwareModelPicker } from "@/features/itam-ops/hardware-model-picker";
import { assetServiceClient } from "@/services/asset-service";
import { itamOpsServiceClient } from "@/services/itam-ops-service";
import { maintenanceServiceClient } from "@/services/maintenance-service";
import { AssetBarcodeLabel } from "@/shared/components/branding/asset-barcode-label";
import {
  DataTable,
  type DataTableColumn,
} from "@/shared/components/data-display/data-table";
import { EmptyState } from "@/shared/components/feedback/empty-state";
import { ErrorState } from "@/shared/components/feedback/error-state";
import { FeedbackBanner } from "@/shared/components/feedback/feedback-banner";
import { LoadingState } from "@/shared/components/feedback/loading-state";
import { FormField } from "@/shared/components/forms/form-field";
import {
  Pagination,
  paginateClientItems,
  usePagination,
} from "@/shared/components/pagination";
import {
  WorkflowStatusBadge,
  describeAssetStatus,
} from "@/shared/components/workflow/status-helpers";
import {
  dashboardQueryKeys,
  useAssetQuery,
} from "@/shared/hooks/use-dashboard-queries";
import { useToast } from "@/shared/providers/ToastProvider";

export type AssetDetailMode = "officer" | "custodian" | "auditor";

interface AssetDetailViewProps {
  assetId: number;
  mode: AssetDetailMode;
  backHref: string;
}

const CONDITIONS: readonly AssetCondition[] = [
  "NEW",
  "GOOD",
  "FAIR",
  "POOR",
  "DAMAGED",
];

function AssetImagePreview({
  assetId,
  document,
  assetName,
}: {
  assetId: number;
  document: AssetDocument;
  assetName: string;
}) {
  const [loaded, setLoaded] = useState<{ docId: number; url: string } | null>(
    null,
  );
  const [failedDocId, setFailedDocId] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    assetServiceClient
      .getAssetDocumentBlob(assetId, document.id)
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setLoaded({ docId: document.id, url: objectUrl });
      })
      .catch(() => {
        if (!active) return;
        setFailedDocId(document.id);
      });

    return () => {
      active = false;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [assetId, document.id]);

  if (failedDocId === document.id) {
    return null;
  }

  const imageUrl = loaded?.docId === document.id ? loaded.url : null;
  const uploadedLabel = document.uploadedAt
    ? new Date(document.uploadedAt).toLocaleDateString()
    : null;

  return (
    <div className="flex h-full flex-col rounded-xl border bg-muted/15 p-3">
      <p className="mb-2.5 text-xs font-semibold text-foreground">
        Device Image (Registered Hardware)
      </p>
      <div className="flex min-h-52 flex-1 items-center justify-center overflow-hidden rounded-lg border bg-white">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={`${assetName} photo`}
            className="h-full max-h-72 w-full object-cover"
          />
        ) : (
          <div className="flex h-52 w-full items-center justify-center text-[11px] text-muted-foreground">
            Loading image...
          </div>
        )}
      </div>
      <p className="mt-2 truncate text-center text-[11px] text-muted-foreground">
        {uploadedLabel
          ? `Registered Asset Photograph — Uploaded ${uploadedLabel}`
          : document.fileName}
      </p>
    </div>
  );
}

export function AssetDetailView({
  assetId,
  mode,
  backHref,
}: AssetDetailViewProps) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { notify } = useToast();
  const roles = user?.roles ?? [];

  const canEditAsset = mode === "officer" && hasRole(roles, "ASSET_OFFICER");
  const canReadModels =
    canEditAsset && hasUserPermission(user, "HARDWARE_MODEL_READ");
  const canChangeCondition =
    mode === "officer" &&
    (hasRole(roles, "ASSET_OFFICER") || hasRole(roles, "WORKSHOP_TECHNICIAN"));
  const canViewLifecycle =
    mode === "officer" || mode === "auditor"
      ? hasRole(roles, "ASSET_OFFICER") ||
        hasRole(roles, "AUDITOR") ||
        hasRole(roles, "AUTHORIZED_MANAGER") ||
        hasRole(roles, "SYSTEM_ADMIN")
      : false;

  const condPagination = usePagination(10);
  const assignPagination = usePagination(10);
  const docsPagination = usePagination(10);
  const maintPagination = usePagination(10);
  const lifecyclePagination = usePagination(10);

  const assetQuery = useAssetQuery(assetId);
  const documentsQuery = useQuery({
    queryKey: dashboardQueryKeys.assetDocuments(assetId),
    queryFn: async () =>
      (await assetServiceClient.listAssetDocuments(assetId)).data,
    enabled: Number.isFinite(assetId) && assetId > 0,
  });
  const conditionQuery = useQuery({
    queryKey: dashboardQueryKeys.assetConditionHistory(assetId, {
      page: condPagination.page,
      size: condPagination.size,
    }),
    queryFn: async () =>
      (
        await assetServiceClient.listConditionHistory(assetId, {
          page: condPagination.page,
          size: condPagination.size,
        })
      ).data,
    enabled: Number.isFinite(assetId) && assetId > 0,
  });
  const assignmentsQuery = useQuery({
    queryKey: dashboardQueryKeys.assetAssignments(assetId, {
      page: assignPagination.page,
      size: assignPagination.size,
    }),
    queryFn: async () =>
      (
        await assetServiceClient.listAssetAssignments(assetId, {
          page: assignPagination.page,
          size: assignPagination.size,
        })
      ).data,
    enabled: Number.isFinite(assetId) && assetId > 0,
  });
  const maintenanceQuery = useQuery({
    queryKey: dashboardQueryKeys.assetMaintenanceHistory(assetId),
    queryFn: async () =>
      (await maintenanceServiceClient.getAssetMaintenanceHistory(assetId)).data,
    enabled: Number.isFinite(assetId) && assetId > 0,
  });
  const lifecycleQuery = useQuery({
    queryKey: dashboardQueryKeys.assetLifecycleHistory(assetId),
    queryFn: async () =>
      (await assetServiceClient.getLifecycleHistory(assetId)).data,
    enabled: canViewLifecycle && Number.isFinite(assetId) && assetId > 0,
  });
  const paginatedDocs = paginateClientItems(
    documentsQuery.data ?? [],
    docsPagination.page,
    docsPagination.size,
  );
  const paginatedMaint = paginateClientItems(
    maintenanceQuery.data ?? [],
    maintPagination.page,
    maintPagination.size,
  );
  const paginatedLifecycle = paginateClientItems(
    lifecycleQuery.data ?? [],
    lifecyclePagination.page,
    lifecyclePagination.size,
  );
  const auditorReportQuery = { isLoading: false };

  // Officer metadata edit state
  const [metaName, setMetaName] = useState("");
  const [metaLocation, setMetaLocation] = useState("");
  const [metaDescription, setMetaDescription] = useState("");
  const [metaNotes, setMetaNotes] = useState("");
  const [selectedModelId, setSelectedModelId] = useState("");
  const [savingModelLink, setSavingModelLink] = useState(false);
  const [metaInitializedFor, setMetaInitializedFor] = useState<number | null>(
    null,
  );
  const [savingMeta, setSavingMeta] = useState(false);

  const hardwareModelsQuery = useQuery({
    queryKey: ["itam-ops", "hardware-models", "asset-link-picker"],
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

  // Condition change state
  const [newCondition, setNewCondition] = useState<AssetCondition>("GOOD");
  const [conditionRemarks, setConditionRemarks] = useState("");
  const [savingCondition, setSavingCondition] = useState(false);

  // Document upload state
  const [documentType, setDocumentType] = useState("ASSET_IMAGE");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [downloadingDocId, setDownloadingDocId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  if (assetQuery.isLoading) {
    return <LoadingState label="Loading asset record and lifecycle history..." />;
  }

  if (assetQuery.isError || !assetQuery.data) {
    return (
      <div className="space-y-4">
        <Link
          href={backHref}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          <span>Back</span>
        </Link>
        <ErrorState
          title="Unable to load asset record"
          message={resolveErrorMessage(assetQuery.error)}
          onRetry={() => void assetQuery.refetch()}
        />
      </div>
    );
  }

  const asset = assetQuery.data;
  const docs = documentsQuery.data ?? [];
  const assetImageDoc =
    docs.find((doc) => doc.documentType.toUpperCase() === "ASSET_IMAGE") ??
    docs.find(
      (doc) =>
        doc.documentType.toUpperCase() !== "CHECKIN_PHOTO" &&
        (doc.contentType === "image/png" || doc.contentType === "image/jpeg"),
    );

  if (metaInitializedFor !== asset.id) {
    setMetaInitializedFor(asset.id);
    setMetaName(asset.name);
    setMetaLocation(asset.location ?? "");
    setMetaDescription(asset.description ?? "");
    setMetaNotes(asset.notes ?? "");
    setSelectedModelId(asset.hardwareModelId ? String(asset.hardwareModelId) : "");
    setNewCondition(asset.currentCondition);
  }

  const handleLinkHardwareModel = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedModelId) {
      setActionError("Select an active compatible hardware model to link.");
      return;
    }
    setActionError(null);
    setSavingModelLink(true);
    try {
      await assetServiceClient.updateAssetMetadata(asset.id, {
        hardwareModelId: Number(selectedModelId),
      });
      notify({
        tone: "success",
        title: "Hardware model linked",
        description: `${asset.assetTag} is now linked without changing its status, history, location, or custody.`,
      });
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: dashboardQueryKeys.asset(asset.id),
        }),
        queryClient.invalidateQueries({
          queryKey: ["dashboard", "assets"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["itam-ops", "hardware-models"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["itam-ops", "onboarding-kits"],
        }),
      ]);
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setActionError(msg);
      notify({
        tone: "destructive",
        title: "Model linking failed",
        description: msg,
      });
    } finally {
      setSavingModelLink(false);
    }
  };

  const handleSaveMetadata = async (event: FormEvent) => {
    event.preventDefault();
    setActionError(null);
    setSavingMeta(true);
    try {
      await assetServiceClient.updateAssetMetadata(asset.id, {
        name: metaName.trim() || undefined,
        location: metaLocation.trim() || undefined,
        description: metaDescription.trim() || undefined,
        notes: metaNotes.trim() || undefined,
      });
      notify({
        tone: "success",
        title: "Asset metadata updated",
        description: `Updated ${asset.assetTag} (${metaName.trim()}).`,
      });
      await queryClient.invalidateQueries({
        queryKey: dashboardQueryKeys.asset(asset.id),
      });
      await queryClient.invalidateQueries({
        queryKey: ["dashboard", "assets"],
      });
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setActionError(msg);
      notify({ tone: "destructive", title: "Metadata update failed", description: msg });
    } finally {
      setSavingMeta(false);
    }
  };

  const handleChangeCondition = async (event: FormEvent) => {
    event.preventDefault();
    if (!conditionRemarks.trim()) {
      setActionError("Remarks are required when updating asset condition.");
      return;
    }
    setActionError(null);
    setSavingCondition(true);
    try {
      await assetServiceClient.changeCondition(asset.id, {
        newCondition,
        remarks: conditionRemarks.trim(),
        source: "MANUAL",
      });
      setConditionRemarks("");
      notify({
        tone: "success",
        title: "Condition updated",
        description: `Asset condition transitioned to ${newCondition}.`,
      });
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: dashboardQueryKeys.asset(asset.id),
        }),
        queryClient.invalidateQueries({
          queryKey: ["dashboard", "assets"],
        }),
        queryClient.invalidateQueries({
          queryKey: dashboardQueryKeys.assetConditionHistory(asset.id),
        }),
        queryClient.invalidateQueries({
          queryKey: dashboardQueryKeys.assetLifecycleHistory(asset.id),
        }),
      ]);
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setActionError(msg);
      notify({ tone: "destructive", title: "Condition update failed", description: msg });
    } finally {
      setSavingCondition(false);
    }
  };

  const handleUploadDocument = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedFile || !documentType.trim()) {
      setActionError("Provide both a document type and a valid file (max 10 MB).");
      return;
    }
    setActionError(null);
    setUploadingDoc(true);
    try {
      await assetServiceClient.uploadAssetDocument(
        asset.id,
        documentType.trim(),
        selectedFile,
      );
      setSelectedFile(null);
      notify({
        tone: "success",
        title: "Document uploaded",
        description: `${selectedFile.name} attached to ${asset.assetTag}.`,
      });
      await queryClient.invalidateQueries({
        queryKey: dashboardQueryKeys.assetDocuments(asset.id),
      });
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setActionError(msg);
      notify({ tone: "destructive", title: "Upload failed", description: msg });
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleDownloadDocument = async (doc: AssetDocument) => {
    setActionError(null);
    setDownloadingDocId(doc.id);
    try {
      await assetServiceClient.downloadAssetDocument(
        asset.id,
        doc.id,
        doc.fileName,
      );
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setActionError(msg);
      notify({ tone: "destructive", title: "Download failed", description: msg });
    } finally {
      setDownloadingDocId(null);
    }
  };

  const documentColumns: readonly DataTableColumn<AssetDocument>[] = [
    {
      key: "type",
      header: "Type",
      cell: (row) => <WorkflowStatusBadge status={row.documentType} />,
    },
    {
      key: "name",
      header: "File Name",
      cell: (row) => (
        <div>
          <p className="font-medium">{row.fileName}</p>
          <p className="font-mono text-[11px] text-muted-foreground">
            {row.contentType} · {Math.max(1, Math.round(row.sizeBytes / 1024))} KB
          </p>
        </div>
      ),
    },
    {
      key: "uploadedBy",
      header: "Uploaded By",
      cell: (row) => <span className="font-mono text-xs">{row.uploadedBy}</span>,
    },
    {
      key: "action",
      header: "Download",
      cell: (row) => (
        <Button
          type="button"
          size="xs"
          variant="outline"
          disabled={downloadingDocId === row.id}
          onClick={() => void handleDownloadDocument(row)}
        >
          <Download className="size-3.5" aria-hidden="true" />
          <span>{downloadingDocId === row.id ? "Downloading..." : "Download"}</span>
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={backHref}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          <span>Back to Asset List</span>
        </Link>

        {mode === "custodian" && asset.status !== "DISPOSED" ? (
          <div className="flex flex-wrap gap-2">
            {asset.status === "ASSIGNED" ? (
              <Link
                href={`/custodian/requests?assetId=${asset.id}&tab=transfer`}
                className="inline-flex items-center gap-1.5 rounded-md border bg-background px-3 py-1.5 text-xs font-medium hover:bg-accent"
              >
                Request Transfer
              </Link>
            ) : null}
            {["REGISTERED", "AVAILABLE", "ASSIGNED"].includes(asset.status) ? (
              <Link
                href={`/custodian/requests?assetId=${asset.id}&tab=issue`}
                className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
              >
                <Wrench className="size-3.5" aria-hidden="true" />
                <span>Report Maintenance Issue</span>
              </Link>
            ) : null}
          </div>
        ) : null}
      </div>

      {actionError ? (
        <FeedbackBanner
          tone="destructive"
          title="Operation could not be completed"
          description={actionError}
        />
      ) : null}

      {/* Summary Identity Card */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-primary tabular-nums">
                {asset.assetTag}
              </p>
              <CardTitle className="mt-1 text-xl">{asset.name}</CardTitle>
              <CardDescription>
                {asset.categoryCode} · {asset.categoryName} ·{" "}
                {describeAssetStatus(asset.status)}
              </CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              <WorkflowStatusBadge status={asset.status} />
              <WorkflowStatusBadge status={asset.currentCondition} />
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div
            className={
              assetImageDoc
                ? "grid gap-4 lg:grid-cols-[minmax(280px,360px)_1fr] lg:items-stretch"
                : ""
            }
          >
            {assetImageDoc ? (
              <AssetImagePreview
                assetId={asset.id}
                document={assetImageDoc}
                assetName={asset.name}
              />
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-lg border p-3 text-xs">
                <p className="text-muted-foreground">Department</p>
                <p className="mt-1 font-medium">
                  {asset.currentDepartmentCode ?? "Unassigned"}
                </p>
              </div>
              <div className="rounded-lg border p-3 text-xs">
                <p className="text-muted-foreground">
                  Current Custodian (`sub`)
                </p>
                <p className="mt-1 break-all font-mono font-medium">
                  {asset.currentCustodianSubjectId ?? "None"}
                </p>
              </div>
              <div className="rounded-lg border p-3 text-xs">
                <p className="text-muted-foreground">Location</p>
                <p className="mt-1 font-medium">
                  {asset.location ?? "Not specified"}
                </p>
              </div>
              <div className="rounded-lg border p-3 text-xs">
                <p className="text-muted-foreground">Acquisition</p>
                <p className="mt-1 font-medium">
                  {asset.acquisitionDate ?? "—"}
                  {asset.acquisitionCost !== null
                    ? ` · ${asset.acquisitionCost.toLocaleString()} ${asset.currencyCode ?? ""}`
                    : ""}
                </p>
              </div>
              <div className="rounded-lg border border-[#04264A]/20 bg-[#04264A]/5 p-3 text-xs sm:col-span-2">
                <p className="font-semibold text-[#04264A]">
                  Hardware Model (Reusable Specification)
                </p>
                {asset.hardwareModelId ? (
                  <div className="mt-1 space-y-0.5">
                    <p className="font-semibold text-foreground">
                      {asset.manufacturer ? `${asset.manufacturer} ` : ""}
                      {asset.hardwareModelName} ({asset.hardwareModelCode})
                    </p>
                    <p className="text-muted-foreground">
                      Linked catalog template #{asset.hardwareModelId} ·{" "}
                      {asset.categoryName}
                    </p>
                  </div>
                ) : (
                  <p className="mt-1 font-medium text-[#9A4802]">
                    Not linked to a hardware model yet. Link an active model
                    below so Onboarding Kits can count this device.
                  </p>
                )}
              </div>
              <div className="rounded-lg border p-3 text-xs sm:col-span-2">
                <p className="font-semibold text-foreground">
                  Physical Asset (Individual Device)
                </p>
                <p className="mt-1 font-medium">
                  {[
                    `Tag ${asset.assetTag}`,
                    asset.serialNumber
                      ? `S/N ${asset.serialNumber}`
                      : "No serial",
                    asset.model,
                    asset.manufacturer,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              <div className="rounded-lg border p-3 text-xs sm:col-span-2 lg:col-span-4">
                <p className="text-muted-foreground">Description & Notes</p>
                <p className="mt-1 whitespace-pre-wrap text-foreground">
                  {asset.description ||
                    asset.notes ||
                    "No description recorded."}
                </p>
              </div>
            </div>
          </div>

          {(asset.processor ||
            asset.ramSpec ||
            asset.storageSpec ||
            asset.operatingSystem ||
            asset.hostname ||
            asset.ipAddress ||
            asset.macAddress ||
            asset.warrantyExpiryDate) ? (
            <div className="rounded-lg border bg-muted/20 p-3 text-xs">
              <p className="font-semibold uppercase tracking-wide text-muted-foreground">
                IT Hardware Technical Specifications
              </p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <span className="text-muted-foreground">Processor: </span>
                  <span className="font-medium">{asset.processor ?? "—"}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">RAM: </span>
                  <span className="font-medium">{asset.ramSpec ?? "—"}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Storage: </span>
                  <span className="font-medium">{asset.storageSpec ?? "—"}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">OS: </span>
                  <span className="font-medium">{asset.operatingSystem ?? "—"}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Hostname: </span>
                  <span className="font-mono font-medium">{asset.hostname ?? "—"}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">IP Address: </span>
                  <span className="font-mono font-medium">{asset.ipAddress ?? "—"}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">MAC Address: </span>
                  <span className="font-mono font-medium">{asset.macAddress ?? "—"}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Warranty Expiry: </span>
                  <span className="font-medium">{asset.warrantyExpiryDate ?? "—"}</span>
                </div>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* Barcode Label Card */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Asset Identification Barcode (Code 128)
          </CardTitle>
          <CardDescription>
            Standard Code 128 label for camera-based Asset Check-In identification
            and physical asset tagging.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <AssetBarcodeLabel
            assetTag={asset.assetTag}
            assetName={asset.name}
            serialNumber={asset.serialNumber}
          />
        </CardContent>
      </Card>

      {/* Existing Asset Hardware Model Linking */}
      {canEditAsset && asset.status !== "DISPOSED" ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Link Existing Asset to Hardware Model
            </CardTitle>
            <CardDescription>
              Associate this physical asset with an active {asset.categoryName}{" "}
              hardware model template. Asset
              tag, serial number, location, acquisition info, assignment history,
              and availability status remain unchanged.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleLinkHardwareModel}
              className="flex flex-col gap-3 sm:flex-row sm:items-end"
            >
              <div className="flex-1">
                <FormField
                  htmlFor="link-hw-model"
                  label={`Active ${asset.categoryName} Hardware Model`}
                  required
                >
                  <HardwareModelPicker
                    id="link-hw-model"
                    ariaLabel="Link Hardware Model"
                    models={hardwareModelsQuery.data?.content ?? []}
                    categoryFilterId={asset.categoryId}
                    value={selectedModelId}
                    isLoading={hardwareModelsQuery.isLoading}
                    isError={hardwareModelsQuery.isError}
                    error={hardwareModelsQuery.error}
                    permissionMissing={!canReadModels}
                    onRetry={() => void hardwareModelsQuery.refetch()}
                    placeholder="Select compatible active hardware model..."
                    onSelect={(chosen) =>
                      setSelectedModelId(chosen ? String(chosen.id) : "")
                    }
                  />
                </FormField>
              </div>
              <Button
                type="submit"
                disabled={savingModelLink || !selectedModelId}
              >
                {savingModelLink ? "Linking..." : "Save Model Link"}
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {/* Officer Edit & Condition Controls */}
      {(canEditAsset || canChangeCondition) && asset.status !== "DISPOSED" ? (
        <div className="grid gap-6 lg:grid-cols-2">
          {canEditAsset ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Update Asset Metadata</CardTitle>
                <CardDescription>
                  Authorized Asset Officer update
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSaveMetadata} className="space-y-3">
                  <FormField htmlFor="meta-name" label="Asset Name" required>
                    <Input
                      id="meta-name"
                      value={metaName}
                      onChange={(e) => setMetaName(e.target.value)}
                      required
                    />
                  </FormField>
                  <FormField htmlFor="meta-location" label="Physical Location">
                    <Input
                      id="meta-location"
                      value={metaLocation}
                      onChange={(e) => setMetaLocation(e.target.value)}
                    />
                  </FormField>
                  <FormField htmlFor="meta-desc" label="Description">
                    <Textarea
                      id="meta-desc"
                      value={metaDescription}
                      onChange={(e) => setMetaDescription(e.target.value)}
                      rows={2}
                    />
                  </FormField>
                  <FormField htmlFor="meta-notes" label="Notes">
                    <Textarea
                      id="meta-notes"
                      value={metaNotes}
                      onChange={(e) => setMetaNotes(e.target.value)}
                      rows={2}
                    />
                  </FormField>
                  <Button type="submit" disabled={savingMeta}>
                    {savingMeta ? "Saving..." : "Save Metadata"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          ) : null}

          {canChangeCondition ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Record Condition Change</CardTitle>
                <CardDescription>
                  Record a physical condition change and remarks.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleChangeCondition} className="space-y-3">
                  <FormField htmlFor="new-condition" label="New Condition" required>
                    <Select
                      value={newCondition}
                      onValueChange={(val) =>
                        setNewCondition(val as AssetCondition)
                      }
                    >
                      <SelectTrigger id="new-condition">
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
                    htmlFor="cond-remarks"
                    label="Condition Assessment Remarks"
                    required
                  >
                    <Textarea
                      id="cond-remarks"
                      value={conditionRemarks}
                      onChange={(e) => setConditionRemarks(e.target.value)}
                      placeholder="Describe observed physical condition..."
                      required
                      rows={3}
                    />
                  </FormField>
                  <Button type="submit" disabled={savingCondition}>
                    {savingCondition ? "Updating..." : "Record Condition Change"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          ) : null}
        </div>
      ) : null}

      {/* Documents Section */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <FileText className="size-4 text-primary" aria-hidden="true" />
                <span>Asset Documents</span>
              </CardTitle>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {canEditAsset ? (
            <form
              onSubmit={handleUploadDocument}
              className="grid gap-3 rounded-lg border bg-muted/20 p-4 md:grid-cols-3 md:items-end"
            >
              <FormField htmlFor="doc-type" label="Document Type" required>
                <Select
                  value={documentType}
                  onValueChange={(value) => setDocumentType(value ?? "ASSET_IMAGE")}
                >
                  <SelectTrigger id="doc-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ASSET_IMAGE">
                      ASSET_IMAGE (Device Photo)
                    </SelectItem>
                    <SelectItem value="INVOICE">INVOICE</SelectItem>
                    <SelectItem value="WARRANTY">WARRANTY</SelectItem>
                    <SelectItem value="HANDOVER">HANDOVER</SelectItem>
                    <SelectItem value="OTHER">OTHER</SelectItem>
                  </SelectContent>
                </Select>
              </FormField>
              <FormField htmlFor="doc-file" label="Document File" required>
                <Input
                  id="doc-file"
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.txt,.docx,.xlsx"
                  onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                  required
                />
              </FormField>
              <Button type="submit" disabled={uploadingDoc || !selectedFile}>
                <Upload className="size-4" aria-hidden="true" />
                <span>{uploadingDoc ? "Uploading..." : "Upload Document"}</span>
              </Button>
            </form>
          ) : null}

          <DataTable
            columns={documentColumns}
            data={paginatedDocs.items}
            rowKey={(row) => String(row.id)}
            isLoading={documentsQuery.isLoading}
            errorMessage={
              documentsQuery.isError
                ? formatQueryError(documentsQuery.error)
                : null
            }
            onRetry={() => void documentsQuery.refetch()}
            emptyTitle="No attached documents"
            emptyDescription="No documents have been uploaded to this asset record yet."
          />
          <Pagination
            page={paginatedDocs.page}
            pageSize={paginatedDocs.size}
            totalPages={paginatedDocs.totalPages}
            totalElements={paginatedDocs.totalElements}
            onPageChange={docsPagination.setPage}
            onPageSizeChange={docsPagination.setSize}
            itemLabel="documents"
          />
        </CardContent>
      </Card>

      {/* Condition & Assignment History */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Condition History</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {conditionQuery.isLoading ? (
              <LoadingState label="Loading condition history..." />
            ) : (conditionQuery.data?.content.length ?? 0) === 0 ? (
              <EmptyState
                title="No condition updates"
                description="No condition history entries recorded yet."
              />
            ) : (
              <>
                <ul className="space-y-2.5 text-xs">
                  {conditionQuery.data?.content.map((entry) => (
                    <li key={entry.id} className="rounded-lg border p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold">
                          {entry.previousCondition ?? "INITIAL"} → {entry.newCondition}
                        </span>
                        <WorkflowStatusBadge status={entry.source} />
                      </div>
                      <p className="mt-1 text-foreground">{entry.remarks}</p>
                      <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                        {new Date(entry.changedAt).toLocaleString()} · {entry.changedBySubjectId}
                      </p>
                    </li>
                  ))}
                </ul>
                <Pagination
                  page={condPagination.page}
                  pageSize={condPagination.size}
                  totalPages={conditionQuery.data?.totalPages ?? 0}
                  totalElements={conditionQuery.data?.totalElements ?? 0}
                  onPageChange={condPagination.setPage}
                  onPageSizeChange={condPagination.setSize}
                  itemLabel="condition entries"
                  isLoading={conditionQuery.isFetching}
                />
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Assignment History</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {assignmentsQuery.isLoading ? (
              <LoadingState label="Loading assignments..." />
            ) : (assignmentsQuery.data?.content.length ?? 0) === 0 ? (
              <EmptyState
                title="No assignments recorded"
                description="This asset has not been assigned to a department custodian."
              />
            ) : (
              <>
                <ul className="space-y-2.5 text-xs">
                  {assignmentsQuery.data?.content.map((entry) => (
                    <li key={entry.id} className="rounded-lg border p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold">
                          {entry.departmentCode} — {entry.departmentName}
                        </span>
                        <WorkflowStatusBadge status={entry.status} />
                      </div>
                      <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                        Custodian: {entry.custodianSubjectId}
                      </p>
                      <p className="mt-1 text-muted-foreground">
                        Assigned {new Date(entry.assignedAt).toLocaleString()}
                        {entry.endReason ? ` · Ended: ${entry.endReason}` : ""}
                      </p>
                    </li>
                  ))}
                </ul>
                <Pagination
                  page={assignPagination.page}
                  pageSize={assignPagination.size}
                  totalPages={assignmentsQuery.data?.totalPages ?? 0}
                  totalElements={assignmentsQuery.data?.totalElements ?? 0}
                  onPageChange={assignPagination.setPage}
                  onPageSizeChange={assignPagination.setSize}
                  itemLabel="assignments"
                  isLoading={assignmentsQuery.isFetching}
                />
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Maintenance History & Consolidated Lifecycle */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Internal Workshop History</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {maintenanceQuery.isLoading ? (
              <LoadingState label="Loading workshop history..." />
            ) : (maintenanceQuery.data?.length ?? 0) === 0 ? (
              <EmptyState
                title="No maintenance history"
                description="No internal workshop requests have been filed for this asset."
              />
            ) : (
              <>
                <ul className="space-y-2.5 text-xs">
                  {paginatedMaint.items.map((req) => (
                    <li key={req.id} className="rounded-lg border p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-medium tabular-nums">
                          {req.requestReference}
                        </span>
                        <WorkflowStatusBadge status={req.status} />
                      </div>
                      <p className="mt-1 text-foreground">{req.problemDescription}</p>
                      <p className="mt-1 text-muted-foreground">
                        Priority: {req.priority}
                        {req.totalMaterialCost !== null
                          ? ` · Material Cost: ${req.totalMaterialCost}`
                          : ""}
                      </p>
                    </li>
                  ))}
                </ul>
                <Pagination
                  page={paginatedMaint.page}
                  pageSize={paginatedMaint.size}
                  totalPages={paginatedMaint.totalPages}
                  totalElements={paginatedMaint.totalElements}
                  onPageChange={maintPagination.setPage}
                  onPageSizeChange={maintPagination.setSize}
                  itemLabel="maintenance records"
                />
              </>
            )}
          </CardContent>
        </Card>

        {canViewLifecycle ? (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <History className="size-4 text-primary" aria-hidden="true" />
                <span>Consolidated Lifecycle Timeline</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {lifecycleQuery.isLoading || (mode === "auditor" && auditorReportQuery.isLoading) ? (
                <LoadingState label="Loading consolidated lifecycle timeline..." />
              ) : (lifecycleQuery.data?.length ?? 0) === 0 ? (
                <EmptyState
                  title="No lifecycle events"
                  description="Lifecycle timeline entries will appear as events are recorded."
                />
              ) : (
                <>
                  <ul className="space-y-2.5 text-xs">
                    {paginatedLifecycle.items.map((ev, idx) => (
                      <li
                        key={`${ev.eventType}-${ev.timestamp}-${idx}`}
                        className="rounded-lg border p-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <WorkflowStatusBadge status={ev.eventType} />
                          <span className="font-mono text-[11px] text-muted-foreground">
                            {new Date(ev.timestamp).toLocaleString()}
                          </span>
                        </div>
                        <p className="mt-1 text-foreground">{ev.summary}</p>
                        {ev.actorSubjectId ? (
                          <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                            Actor: {ev.actorSubjectId}
                          </p>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                  <Pagination
                    page={paginatedLifecycle.page}
                    pageSize={paginatedLifecycle.size}
                    totalPages={paginatedLifecycle.totalPages}
                    totalElements={paginatedLifecycle.totalElements}
                    onPageChange={lifecyclePagination.setPage}
                    onPageSizeChange={lifecyclePagination.setSize}
                    itemLabel="lifecycle events"
                  />
                </>
              )}
            </CardContent>
          </Card>
        ) : null}
      </div>
    </div>
  );
}