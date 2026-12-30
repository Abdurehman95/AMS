"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  Layers,
  Plus,
  RefreshCw,
  RotateCcw,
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import type { AssetCondition } from "@/entities/asset/model/asset.types";
import type {
  AllocationTargetType,
  AssetReturn,
  InstallationComplianceStatus,
  LicenseAllocation,
  LicenseReservationStatus,
  LicenseSeatReservation,
  LicensingModel,
  RenewalRequestStatus,
  SoftwareInstallation,
  SoftwareLicense,
  SoftwareLicenseRenewal,
  SoftwareLicenseStatus,
  SoftwareLicenseType,
  SoftwareProduct,
} from "@/entities/software/model/software.types";
import { useAuth } from "@/features/authentication/hooks/use-auth";
import { hasUserPermission } from "@/features/authentication/utils/roles";
import {
  formatQueryError,
  formatTimestamp,
  resolveErrorMessage,
} from "@/features/dashboards/shared/format-error";
import { softwareServiceClient } from "@/services/software-service";
import {
  DataTable,
  type DataTableColumn,
} from "@/shared/components/data-display/data-table";
import { StatusBadge } from "@/shared/components/data-display/status-badge";
import { FeedbackBanner } from "@/shared/components/feedback/feedback-banner";
import { FormField } from "@/shared/components/forms/form-field";
import { SearchInput } from "@/shared/components/forms/search-input";
import { Pagination, usePagination } from "@/shared/components/pagination";
import {
  useAssetReturnsQuery,
  useAssetsQuery,
  useCategoriesQuery,
  useEmployeesQuery,
  useExpiringSoftwareLicensesQuery,
  useLicenseAllocationsQuery,
  useLicenseRenewalsQuery,
  useReceivedItemsQuery,
  useSoftwareInstallationsQuery,
  useSoftwareLicensesQuery,
  useSoftwareProductsQuery,
  useSoftwareSummaryQuery,
} from "@/shared/hooks/use-dashboard-queries";
import { useToast } from "@/shared/providers/ToastProvider";
import { StatsOverviewGrid, type DashboardStatItem } from "@/widgets/dashboard-stats";

export type SoftwareWorkspaceMode = "officer" | "auditor";

interface SoftwareWorkspaceProps {
  mode: SoftwareWorkspaceMode;
}

const LICENSE_TYPES: readonly SoftwareLicenseType[] = [
  "PER_USER",
  "PER_DEVICE",
  "SUBSCRIPTION",
  "PERPETUAL",
];

const LICENSING_MODELS: readonly LicensingModel[] = [
  "NAMED_USER",
  "CONCURRENT",
  "DEVICE",
  "ENTERPRISE",
];

const CONDITIONS: readonly AssetCondition[] = [
  "NEW",
  "GOOD",
  "FAIR",
  "POOR",
  "DAMAGED",
];

function licenseTone(status: SoftwareLicenseStatus) {
  switch (status) {
    case "ACTIVE":
      return "success" as const;
    case "EXPIRING_SOON":
      return "warning" as const;
    case "EXPIRED":
    case "RETIRED":
      return "danger" as const;
    default:
      return "neutral" as const;
  }
}

function complianceTone(status: InstallationComplianceStatus) {
  switch (status) {
    case "COMPLIANT":
      return "success" as const;
    case "REVIEW_REQUIRED":
      return "warning" as const;
    case "NON_COMPLIANT":
      return "danger" as const;
    case "REMOVED":
      return "neutral" as const;
  }
}

export function SoftwareWorkspace({ mode }: SoftwareWorkspaceProps) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { notify } = useToast();

  const isOfficer = mode === "officer";
  const canManageProducts =
    isOfficer && hasUserPermission(user, "SOFTWARE_PRODUCT_MANAGE");
  const canManageLicenses =
    isOfficer && hasUserPermission(user, "SOFTWARE_LICENSE_MANAGE");
  const canAllocate =
    isOfficer && hasUserPermission(user, "SOFTWARE_ALLOCATE");
  const canSubmitRenewal =
    isOfficer && hasUserPermission(user, "SOFTWARE_RENEWAL_MANAGE");
  const canConfirmReturn =
    isOfficer && hasUserPermission(user, "ASSET_RETURN_CONFIRM");

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Pagination & filter state
  const productsPag = usePagination(10);
  const licensesPag = usePagination(10);
  const allocsPag = usePagination(10);
  const installsPag = usePagination(10);
  const renewalsPag = usePagination(10);
  const returnsPag = usePagination(10);
  const reservationsPag = usePagination(10);
  const [reservationStatusFilter, setReservationStatusFilter] = useState<
    "ALL" | LicenseReservationStatus
  >("ALL");
  const [releasingReservationId, setReleasingReservationId] = useState<number | null>(null);

  const reservationsQuery = useQuery({
    queryKey: [
      "software",
      "reservations",
      reservationStatusFilter,
      reservationsPag.page,
      reservationsPag.size,
    ],
    queryFn: async () =>
      (
        await softwareServiceClient.listReservations({
          status:
            reservationStatusFilter === "ALL"
              ? undefined
              : reservationStatusFilter,
          page: reservationsPag.page,
          size: reservationsPag.size,
        })
      ).data,
  });

  const [productSearch, setProductSearch] = useState("");
  const [licenseSearch, setLicenseSearch] = useState("");
  const [licenseStatusFilter, setLicenseStatusFilter] = useState<
    "ALL" | SoftwareLicenseStatus
  >("ALL");
  const [installComplianceFilter, setInstallComplianceFilter] = useState<
    "ALL" | InstallationComplianceStatus
  >("ALL");
  const [renewalStatusFilter, setRenewalStatusFilter] = useState<
    "ALL" | RenewalRequestStatus
  >("ALL");
  const [returnStatusFilter, setReturnStatusFilter] = useState<
    "ALL" | "PENDING_CONFIRMATION" | "CONFIRMED" | "CANCELLED"
  >("PENDING_CONFIRMATION");

  // Queries
  const summaryQuery = useSoftwareSummaryQuery();
  const expiringQuery = useExpiringSoftwareLicensesQuery(30);
  const categoriesQuery = useCategoriesQuery({
    active: true,
    categoryType: "SOFTWARE",
    page: 0,
    size: 100,
  });
  const qualifiedSoftwareIntakeQuery = useReceivedItemsQuery(
    {
      verificationStatus: "VERIFIED",
      qualificationStatus: "SOFTWARE_LICENSE",
      page: 0,
      size: 100,
    },
    canManageLicenses,
  );
  const productsQuery = useSoftwareProductsQuery({
    query: productSearch.trim() || undefined,
    page: productsPag.page,
    size: productsPag.size,
  });
  const productOptionsQuery = useSoftwareProductsQuery({
    active: true,
    page: 0,
    size: 100,
  });
  const licensesQuery = useSoftwareLicensesQuery({
    status: licenseStatusFilter === "ALL" ? undefined : licenseStatusFilter,
    query: licenseSearch.trim() || undefined,
    page: licensesPag.page,
    size: licensesPag.size,
  });
  const licenseOptionsQuery = useSoftwareLicensesQuery({
    page: 0,
    size: 100,
  });
  const allocationsQuery = useLicenseAllocationsQuery({
    page: allocsPag.page,
    size: allocsPag.size,
  });
  const installationsQuery = useSoftwareInstallationsQuery(
    {
      complianceStatus:
        installComplianceFilter === "ALL" ? undefined : installComplianceFilter,
      page: installsPag.page,
      size: installsPag.size,
    },
    !isOfficer,
  );
  const renewalsQuery = useLicenseRenewalsQuery({
    status: renewalStatusFilter === "ALL" ? undefined : renewalStatusFilter,
    page: renewalsPag.page,
    size: renewalsPag.size,
  });
  const returnsQuery = useAssetReturnsQuery({
    status: returnStatusFilter === "ALL" ? undefined : returnStatusFilter,
    page: returnsPag.page,
    size: returnsPag.size,
  });
  const employeesQuery = useEmployeesQuery(
    { active: true, page: 0, size: 100 },
    canAllocate,
  );
  const assetsQuery = useAssetsQuery({ page: 0, size: 100 }, isOfficer);

  // Forms: Product
  const [prodCode, setProdCode] = useState("");
  const [prodName, setProdName] = useState("");
  const [prodPublisher, setProdPublisher] = useState("");
  const [prodVersion, setProdVersion] = useState("");
  const [prodCatId, setProdCatId] = useState("");
  const [prodLicRequired, setProdLicRequired] = useState(true);
  const [prodDesc, setProdDesc] = useState("");
  const [savingProd, setSavingProd] = useState(false);

  // Forms: License
  const [licProductId, setLicProductId] = useState("");
  const [licName, setLicName] = useState("");
  const [licVendor, setLicVendor] = useState("");
  const [licType, setLicType] = useState<SoftwareLicenseType>("SUBSCRIPTION");
  const [licModel, setLicModel] = useState<LicensingModel>("NAMED_USER");
  const [licQty, setLicQty] = useState("10");
  const [licPurchaseDate, setLicPurchaseDate] = useState("");
  const [licExpirationDate, setLicExpirationDate] = useState("");
  const [licCost, setLicCost] = useState("");
  const [licContract, setLicContract] = useState("");
  const [licRawKey, setLicRawKey] = useState("");
  const [licReceivedItemId, setLicReceivedItemId] = useState("NONE");
  const [savingLic, setSavingLic] = useState(false);

  // Forms: Allocation
  const [allocLicenseId, setAllocLicenseId] = useState("");
  const [allocTargetType, setAllocTargetType] =
    useState<AllocationTargetType>("EMPLOYEE");
  const [allocEmployeeId, setAllocEmployeeId] = useState("");
  const [allocAssetId, setAllocAssetId] = useState("");
  const [allocNotes, setAllocNotes] = useState("");
  const [deallocReason, setDeallocReason] = useState<Record<number, string>>({});
  const [savingAlloc, setSavingAlloc] = useState(false);

  // Forms: Renewal
  const [renCode, setRenCode] = useState("");
  const [renLicenseId, setRenLicenseId] = useState("");
  const [renQty, setRenQty] = useState("10");
  const [renProposedExpiry, setRenProposedExpiry] = useState("");
  const [renEstimatedCost, setRenEstimatedCost] = useState("");
  const [renJustification, setRenJustification] = useState("");
  const [savingRenewal, setSavingRenewal] = useState(false);
  const [returnCondById, setReturnCondById] = useState<
    Record<number, AssetCondition>
  >({});

  const softwareCategories = categoriesQuery.data?.content ?? [];
  const productOptions = productOptionsQuery.data?.content ?? [];
  const licenseOptions = licenseOptionsQuery.data?.content ?? [];
  const employeeOptions = employeesQuery.data?.content ?? [];
  const eligibleAssets = (assetsQuery.data?.content ?? []).filter(
    (a) => a.status !== "DISPOSED" && a.status !== "PENDING_DISPOSAL",
  );
  const qualifiedIntakeItems = qualifiedSoftwareIntakeQuery.data?.content ?? [];

  const summary = summaryQuery.data;
  const expiringList = expiringQuery.data ?? [];

  const kpiStats: DashboardStatItem[] = useMemo(
    () => [
      {
        id: "sw-products",
        title: "Software Products",
        value: summary?.totalProducts ?? 0,
        description: `${summary?.activeProducts ?? 0} active catalog items`,
        icon: <Layers className="size-4" aria-hidden="true" />,
        accent: "primary",
      },
      {
        id: "sw-licenses",
        title: "Active / Expiring Licenses",
        value: `${summary?.activeLicenses ?? 0} / ${summary?.expiringSoonLicenses ?? 0}`,
        description: `${summary?.expiredLicenses ?? 0} expired · ${summary?.perpetualLicenses ?? 0} perpetual`,
        icon: <KeyRound className="size-4" aria-hidden="true" />,
        accent: (summary?.expiringSoonLicenses ?? 0) > 0 ? "orange" : "primary",
      },
      {
        id: "sw-seats",
        title: "Seat Utilization",
        value: `${summary?.totalAllocatedSeats ?? 0} / ${summary?.totalPurchasedSeats ?? 0}`,
        description: `${summary?.totalReservedSeats ?? 0} reserved · ${summary?.totalAvailableSeats ?? 0} available · ${summary?.expiredReservations ?? 0} expired`,
        icon: <CheckCircle2 className="size-4" aria-hidden="true" />,
        accent: "primary",
      },
      isOfficer
        ? {
            id: "sw-renewals-returns",
            title: "Renewals & Returns",
            value:
              (summary?.pendingRenewals ?? 0) +
              (summary?.pendingAssetReturns ?? 0),
            description: `${summary?.pendingRenewals ?? 0} pending renewals · ${summary?.pendingAssetReturns ?? 0} pending returns`,
            icon: <AlertTriangle className="size-4" aria-hidden="true" />,
            accent:
              (summary?.pendingRenewals ?? 0) > 0 ||
              (summary?.pendingAssetReturns ?? 0) > 0
                ? "orange"
                : "primary",
          }
        : {
            id: "sw-installs-returns",
            title: "Installations & Returns",
            value: summary?.activeInstallations ?? 0,
            description: `${summary?.reviewRequiredInstallations ?? 0} review needed · ${summary?.pendingAssetReturns ?? 0} pending returns`,
            icon: <AlertTriangle className="size-4" aria-hidden="true" />,
            accent:
              (summary?.reviewRequiredInstallations ?? 0) > 0 ||
              (summary?.pendingAssetReturns ?? 0) > 0
                ? "orange"
                : "primary",
          },
    ],
    [isOfficer, summary],
  );

  const invalidateAllSoftware = async () => {
    await queryClient.invalidateQueries({ queryKey: ["dashboard", "software"] });
    await queryClient.invalidateQueries({
      queryKey: ["dashboard", "asset-returns"],
    });
    await queryClient.invalidateQueries({ queryKey: ["dashboard", "assets"] });
    await queryClient.invalidateQueries({
      queryKey: ["dashboard", "assignments"],
    });
  };

  const handleCreateProduct = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSavingProd(true);
    try {
      await softwareServiceClient.createProduct({
        productCode: prodCode.trim().toUpperCase(),
        name: prodName.trim(),
        publisher: prodPublisher.trim(),
        versionFamily: prodVersion.trim() || undefined,
        categoryId: prodCatId ? Number(prodCatId) : undefined,
        licenseRequired: prodLicRequired,
        description: prodDesc.trim() || undefined,
      });
      setProdCode("");
      setProdName("");
      setProdPublisher("");
      setProdVersion("");
      setProdDesc("");
      notify({
        tone: "success",
        title: "Software product created",
        description: "Catalog updated in asset-service.",
      });
      await invalidateAllSoftware();
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setErrorMsg(msg);
      notify({ tone: "destructive", title: "Product creation failed", description: msg });
    } finally {
      setSavingProd(false);
    }
  };

  const handleCreateLicense = async (e: FormEvent) => {
    e.preventDefault();
    if (!licProductId) {
      setErrorMsg("Select a software product before registering a license.");
      return;
    }
    setErrorMsg(null);
    setSavingLic(true);
    try {
      const created = await softwareServiceClient.createLicense({
        softwareProductId: Number(licProductId),
        licenseName: licName.trim(),
        vendor: licVendor.trim() || undefined,
        licenseType: licType,
        licensingModel: licModel,
        purchasedQuantity: Math.max(1, Number.parseInt(licQty || "1", 10) || 1),
        purchaseDate: licPurchaseDate || undefined,
        expirationDate:
          licType === "PERPETUAL" ? undefined : licExpirationDate || undefined,
        purchaseCost:
          licCost.trim() !== "" ? Number.parseFloat(licCost) : undefined,
        contractReference: licContract.trim() || undefined,
        rawLicenseKey: licRawKey.trim() || undefined,
        receivedItemId:
          licReceivedItemId !== "NONE"
            ? Number(licReceivedItemId)
            : undefined,
      });
      setLicName("");
      setLicVendor("");
      setLicContract("");
      setLicRawKey("");
      setLicReceivedItemId("NONE");
      notify({
        tone: "success",
        title: `Software license ${created.data.licenseCode} registered`,
        description: "License entitlement persisted with masked key protection.",
      });
      await invalidateAllSoftware();
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setErrorMsg(msg);
      notify({ tone: "destructive", title: "License registration failed", description: msg });
    } finally {
      setSavingLic(false);
    }
  };

  const handleAllocateSeat = async (e: FormEvent) => {
    e.preventDefault();
    if (!allocLicenseId) {
      setErrorMsg("Select a software license to allocate.");
      return;
    }
    setErrorMsg(null);
    setSavingAlloc(true);
    try {
      await softwareServiceClient.allocateLicense({
        softwareLicenseId: Number(allocLicenseId),
        allocationTargetType: allocTargetType,
        employeeId:
          allocTargetType === "EMPLOYEE" && allocEmployeeId
            ? Number(allocEmployeeId)
            : undefined,
        assetId:
          allocTargetType === "DEVICE" && allocAssetId
            ? Number(allocAssetId)
            : undefined,
        notes: allocNotes.trim() || undefined,
      });
      setAllocNotes("");
      notify({
        tone: "success",
        title: "License seat allocated",
        description: "Allocated seat count updated in backend.",
      });
      await invalidateAllSoftware();
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setErrorMsg(msg);
      notify({ tone: "destructive", title: "Allocation failed", description: msg });
    } finally {
      setSavingAlloc(false);
    }
  };

  const handleDeallocate = async (alloc: LicenseAllocation) => {
    const reason = (deallocReason[alloc.id] ?? "").trim();
    if (!reason) {
      setErrorMsg(`Provide a reason before deallocating seat #${alloc.id}.`);
      return;
    }
    setErrorMsg(null);
    try {
      await softwareServiceClient.deallocateLicense(alloc.id, reason);
      notify({
        tone: "success",
        title: "Seat deallocated",
        description: `${alloc.licenseCode} seat returned to available pool.`,
      });
      await invalidateAllSoftware();
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setErrorMsg(msg);
      notify({ tone: "destructive", title: "Deallocation failed", description: msg });
    }
  };

  const handleReconcileInstallation = async (inst: SoftwareInstallation) => {
    setErrorMsg(null);
    try {
      const res = await softwareServiceClient.reconcileInstallation(inst.id, {
        notes: "Compliance re-evaluated by Asset Officer",
      });
      notify({
        tone:
          res.data.complianceStatus === "COMPLIANT"
            ? "success"
            : res.data.complianceStatus === "NON_COMPLIANT"
              ? "destructive"
              : "warning",
        title: "Compliance re-evaluated",
        description: `${inst.productName} on ${inst.assetTag} is now ${res.data.complianceStatus.replaceAll("_", " ")}.`,
      });
      await invalidateAllSoftware();
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setErrorMsg(msg);
      notify({
        tone: "destructive",
        title: "Compliance check failed",
        description: msg,
      });
    }
  };

  const handleSubmitRenewal = async (e: FormEvent) => {
    e.preventDefault();
    if (!renLicenseId) {
      setErrorMsg("Select a license to renew.");
      return;
    }
    setErrorMsg(null);
    setSavingRenewal(true);
    try {
      await softwareServiceClient.submitRenewal({
        renewalCode: renCode.trim().toUpperCase(),
        softwareLicenseId: Number(renLicenseId),
        requestedQuantity: Math.max(1, Number.parseInt(renQty || "1", 10) || 1),
        proposedExpirationDate: renProposedExpiry || undefined,
        estimatedCost:
          renEstimatedCost.trim() !== ""
            ? Number.parseFloat(renEstimatedCost)
            : undefined,
        justification: renJustification.trim(),
      });
      setRenCode("");
      setRenJustification("");
      notify({
        tone: "success",
        title: "Renewal submitted for approval",
        description: "Routed to Authorized Manager for decision.",
      });
      await invalidateAllSoftware();
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setErrorMsg(msg);
      notify({ tone: "destructive", title: "Renewal submission failed", description: msg });
    } finally {
      setSavingRenewal(false);
    }
  };

  const handleCompleteRenewal = async (renewal: SoftwareLicenseRenewal) => {
    setErrorMsg(null);
    try {
      await softwareServiceClient.completeRenewal(renewal.id, {
        finalizedQuantity: renewal.requestedQuantity,
        finalizedExpirationDate: renewal.proposedExpirationDate ?? undefined,
        finalizedCost: renewal.estimatedCost ?? undefined,
      });
      notify({
        tone: "success",
        title: "License renewal completed",
        description: `${renewal.licenseCode} updated with renewed entitlement & audit snapshot preserved.`,
      });
      await invalidateAllSoftware();
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setErrorMsg(msg);
      notify({ tone: "destructive", title: "Completion failed", description: msg });
    }
  };

  const handleConfirmReturn = async (ret: AssetReturn) => {
    setErrorMsg(null);
    try {
      await softwareServiceClient.confirmAssetReturn(ret.id, {
        confirmedCondition:
          returnCondById[ret.id] ?? ret.reportedCondition ?? "GOOD",
        confirmationNotes: "Physical custody returned and verified.",
      });
      notify({
        tone: "success",
        title: "Asset return confirmed",
        description: `${ret.assetTag} assignment closed and returned to AVAILABLE inventory.`,
      });
      await invalidateAllSoftware();
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setErrorMsg(msg);
      notify({ tone: "destructive", title: "Return confirmation failed", description: msg });
    }
  };

  const productCols: readonly DataTableColumn<SoftwareProduct>[] = [
    {
      key: "code",
      header: "Code",
      cell: (r) => <span className="text-xs font-medium tabular-nums">{r.productCode}</span>,
    },
    {
      key: "name",
      header: "Software Product",
      cell: (r) => (
        <div>
          <p className="font-medium">{r.name}</p>
          <p className="text-xs text-muted-foreground">
            {r.publisher} {r.versionFamily ? `· ${r.versionFamily}` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "category",
      header: "Category",
      cell: (r) => <span className="text-xs">{r.categoryName ?? "—"}</span>,
    },
    {
      key: "licensed",
      header: "License Policy",
      cell: (r) => (
        <StatusBadge
          label={r.licenseRequired ? "LICENSE REQUIRED" : "FREE / OPEN"}
          tone={r.licenseRequired ? "info" : "neutral"}
        />
      ),
    },
    {
      key: "active",
      header: "Status",
      cell: (r) => (
        <StatusBadge label={r.active ? "ACTIVE" : "INACTIVE"} tone={r.active ? "success" : "neutral"} />
      ),
    },
  ];

  const licenseCols: readonly DataTableColumn<SoftwareLicense>[] = [
    {
      key: "code",
      header: "License",
      cell: (r) => (
        <div>
          <p className="text-xs font-medium tabular-nums">{r.licenseCode}</p>
          <p className="text-xs font-medium">{r.licenseName}</p>
          <p className="text-[11px] text-muted-foreground">
            {r.productName} · {r.licenseType} ({r.licensingModel})
          </p>
        </div>
      ),
    },
    {
      key: "seats",
      header: "Seats (Alloc / Res / Total)",
      cell: (r) => (
        <div>
          <p className="text-xs font-medium tabular-nums">
            {r.allocatedQuantity} / {r.reservedQuantity ?? 0} / {r.purchasedQuantity}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {r.availableQuantity} available
          </p>
        </div>
      ),
    },
    {
      key: "expiry",
      header: "Expiration",
      cell: (r) => (
        <div className="text-xs">
          <p>{r.expirationDate ?? "Perpetual"}</p>
          {r.daysUntilExpiration !== null ? (
            <p className="text-[11px] text-muted-foreground">
              {r.daysUntilExpiration >= 0
                ? `${r.daysUntilExpiration}d left`
                : `${Math.abs(r.daysUntilExpiration)}d overdue`}
            </p>
          ) : null}
        </div>
      ),
    },
    {
      key: "key",
      header: "Protected Key / Contract",
      cell: (r) => (
        <div className="font-mono text-[11px] text-muted-foreground">
          <p>{r.licenseKeyMasked ?? "No key stored"}</p>
          <p>{r.contractReference ?? "—"}</p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (r) => (
        <StatusBadge
          label={r.effectiveStatus.replaceAll("_", " ")}
          tone={licenseTone(r.effectiveStatus)}
        />
      ),
    },
  ];

  const allocationCols: readonly DataTableColumn<LicenseAllocation>[] = [
    {
      key: "license",
      header: "License & Product",
      cell: (r) => (
        <div>
          <p className="text-xs font-medium tabular-nums">{r.licenseCode}</p>
          <p className="text-xs">{r.productName}</p>
        </div>
      ),
    },
    {
      key: "target",
      header: "Assigned To",
      cell: (r) => (
        <div className="text-xs">
          <p className="font-medium">
            {r.allocationTargetType === "EMPLOYEE"
              ? `${r.employeeName ?? "Employee"} (${r.employeeCode ?? "—"})`
              : `${r.assetTag ?? "Device"} · ${r.assetName ?? ""}`}
          </p>
          <p className="text-muted-foreground">
            {r.allocationTargetType} {r.departmentCode ? `· ${r.departmentCode}` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (r) => (
        <div>
          <StatusBadge
            label={r.status}
            tone={r.status === "ACTIVE" ? "success" : "neutral"}
          />
          {r.deallocationReason ? (
            <p className="mt-1 text-[11px] text-muted-foreground">
              {r.deallocationReason}
            </p>
          ) : null}
        </div>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      cell: (r) =>
        canAllocate && r.status === "ACTIVE" ? (
          <div className="flex flex-col gap-1.5 sm:flex-row">
            <Input
              value={deallocReason[r.id] ?? ""}
              onChange={(e) =>
                setDeallocReason((p) => ({ ...p, [r.id]: e.target.value }))
              }
              placeholder="Deallocation reason"
              className="h-7 text-xs"
            />
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={() => void handleDeallocate(r)}
            >
              Deallocate
            </Button>
          </div>
        ) : (
          <span className="text-xs text-muted-foreground">
            {formatTimestamp(r.deallocatedAt ?? r.allocatedAt)}
          </span>
        ),
    },
  ];

  const installationCols: readonly DataTableColumn<SoftwareInstallation>[] = [
    {
      key: "asset",
      header: "Hardware Device",
      cell: (r) => (
        <div>
          <p className="text-xs font-medium tabular-nums">{r.assetTag}</p>
          <p className="text-xs text-muted-foreground">
            {r.assetName} {r.assetHostname ? `(${r.assetHostname})` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "software",
      header: "Software",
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
        <div>
          <StatusBadge
            label={r.complianceStatus.replaceAll("_", " ")}
            tone={complianceTone(r.complianceStatus)}
          />
          {r.licenseCode ? (
            <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
              Seat: {r.licenseCode}
            </p>
          ) : null}
        </div>
      ),
    },
    {
      key: "actions",
      header: "Status / Action",
      cell: (r) =>
        canManageLicenses && r.status === "INSTALLED" ? (
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={() => void handleReconcileInstallation(r)}
          >
            <RefreshCw className="size-3" aria-hidden="true" />
            <span>Re-check</span>
          </Button>
        ) : (
          <StatusBadge label={r.status} tone="neutral" />
        ),
    },
  ];

  const renewalCols: readonly DataTableColumn<SoftwareLicenseRenewal>[] = [
    {
      key: "code",
      header: "Renewal Request",
      cell: (r) => (
        <div>
          <p className="text-xs font-medium tabular-nums">{r.renewalCode}</p>
          <p className="text-xs">{r.licenseCode} — {r.licenseName}</p>
        </div>
      ),
    },
    {
      key: "change",
      header: "Entitlement Change",
      cell: (r) => (
        <div className="text-xs">
          <p>
            Seats: {r.previousQuantity} → <strong>{r.requestedQuantity}</strong>
          </p>
          <p className="text-muted-foreground">
            Expiry: {r.previousExpirationDate ?? "None"} →{" "}
            {r.proposedExpirationDate ?? "Perpetual"}
          </p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (r) => (
        <StatusBadge
          label={r.status.replaceAll("_", " ")}
          tone={
            r.status === "COMPLETED" || r.status === "APPROVED"
              ? "success"
              : r.status === "REJECTED"
                ? "danger"
                : "warning"
          }
        />
      ),
    },
    {
      key: "action",
      header: "Next Step",
      cell: (r) =>
        canManageLicenses && r.status === "APPROVED" ? (
          <Button
            type="button"
            size="xs"
            onClick={() => void handleCompleteRenewal(r)}
          >
            <RefreshCw className="size-3" aria-hidden="true" />
            <span>Complete Renewal</span>
          </Button>
        ) : (
          <span className="text-xs text-muted-foreground">
            {r.status === "PENDING_APPROVAL"
              ? "Awaiting Authorized Manager"
              : r.decisionNotes ?? formatTimestamp(r.completedAt ?? r.decidedAt)}
          </span>
        ),
    },
  ];

  const returnCols: readonly DataTableColumn<AssetReturn>[] = [
    {
      key: "asset",
      header: "Asset & Department",
      cell: (r) => (
        <div>
          <p className="text-xs font-medium tabular-nums">{r.assetTag}</p>
          <p className="text-xs">
            {r.assetName} · {r.departmentCode}
          </p>
        </div>
      ),
    },
    {
      key: "reason",
      header: "Return Reason",
      cell: (r) => (
        <div className="text-xs">
          <p>{r.returnReason}</p>
          <p className="text-muted-foreground">
            Reported: {r.reportedCondition ?? "—"} · By {r.requestedBySubjectId}
          </p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (r) => (
        <StatusBadge
          label={r.status.replaceAll("_", " ")}
          tone={
            r.status === "CONFIRMED"
              ? "success"
              : r.status === "PENDING_CONFIRMATION"
                ? "warning"
                : "neutral"
          }
        />
      ),
    },
    {
      key: "actions",
      header: "Confirm Inspection",
      cell: (r) =>
        canConfirmReturn && r.status === "PENDING_CONFIRMATION" ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <Select
              value={returnCondById[r.id] ?? r.reportedCondition ?? "GOOD"}
              onValueChange={(v) =>
                v &&
                setReturnCondById((p) => ({
                  ...p,
                  [r.id]: v as AssetCondition,
                }))
              }
            >
              <SelectTrigger className="h-7 w-28 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CONDITIONS.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              type="button"
              size="xs"
              onClick={() => void handleConfirmReturn(r)}
            >
              <RotateCcw className="size-3" aria-hidden="true" />
              <span>Confirm Return</span>
            </Button>
          </div>
        ) : (
          <span className="text-xs text-muted-foreground">
            {r.confirmedAt ? formatTimestamp(r.confirmedAt) : "—"}
          </span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      {errorMsg ? (
        <FeedbackBanner
          tone="destructive"
          title="Software & ITAM operation notice"
          description={errorMsg}
        />
      ) : null}

      <StatsOverviewGrid items={kpiStats} loading={summaryQuery.isLoading} columns={4} />

      {expiringList.length > 0 ? (
        <FeedbackBanner
          tone="warning"
          title={`${expiringList.length} software license(s) expired or expiring within 30 days`}
          description={expiringList
            .slice(0, 3)
            .map(
              (l) =>
                `${l.licenseCode} (${l.productName}: ${l.expirationDate ?? "—"})`,
            )
            .join(" · ")}
        />
      ) : null}

      <Tabs defaultValue="licenses" className="space-y-4">
        <TabsList className="flex h-auto flex-wrap gap-1">
          <TabsTrigger value="licenses">Licenses & Expirations</TabsTrigger>
          <TabsTrigger value="products">Software Products</TabsTrigger>
          <TabsTrigger value="allocations">Seat Allocations</TabsTrigger>
          <TabsTrigger value="reservations">Reservations</TabsTrigger>
          {!isOfficer ? (
            <TabsTrigger value="installations">Installations</TabsTrigger>
          ) : null}
          <TabsTrigger value="renewals">Renewals</TabsTrigger>
          <TabsTrigger value="returns">Asset Returns</TabsTrigger>
        </TabsList>

        <TabsContent value="licenses" className="space-y-4">
          {canManageLicenses ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Register Software License Entitlement
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleCreateLicense} className="grid gap-3 md:grid-cols-4">
                  <FormField
                    htmlFor="lic-code"
                    label="License Code (System Generated)"
                  >
                    <Input
                      id="lic-code"
                      value="Auto-generated (LIC-XXXX)"
                      readOnly
                      disabled
                      aria-readonly="true"
                      className="bg-muted font-mono text-muted-foreground"
                    />
                  </FormField>
                  <FormField htmlFor="lic-prod" label="Software Product" required>
                    <Select value={licProductId} onValueChange={(v) => v && setLicProductId(v)}>
                      <SelectTrigger id="lic-prod">
                        <SelectValue placeholder="Select product">
                          {(val) => {
                            const found = productOptions.find(
                              (p) => String(p.id) === String(val),
                            );
                            return found ? `${found.productCode} — ${found.name}` : "Select product";
                          }}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {productOptions.map((p) => (
                          <SelectItem key={p.id} value={String(p.id)}>
                            {p.productCode} — {p.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormField>
                  <FormField htmlFor="lic-name" label="License Name" required>
                    <Input
                      id="lic-name"
                      value={licName}
                      onChange={(e) => setLicName(e.target.value)}
                      placeholder="Microsoft 365 E3 Enterprise"
                      required
                    />
                  </FormField>
                  <FormField htmlFor="lic-vendor" label="Vendor">
                    <Input
                      id="lic-vendor"
                      value={licVendor}
                      onChange={(e) => setLicVendor(e.target.value)}
                      placeholder="Microsoft EA"
                    />
                  </FormField>
                  <FormField htmlFor="lic-type" label="License Type" required>
                    <Select
                      value={licType}
                      onValueChange={(v) => v && setLicType(v as SoftwareLicenseType)}
                    >
                      <SelectTrigger id="lic-type">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {LICENSE_TYPES.map((t) => (
                          <SelectItem key={t} value={t}>
                            {t}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormField>
                  <FormField htmlFor="lic-model" label="Licensing Model" required>
                    <Select
                      value={licModel}
                      onValueChange={(v) => v && setLicModel(v as LicensingModel)}
                    >
                      <SelectTrigger id="lic-model">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {LICENSING_MODELS.map((m) => (
                          <SelectItem key={m} value={m}>
                            {m}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormField>
                  <FormField htmlFor="lic-qty" label="Purchased Seats" required>
                    <Input
                      id="lic-qty"
                      type="number"
                      min={1}
                      value={licQty}
                      onChange={(e) => setLicQty(e.target.value)}
                      required
                    />
                  </FormField>
                  <FormField
                    htmlFor="lic-exp"
                    label={licType === "PERPETUAL" ? "Expiration (Optional)" : "Expiration Date"}
                  >
                    <Input
                      id="lic-exp"
                      type="date"
                      value={licExpirationDate}
                      onChange={(e) => setLicExpirationDate(e.target.value)}
                      disabled={licType === "PERPETUAL"}
                    />
                  </FormField>
                  <FormField htmlFor="lic-pdate" label="Purchase Date">
                    <Input
                      id="lic-pdate"
                      type="date"
                      value={licPurchaseDate}
                      onChange={(e) => setLicPurchaseDate(e.target.value)}
                    />
                  </FormField>
                  <FormField htmlFor="lic-cost" label="Purchase Cost">
                    <Input
                      id="lic-cost"
                      type="number"
                      min={0}
                      step="0.01"
                      value={licCost}
                      onChange={(e) => setLicCost(e.target.value)}
                      placeholder="0.00"
                    />
                  </FormField>
                  <FormField htmlFor="lic-contract" label="Contract Reference">
                    <Input
                      id="lic-contract"
                      value={licContract}
                      onChange={(e) => setLicContract(e.target.value)}
                      placeholder="EA-MS-2026"
                    />
                  </FormField>
                  <FormField htmlFor="lic-key" label="License Key (Masked on Save)">
                    <Input
                      id="lic-key"
                      type="password"
                      value={licRawKey}
                      onChange={(e) => setLicRawKey(e.target.value)}
                      placeholder="Stored securely; only last 4 displayed"
                    />
                  </FormField>
                  <FormField htmlFor="lic-rec" label="Qualified Intake Reference">
                    <Select
                      value={licReceivedItemId}
                      onValueChange={(v) => v && setLicReceivedItemId(v)}
                    >
                      <SelectTrigger id="lic-rec">
                        <SelectValue>
                          {(val) => {
                            if (val === "NONE") return "Optional — standalone entry";
                            const found = qualifiedIntakeItems.find(
                              (i) => String(i.id) === String(val),
                            );
                            return found ? `#${found.id} ${found.itemName}` : "Optional — standalone entry";
                          }}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="NONE">Optional — standalone entry</SelectItem>
                        {qualifiedIntakeItems.map((i) => (
                          <SelectItem key={i.id} value={String(i.id)}>
                            #{i.id} {i.itemName} ({i.receivingReference})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormField>
                  <div className="flex items-end md:col-span-3">
                    <Button type="submit" disabled={savingLic}>
                      <Plus className="size-4" aria-hidden="true" />
                      <span>{savingLic ? "Registering..." : "Register License"}</span>
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="text-base">Software Licenses</CardTitle>
              </div>
              <div className="flex flex-wrap gap-2">
                <Select
                  value={licenseStatusFilter}
                  onValueChange={(v) => {
                    if (v) {
                      setLicenseStatusFilter(v as "ALL" | SoftwareLicenseStatus);
                      licensesPag.setPage(0);
                    }
                  }}
                >
                  <SelectTrigger className="w-40">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All Statuses</SelectItem>
                    <SelectItem value="ACTIVE">ACTIVE</SelectItem>
                    <SelectItem value="EXPIRING_SOON">EXPIRING_SOON</SelectItem>
                    <SelectItem value="EXPIRED">EXPIRED</SelectItem>
                    <SelectItem value="SUSPENDED">SUSPENDED</SelectItem>
                    <SelectItem value="RETIRED">RETIRED</SelectItem>
                  </SelectContent>
                </Select>
                <SearchInput
                  value={licenseSearch}
                  onChange={(v) => {
                    setLicenseSearch(v);
                    licensesPag.setPage(0);
                  }}
                  placeholder="Search license or vendor..."
                  className="w-56"
                />
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <DataTable
                columns={licenseCols}
                data={licensesQuery.data?.content ?? []}
                rowKey={(r) => String(r.id)}
                isLoading={licensesQuery.isLoading}
                errorMessage={licensesQuery.isError ? formatQueryError(licensesQuery.error) : null}
                onRetry={() => void licensesQuery.refetch()}
                emptyTitle="No software licenses recorded"
                emptyDescription="Register a software license entitlement above to track seats and expirations."
              />
              <Pagination
                page={licensesPag.page}
                pageSize={licensesPag.size}
                totalPages={licensesQuery.data?.totalPages ?? 0}
                totalElements={licensesQuery.data?.totalElements ?? 0}
                onPageChange={licensesPag.setPage}
                onPageSizeChange={licensesPag.setSize}
                itemLabel="licenses"
                isLoading={licensesQuery.isFetching}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="products" className="space-y-4">
          {canManageProducts ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Add Software Product</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleCreateProduct} className="grid gap-3 md:grid-cols-3">
                  <FormField htmlFor="prod-code" label="Product Code" required>
                    <Input
                      id="prod-code"
                      value={prodCode}
                      onChange={(e) => setProdCode(e.target.value)}
                      placeholder="M365-E3"
                      required
                    />
                  </FormField>
                  <FormField htmlFor="prod-name" label="Product Name" required>
                    <Input
                      id="prod-name"
                      value={prodName}
                      onChange={(e) => setProdName(e.target.value)}
                      placeholder="Microsoft 365 E3"
                      required
                    />
                  </FormField>
                  <FormField htmlFor="prod-pub" label="Publisher" required>
                    <Input
                      id="prod-pub"
                      value={prodPublisher}
                      onChange={(e) => setProdPublisher(e.target.value)}
                      placeholder="Microsoft"
                      required
                    />
                  </FormField>
                  <FormField htmlFor="prod-ver" label="Version Family">
                    <Input
                      id="prod-ver"
                      value={prodVersion}
                      onChange={(e) => setProdVersion(e.target.value)}
                      placeholder="2026 LTS / Cloud"
                    />
                  </FormField>
                  <FormField htmlFor="prod-cat" label="Software Category">
                    <Select value={prodCatId} onValueChange={(v) => v && setProdCatId(v)}>
                      <SelectTrigger id="prod-cat">
                        <SelectValue placeholder="Optional category">
                          {(val) => {
                            const found = softwareCategories.find(
                              (c) => String(c.id) === String(val),
                            );
                            return found ? `${found.code} — ${found.name}` : "Optional category";
                          }}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {softwareCategories.map((c) => (
                          <SelectItem key={c.id} value={String(c.id)}>
                            {c.code} — {c.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormField>
                  <FormField htmlFor="prod-req" label="License Policy">
                    <Select
                      value={prodLicRequired ? "YES" : "NO"}
                      onValueChange={(v) => setProdLicRequired(v === "YES")}
                    >
                      <SelectTrigger id="prod-req">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="YES">Commercial / License Required</SelectItem>
                        <SelectItem value="NO">Open Source / No License Required</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormField>
                  <FormField htmlFor="prod-desc" label="Description" className="md:col-span-3">
                    <Textarea
                      id="prod-desc"
                      rows={1}
                      value={prodDesc}
                      onChange={(e) => setProdDesc(e.target.value)}
                    />
                  </FormField>
                  <div>
                    <Button type="submit" disabled={savingProd}>
                      <Plus className="size-4" aria-hidden="true" />
                      <span>{savingProd ? "Creating..." : "Create Product"}</span>
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
              <CardTitle className="text-base">Software Product Catalog</CardTitle>
              <SearchInput
                value={productSearch}
                onChange={(v) => {
                  setProductSearch(v);
                  productsPag.setPage(0);
                }}
                placeholder="Search products or publisher..."
                className="w-60"
              />
            </CardHeader>
            <CardContent className="space-y-4">
              <DataTable
                columns={productCols}
                data={productsQuery.data?.content ?? []}
                rowKey={(r) => String(r.id)}
                isLoading={productsQuery.isLoading}
                emptyTitle="No software products registered"
                emptyDescription="Create a software product above before registering software licenses."
              />
              <Pagination
                page={productsPag.page}
                pageSize={productsPag.size}
                totalPages={productsQuery.data?.totalPages ?? 0}
                totalElements={productsQuery.data?.totalElements ?? 0}
                onPageChange={productsPag.setPage}
                onPageSizeChange={productsPag.setSize}
                itemLabel="products"
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="allocations" className="space-y-4">
          {canAllocate ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Allocate License Seat</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleAllocateSeat} className="grid gap-3 md:grid-cols-4">
                  <FormField htmlFor="alloc-lic" label="Software License" required>
                    <Select value={allocLicenseId} onValueChange={(v) => v && setAllocLicenseId(v)}>
                      <SelectTrigger id="alloc-lic">
                        <SelectValue placeholder="Select license">
                          {(val) => {
                            const found = licenseOptions.find(
                              (l) => String(l.id) === String(val),
                            );
                            return found
                              ? `${found.licenseCode} (${found.availableQuantity} free)`
                              : "Select license";
                          }}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {licenseOptions.map((l) => (
                          <SelectItem key={l.id} value={String(l.id)}>
                            {l.licenseCode} — {l.licenseName} ({l.availableQuantity} free)
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormField>
                  <FormField htmlFor="alloc-target-type" label="Target Type" required>
                    <Select
                      value={allocTargetType}
                      onValueChange={(v) => v && setAllocTargetType(v as AllocationTargetType)}
                    >
                      <SelectTrigger id="alloc-target-type">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="EMPLOYEE">EMPLOYEE (User Seat)</SelectItem>
                        <SelectItem value="DEVICE">DEVICE (Hardware Asset)</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormField>
                  {allocTargetType === "EMPLOYEE" ? (
                    <FormField htmlFor="alloc-emp" label="Employee" required>
                      <Select value={allocEmployeeId} onValueChange={(v) => v && setAllocEmployeeId(v)}>
                        <SelectTrigger id="alloc-emp">
                          <SelectValue placeholder="Select employee">
                            {(val) => {
                              const found = employeeOptions.find(
                                (emp) => String(emp.id) === String(val),
                              );
                              return found
                                ? `${found.employeeCode} — ${found.fullName}`
                                : "Select employee";
                            }}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          {employeeOptions.map((emp) => (
                            <SelectItem key={emp.id} value={String(emp.id)}>
                              {emp.employeeCode} — {emp.fullName}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormField>
                  ) : (
                    <FormField htmlFor="alloc-asset" label="Hardware Asset" required>
                      <Select value={allocAssetId} onValueChange={(v) => v && setAllocAssetId(v)}>
                        <SelectTrigger id="alloc-asset">
                          <SelectValue placeholder="Select device">
                            {(val) => {
                              const found = eligibleAssets.find(
                                (a) => String(a.id) === String(val),
                              );
                              return found
                                ? `${found.assetTag} — ${found.name}`
                                : "Select device";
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
                  )}
                  <FormField htmlFor="alloc-notes" label="Allocation Notes">
                    <Input
                      id="alloc-notes"
                      value={allocNotes}
                      onChange={(e) => setAllocNotes(e.target.value)}
                      placeholder="Department or seat assignment note"
                    />
                  </FormField>
                  <div className="md:col-span-4">
                    <Button type="submit" disabled={savingAlloc}>
                      {savingAlloc ? "Allocating..." : "Allocate Seat"}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle className="text-base">License Allocation Ledger</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <DataTable
                columns={allocationCols}
                data={allocationsQuery.data?.content ?? []}
                rowKey={(r) => String(r.id)}
                isLoading={allocationsQuery.isLoading}
                emptyTitle="No seat allocations yet"
                emptyDescription="Allocate an active license seat to an employee or hardware device."
              />
              <Pagination
                page={allocsPag.page}
                pageSize={allocsPag.size}
                totalPages={allocationsQuery.data?.totalPages ?? 0}
                totalElements={allocationsQuery.data?.totalElements ?? 0}
                onPageChange={allocsPag.setPage}
                onPageSizeChange={allocsPag.setSize}
                itemLabel="allocations"
              />
            </CardContent>
          </Card>
        </TabsContent>

        {!isOfficer ? (
          <TabsContent value="installations" className="space-y-4">
            <Card>
              <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
                <CardTitle className="text-base">Software Installations</CardTitle>
                <Select
                  value={installComplianceFilter}
                  onValueChange={(v) => {
                    if (v) {
                      setInstallComplianceFilter(v as "ALL" | InstallationComplianceStatus);
                      installsPag.setPage(0);
                    }
                  }}
                >
                  <SelectTrigger className="w-48">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All Compliance States</SelectItem>
                    <SelectItem value="COMPLIANT">COMPLIANT</SelectItem>
                    <SelectItem value="REVIEW_REQUIRED">REVIEW_REQUIRED</SelectItem>
                    <SelectItem value="NON_COMPLIANT">NON_COMPLIANT</SelectItem>
                    <SelectItem value="REMOVED">REMOVED</SelectItem>
                  </SelectContent>
                </Select>
              </CardHeader>
              <CardContent className="space-y-4">
                <DataTable
                  columns={installationCols}
                  data={installationsQuery.data?.content ?? []}
                  rowKey={(r) => String(r.id)}
                  isLoading={installationsQuery.isLoading}
                  emptyTitle="No software installations recorded"
                  emptyDescription="Software installation records logged by Workshop Technicians appear here."
                />
                <Pagination
                  page={installsPag.page}
                  pageSize={installsPag.size}
                  totalPages={installationsQuery.data?.totalPages ?? 0}
                  totalElements={installationsQuery.data?.totalElements ?? 0}
                  onPageChange={installsPag.setPage}
                  onPageSizeChange={installsPag.setSize}
                  itemLabel="installations"
                />
              </CardContent>
            </Card>
          </TabsContent>
        ) : null}

        <TabsContent value="renewals" className="space-y-4">
          {canSubmitRenewal ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Submit Software License Renewal Request
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSubmitRenewal} className="grid gap-3 md:grid-cols-4">
                  <FormField htmlFor="ren-code" label="Renewal Reference" required>
                    <Input
                      id="ren-code"
                      value={renCode}
                      onChange={(e) => setRenCode(e.target.value)}
                      placeholder="REN-2027-001"
                      required
                    />
                  </FormField>
                  <FormField htmlFor="ren-lic" label="License to Renew" required>
                    <Select value={renLicenseId} onValueChange={(v) => v && setRenLicenseId(v)}>
                      <SelectTrigger id="ren-lic">
                        <SelectValue placeholder="Select license">
                          {(val) => {
                            const found = licenseOptions.find(
                              (l) => String(l.id) === String(val),
                            );
                            return found ? `${found.licenseCode} — ${found.licenseName}` : "Select license";
                          }}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {licenseOptions.map((l) => (
                          <SelectItem key={l.id} value={String(l.id)}>
                            {l.licenseCode} — {l.licenseName}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormField>
                  <FormField htmlFor="ren-qty" label="Requested Seat Count" required>
                    <Input
                      id="ren-qty"
                      type="number"
                      min={1}
                      value={renQty}
                      onChange={(e) => setRenQty(e.target.value)}
                      required
                    />
                  </FormField>
                  <FormField htmlFor="ren-exp" label="Proposed Expiration Date">
                    <Input
                      id="ren-exp"
                      type="date"
                      value={renProposedExpiry}
                      onChange={(e) => setRenProposedExpiry(e.target.value)}
                    />
                  </FormField>
                  <FormField htmlFor="ren-cost" label="Estimated Cost">
                    <Input
                      id="ren-cost"
                      type="number"
                      min={0}
                      step="0.01"
                      value={renEstimatedCost}
                      onChange={(e) => setRenEstimatedCost(e.target.value)}
                      placeholder="0.00"
                    />
                  </FormField>
                  <FormField htmlFor="ren-just" label="Business Justification" required className="md:col-span-3">
                    <Input
                      id="ren-just"
                      value={renJustification}
                      onChange={(e) => setRenJustification(e.target.value)}
                      placeholder="Annual license extension / seat expansion justification"
                      required
                    />
                  </FormField>
                  <div className="md:col-span-4">
                    <Button type="submit" disabled={savingRenewal}>
                      {savingRenewal ? "Submitting..." : "Submit Renewal Request"}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
              <CardTitle className="text-base">License Renewal Queue</CardTitle>
              <Select
                value={renewalStatusFilter}
                onValueChange={(v) => {
                  if (v) {
                    setRenewalStatusFilter(v as "ALL" | RenewalRequestStatus);
                    renewalsPag.setPage(0);
                  }
                }}
              >
                <SelectTrigger className="w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Statuses</SelectItem>
                  <SelectItem value="PENDING_APPROVAL">PENDING_APPROVAL</SelectItem>
                  <SelectItem value="APPROVED">APPROVED</SelectItem>
                  <SelectItem value="REJECTED">REJECTED</SelectItem>
                  <SelectItem value="COMPLETED">COMPLETED</SelectItem>
                </SelectContent>
              </Select>
            </CardHeader>
            <CardContent className="space-y-4">
              <DataTable
                columns={renewalCols}
                data={renewalsQuery.data?.content ?? []}
                rowKey={(r) => String(r.id)}
                isLoading={renewalsQuery.isLoading}
                emptyTitle="No license renewal requests"
                emptyDescription="Submitted renewal requests and managerial decisions appear here."
              />
              <Pagination
                page={renewalsPag.page}
                pageSize={renewalsPag.size}
                totalPages={renewalsQuery.data?.totalPages ?? 0}
                totalElements={renewalsQuery.data?.totalElements ?? 0}
                onPageChange={renewalsPag.setPage}
                onPageSizeChange={renewalsPag.setSize}
                itemLabel="renewals"
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="returns" className="space-y-4">
          <Card>
            <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="text-base">
                  Custodian Hardware Return Confirmations
                </CardTitle>
              </div>
              <Select
                value={returnStatusFilter}
                onValueChange={(v) => {
                  if (v) {
                    setReturnStatusFilter(
                      v as "ALL" | "PENDING_CONFIRMATION" | "CONFIRMED" | "CANCELLED",
                    );
                    returnsPag.setPage(0);
                  }
                }}
              >
                <SelectTrigger className="w-52">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Returns</SelectItem>
                  <SelectItem value="PENDING_CONFIRMATION">PENDING_CONFIRMATION</SelectItem>
                  <SelectItem value="CONFIRMED">CONFIRMED</SelectItem>
                  <SelectItem value="CANCELLED">CANCELLED</SelectItem>
                </SelectContent>
              </Select>
            </CardHeader>
            <CardContent className="space-y-4">
              <DataTable
                columns={returnCols}
                data={returnsQuery.data?.content ?? []}
                rowKey={(r) => String(r.id)}
                isLoading={returnsQuery.isLoading}
                emptyTitle="No asset returns matching filter"
                emptyDescription="When custodians request to return an assigned asset, confirm inspection here."
              />
              <Pagination
                page={returnsPag.page}
                pageSize={returnsPag.size}
                totalPages={returnsQuery.data?.totalPages ?? 0}
                totalElements={returnsQuery.data?.totalElements ?? 0}
                onPageChange={returnsPag.setPage}
                onPageSizeChange={returnsPag.setSize}
                itemLabel="returns"
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="reservations" className="space-y-4">
          <Card>
            <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
              <CardTitle className="text-base">
                License Seat Reservations ({reservationsQuery.data?.totalElements ?? 0})
              </CardTitle>
              <div className="flex flex-wrap items-center gap-2">
                <Select
                  value={reservationStatusFilter}
                  onValueChange={(v) => {
                    if (v) {
                      setReservationStatusFilter(v as "ALL" | LicenseReservationStatus);
                      reservationsPag.setPage(0);
                    }
                  }}
                >
                  <SelectTrigger className="w-44">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All Statuses</SelectItem>
                    <SelectItem value="RESERVED">RESERVED</SelectItem>
                    <SelectItem value="ALLOCATED">ALLOCATED</SelectItem>
                    <SelectItem value="RELEASED">RELEASED</SelectItem>
                    <SelectItem value="EXPIRED">EXPIRED</SelectItem>
                  </SelectContent>
                </Select>
                {canManageLicenses ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      setErrorMsg(null);
                      try {
                        const res = await softwareServiceClient.expireStaleReservations();
                        notify({
                          tone: "info",
                          title: "Expiration sweep complete",
                          description: `Released ${res.data.expiredCount} expired reservation(s).`,
                        });
                        await Promise.all([
                          invalidateAllSoftware(),
                          queryClient.invalidateQueries({ queryKey: ["software", "reservations"] }),
                        ]);
                      } catch (err) {
                        setErrorMsg(resolveErrorMessage(err));
                      }
                    }}
                  >
                    <RefreshCw className="size-3.5" aria-hidden="true" />
                    <span>Expire Stale</span>
                  </Button>
                ) : null}
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <DataTable<LicenseSeatReservation>
                columns={[
                  {
                    key: "code",
                    header: "Reservation",
                    cell: (r) => (
                      <div>
                        <p className="text-xs font-medium tabular-nums">{r.reservationCode}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {r.requestNumber ?? "Direct reservation"}
                        </p>
                      </div>
                    ),
                  },
                  {
                    key: "entitlement",
                    header: "Product & License",
                    cell: (r) => (
                      <div className="text-xs">
                        <p className="font-medium">{r.productName}</p>
                        <p className="font-mono text-muted-foreground">{r.licenseCode}</p>
                      </div>
                    ),
                  },
                  {
                    key: "target",
                    header: "Target",
                    cell: (r) => (
                      <span className="text-xs">
                        {r.allocationTargetType === "EMPLOYEE"
                          ? r.employeeName ?? r.employeeCode ?? "—"
                          : r.assetTag ?? "—"}
                      </span>
                    ),
                  },
                  {
                    key: "expiry",
                    header: "Expires",
                    cell: (r) => (
                      <div className="text-xs">
                        <p>{formatTimestamp(r.expiresAt)}</p>
                        {r.protectedDuringInstall ? (
                          <StatusBadge label="INSTALLING" tone="info" />
                        ) : null}
                      </div>
                    ),
                  },
                  {
                    key: "status",
                    header: "Status",
                    cell: (r) => (
                      <StatusBadge
                        label={r.status}
                        tone={
                          r.status === "ALLOCATED"
                            ? "success"
                            : r.status === "RESERVED"
                              ? "info"
                              : r.status === "EXPIRED"
                                ? "danger"
                                : "neutral"
                        }
                      />
                    ),
                  },
                  {
                    key: "actions",
                    header: "Action",
                    cell: (r) =>
                      canAllocate && r.status === "RESERVED" && !r.protectedDuringInstall ? (
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          disabled={releasingReservationId === r.id}
                          onClick={async () => {
                            setErrorMsg(null);
                            setReleasingReservationId(r.id);
                            try {
                              await softwareServiceClient.releaseReservation(
                                r.id,
                                "Released by Asset Officer from Software Management",
                              );
                              notify({
                                tone: "success",
                                title: `Released ${r.reservationCode}`,
                                description: `Seat returned to available capacity on ${r.licenseCode}.`,
                              });
                              await Promise.all([
                                invalidateAllSoftware(),
                                queryClient.invalidateQueries({ queryKey: ["software", "reservations"] }),
                              ]);
                            } catch (err) {
                              setErrorMsg(resolveErrorMessage(err));
                            } finally {
                              setReleasingReservationId(null);
                            }
                          }}
                        >
                          <span>Release</span>
                        </Button>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          {r.releaseReason ?? (r.convertedAt ? formatTimestamp(r.convertedAt) : "—")}
                        </span>
                      ),
                  },
                ]}
                data={reservationsQuery.data?.content ?? []}
                rowKey={(r) => String(r.id)}
                isLoading={reservationsQuery.isLoading}
                errorMessage={
                  reservationsQuery.isError
                    ? formatQueryError(reservationsQuery.error)
                    : null
                }
                emptyTitle="No license reservations"
                emptyDescription="Reservations created when approving software requests appear here with expiry tracking."
              />
              <Pagination
                page={reservationsPag.page}
                pageSize={reservationsPag.size}
                totalPages={reservationsQuery.data?.totalPages ?? 0}
                totalElements={reservationsQuery.data?.totalElements ?? 0}
                onPageChange={reservationsPag.setPage}
                onPageSizeChange={reservationsPag.setSize}
                itemLabel="reservations"
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
