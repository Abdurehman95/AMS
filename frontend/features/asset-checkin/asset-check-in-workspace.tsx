"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  Box,
  Camera,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Cpu,
  Info,
  Keyboard,
  Laptop,
  PackageCheck,
  Printer,
  RefreshCw,
  Search,
  Upload,
  Users,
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type {
  AccessoryInspectionInput,
  AccessoryReturnCondition,
  AcknowledgmentStatus,
  CheckInCondition,
  CheckInDetail,
  CheckInReturnReason,
  ChecklistItemRecord,
  FunctionalCheckRecord,
  FunctionalCheckStatus,
  ReadinessCheckStatus,
  VerifyAssetCheckInResponse,
} from "@/entities/asset-checkin/model/asset-checkin.types";
import { CameraBarcodeScanner } from "@/features/asset-checkin/camera-barcode-scanner";
import { useAuth } from "@/features/authentication/hooks/use-auth";
import { hasUserPermission } from "@/features/authentication/utils/roles";
import {
  formatTimestamp,
  resolveErrorMessage,
} from "@/features/dashboards/shared/format-error";
import { assetCheckInServiceClient } from "@/services/asset-checkin-service";
import { assetServiceClient } from "@/services/asset-service";
import { maintenanceServiceClient } from "@/services/maintenance-service";
import { AssetBarcodeLabel } from "@/shared/components/branding/asset-barcode-label";
import {
  DataTable,
  type DataTableColumn,
} from "@/shared/components/data-display/data-table";
import { StatusBadge } from "@/shared/components/data-display/status-badge";
import { FeedbackBanner } from "@/shared/components/feedback/feedback-banner";
import { FormField } from "@/shared/components/forms/form-field";
import { Pagination, usePagination } from "@/shared/components/pagination";
import { useToast } from "@/shared/providers/ToastProvider";

type Stage = 1 | 2 | 3 | 4 | 5 | 6 | 7;
type IdentifyMode = "manual" | "camera";

const ASSET_TAG_REGEX = /^[A-Za-z0-9._-]{2,80}$/;

const STAGE_LABELS: Array<{ num: Stage; title: string }> = [
  { num: 1, title: "Identify Asset" },
  { num: 2, title: "Verify Asset" },
  { num: 3, title: "Physical Receipt" },
  { num: 4, title: "Inspect Asset" },
  { num: 5, title: "Acknowledgment" },
  { num: 6, title: "Review & Confirm" },
  { num: 7, title: "Receipt & Status" },
];

const RETURN_REASONS: Array<{ value: CheckInReturnReason; label: string }> = [
  { value: "REPLACEMENT", label: "Replacement" },
  { value: "TEMPORARY_RETURN", label: "Temporary Return" },
  { value: "DEPARTMENT_REASSIGNMENT", label: "Department Reassignment" },
  { value: "MAINTENANCE", label: "Maintenance / Repair" },
  { value: "NO_LONGER_REQUIRED", label: "No Longer Required" },
  { value: "OTHER", label: "Other" },
];

const CHECKLIST_STATUS_OPTIONS = [
  "OK",
  "FAIR",
  "DAMAGED",
  "MISSING",
  "N/A",
] as const;

function isComputerCategory(categoryName?: string | null): boolean {
  if (!categoryName) return false;
  const lower = categoryName.toLowerCase();
  return (
    lower.includes("laptop") ||
    lower.includes("desktop") ||
    lower.includes("computer") ||
    lower.includes("workstation") ||
    lower.includes("notebook") ||
    lower.includes("server")
  );
}

function buildDefaultChecklist(
  categoryName?: string | null,
): ChecklistItemRecord[] {
  if (isComputerCategory(categoryName)) {
    return [
      { itemKey: "screen", label: "Screen / Display", status: "OK", notes: "" },
      { itemKey: "keyboard", label: "Keyboard", status: "OK", notes: "" },
      {
        itemKey: "touchpad",
        label: "Touchpad / Pointing",
        status: "OK",
        notes: "",
      },
      {
        itemKey: "casing",
        label: "Body / Casing",
        status: "OK",
        notes: "",
      },
      {
        itemKey: "ports",
        label: "Ports / Connectors",
        status: "OK",
        notes: "",
      },
      { itemKey: "battery", label: "Battery", status: "OK", notes: "" },
      {
        itemKey: "power",
        label: "Power Adapter / Operation",
        status: "OK",
        notes: "",
      },
      {
        itemKey: "visible_damage",
        label: "Visible Damage / Cracks",
        status: "OK",
        notes: "",
      },
    ];
  }
  return [
    { itemKey: "casing", label: "Body / Casing", status: "OK", notes: "" },
    {
      itemKey: "power",
      label: "Power Operation",
      status: "OK",
      notes: "",
    },
    {
      itemKey: "visible_damage",
      label: "Visible Damage / Cracks",
      status: "OK",
      notes: "",
    },
    {
      itemKey: "connectors",
      label: "Connectors / Cables",
      status: "OK",
      notes: "",
    },
  ];
}

function buildDefaultFunctionalChecks(
  categoryName?: string | null,
): FunctionalCheckRecord[] {
  if (isComputerCategory(categoryName)) {
    return [
      {
        checkKey: "powers_on",
        label: "Powers On & Boots",
        result: "PASS",
        notes: "",
      },
      {
        checkKey: "display_output",
        label: "Display Output",
        result: "PASS",
        notes: "",
      },
      {
        checkKey: "keyboard_input",
        label: "Keyboard / Input Response",
        result: "PASS",
        notes: "",
      },
      {
        checkKey: "network",
        label: "Network / Wi-Fi",
        result: "PASS",
        notes: "",
      },
      {
        checkKey: "audio",
        label: "Audio / Microphone",
        result: "NOT_TESTED",
        notes: "",
      },
      {
        checkKey: "charging",
        label: "Charging / Power Delivery",
        result: "PASS",
        notes: "",
      },
    ];
  }
  return [
    {
      checkKey: "powers_on",
      label: "Powers On",
      result: "PASS",
      notes: "",
    },
    {
      checkKey: "core_function",
      label: "Core Function Verified",
      result: "PASS",
      notes: "",
    },
    {
      checkKey: "connectivity",
      label: "Connectivity / Ports",
      result: "NOT_TESTED",
      notes: "",
    },
  ];
}

function hasFailedFunctional(checks: FunctionalCheckRecord[]): boolean {
  return checks.some((c) => c.result === "FAIL");
}

function requiresWorkshop(
  condition: CheckInCondition | null | undefined,
  checks: FunctionalCheckRecord[],
): boolean {
  return (
    condition === "DAMAGED" ||
    condition === "FAULTY" ||
    hasFailedFunctional(checks)
  );
}

function CheckInAssetImage({
  assetId,
  assetTag,
  assetName,
}: {
  assetId: number;
  assetTag: string;
  assetName: string;
}) {
  const [loaded, setLoaded] = useState<{ assetId: number; url: string } | null>(
    null,
  );
  const [resolvedAssetId, setResolvedAssetId] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;

    assetServiceClient
      .listAssetDocuments(assetId)
      .then((res) => {
        if (!active) return null;
        const docs = res.data ?? [];
        const imageDoc =
          docs.find((d) => d.documentType.toUpperCase() === "ASSET_IMAGE") ??
          docs.find(
            (d) =>
              d.documentType.toUpperCase() !== "CHECKIN_PHOTO" &&
              (d.contentType === "image/png" || d.contentType === "image/jpeg"),
          );
        if (!imageDoc) {
          setResolvedAssetId(assetId);
          return null;
        }
        return assetServiceClient.getAssetDocumentBlob(assetId, imageDoc.id);
      })
      .then((blob) => {
        if (!active || !blob) return;
        objectUrl = URL.createObjectURL(blob);
        setLoaded({ assetId, url: objectUrl });
        setResolvedAssetId(assetId);
      })
      .catch(() => {
        if (!active) return;
        setResolvedAssetId(assetId);
      });

    return () => {
      active = false;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [assetId]);

  const imageUrl = loaded?.assetId === assetId ? loaded.url : null;
  const isLoading = resolvedAssetId !== assetId;

  return (
    <div className="flex h-full min-h-60 items-center justify-center overflow-hidden rounded-2xl border border-[#DCE2EA] bg-[#F3F5F8] p-3">
      {imageUrl ? (
        <img
          src={imageUrl}
          alt={`${assetName} (${assetTag})`}
          className="h-full max-h-80 w-full rounded-xl object-contain"
        />
      ) : (
        <div className="flex flex-col items-center justify-center gap-2 text-center text-muted-foreground">
          <div className="flex size-16 items-center justify-center rounded-2xl bg-white shadow-sm">
            <Laptop className="size-8 text-[#04264A]/60" aria-hidden="true" />
          </div>
          <p className="text-xs font-medium text-[#252B35]">
            {isLoading ? "Loading asset image..." : "No image attached"}
          </p>
          <p className="font-mono text-[11px]">{assetTag}</p>
        </div>
      )}
    </div>
  );
}

export function AssetCheckInWorkspace() {
  const { user } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const canCheckIn = hasUserPermission(user, "ASSET_RETURN_CONFIRM");

  const lookupInFlightRef = useRef(false);

  const [activeTab, setActiveTab] = useState<"wizard" | "history">("wizard");
  const [stage, setStage] = useState<Stage>(1);
  const [identifyMode, setIdentifyMode] = useState<IdentifyMode>("manual");
  const [assetTagInput, setAssetTagInput] = useState("");
  const [verified, setVerified] = useState<VerifyAssetCheckInResponse | null>(
    null,
  );
  const [activeRecord, setActiveRecord] = useState<CheckInDetail | null>(null);

  // Stage 3: Physical Receipt Confirmation
  const [physicalReceiptConfirmed, setPhysicalReceiptConfirmed] =
    useState(false);
  const [tagMatchesDatabase, setTagMatchesDatabase] = useState(false);
  const [serialModelVerified, setSerialModelVerified] = useState(false);
  const [returnReasonCode, setReturnReasonCode] =
    useState<CheckInReturnReason>("REPLACEMENT");
  const [returnReason, setReturnReason] = useState("");
  const [actualPresenterName, setActualPresenterName] = useState("");
  const [actualPresenterSubjectId, setActualPresenterSubjectId] = useState("");
  const [thirdPartyReturn, setThirdPartyReturn] = useState(false);
  const [discrepancyNotes, setDiscrepancyNotes] = useState("");

  // Stage 4: Physical Inspection & Functional Checks
  const [inspectionCondition, setInspectionCondition] =
    useState<CheckInCondition>("GOOD");
  const [inspectionComments, setInspectionComments] = useState("");
  const [physicalChecklist, setPhysicalChecklist] = useState<
    ChecklistItemRecord[]
  >([]);
  const [functionalChecks, setFunctionalChecks] = useState<
    FunctionalCheckRecord[]
  >([]);
  const [accessories, setAccessories] = useState<AccessoryInspectionInput[]>(
    [],
  );

  // Stage 5: Employee Acknowledgment
  const [ackStatus, setAckStatus] =
    useState<Exclude<AcknowledgmentStatus, "PENDING">>("AGREED");
  const [ackComments, setAckComments] = useState("");
  const [unavailableReason, setUnavailableReason] = useState("");
  const [witnessInfo, setWitnessInfo] = useState("");

  // Stage 6: Confirm Check-In
  const [confirmationNotes, setConfirmationNotes] = useState("");

  // Stage 7: Readiness / Workshop receipt
  const [physicalUsable, setPhysicalUsable] = useState(true);
  const [backupStatus, setBackupStatus] =
    useState<ReadinessCheckStatus>("COMPLETED");
  const [dataWipeStatus, setDataWipeStatus] =
    useState<ReadinessCheckStatus>("COMPLETED");
  const [licenseReleaseStatus, setLicenseReleaseStatus] =
    useState<ReadinessCheckStatus>("NOT_APPLICABLE");
  const [accessoriesReviewed, setAccessoriesReviewed] = useState(true);
  const [readinessComments, setReadinessComments] = useState("");
  const [receiptRemarks, setReceiptRemarks] = useState("");

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: "success" | "destructive" | "warning";
    title: string;
    message: string;
  } | null>(null);

  const historyPag = usePagination(10);

  const historyQuery = useQuery({
    queryKey: ["asset-check-in", "list", historyPag.page, historyPag.size],
    queryFn: async () =>
      (
        await assetCheckInServiceClient.listCheckIns({
          page: historyPag.page,
          size: historyPag.size,
        })
      ).data,
  });

  const linkedMaintenanceId =
    stage === 7 &&
    activeRecord?.maintenanceReferralStatus === "REFERRED" &&
    activeRecord.maintenanceRequestId
      ? activeRecord.maintenanceRequestId
      : null;

  const linkedMaintenanceQuery = useQuery({
    queryKey: ["asset-check-in", "maintenance", linkedMaintenanceId],
    enabled: linkedMaintenanceId !== null,
    queryFn: async () =>
      (await maintenanceServiceClient.getRequest(linkedMaintenanceId!)).data,
  });

  const resetWizard = () => {
    setStage(1);
    setIdentifyMode("manual");
    setAssetTagInput("");
    setVerified(null);
    setActiveRecord(null);
    setPhysicalReceiptConfirmed(false);
    setTagMatchesDatabase(false);
    setSerialModelVerified(false);
    setReturnReasonCode("REPLACEMENT");
    setReturnReason("");
    setActualPresenterName("");
    setActualPresenterSubjectId("");
    setThirdPartyReturn(false);
    setDiscrepancyNotes("");
    setInspectionCondition("GOOD");
    setInspectionComments("");
    setPhysicalChecklist([]);
    setFunctionalChecks([]);
    setAccessories([]);
    setAckStatus("AGREED");
    setAckComments("");
    setUnavailableReason("");
    setWitnessInfo("");
    setConfirmationNotes("");
    setPhysicalUsable(true);
    setBackupStatus("COMPLETED");
    setDataWipeStatus("COMPLETED");
    setLicenseReleaseStatus("NOT_APPLICABLE");
    setAccessoriesReviewed(true);
    setReadinessComments("");
    setReceiptRemarks("");
    setFeedback(null);
  };

  const invalidateHistory = async () => {
    await queryClient.invalidateQueries({ queryKey: ["asset-check-in"] });
  };

  const hydrateFromRecord = useCallback((record: CheckInDetail) => {
    setActiveRecord(record);
    setAssetTagInput(record.assetTag);
    setPhysicalReceiptConfirmed(Boolean(record.physicalReceiptConfirmed));
    setTagMatchesDatabase(Boolean(record.tagMatchesDatabase));
    setSerialModelVerified(Boolean(record.serialModelVerified));
    setReturnReasonCode(record.returnReasonCode ?? "REPLACEMENT");
    setReturnReason(record.returnReason ?? "");
    setActualPresenterName(record.actualPresenterName ?? record.employeeName);
    setActualPresenterSubjectId(record.actualPresenterSubjectId ?? "");
    setThirdPartyReturn(Boolean(record.thirdPartyReturn));
    setDiscrepancyNotes(record.discrepancyNotes ?? "");
    setInspectionCondition(record.inspectionCondition ?? "GOOD");
    setInspectionComments(record.inspectionComments ?? "");
    setPhysicalChecklist(
      record.physicalChecklist && record.physicalChecklist.length > 0
        ? record.physicalChecklist.map((item) => ({
            ...item,
            notes: item.notes ?? "",
          }))
        : buildDefaultChecklist(record.categoryName),
    );
    setFunctionalChecks(
      record.functionalChecks && record.functionalChecks.length > 0
        ? record.functionalChecks.map((item) => ({
            ...item,
            notes: item.notes ?? "",
          }))
        : buildDefaultFunctionalChecks(record.categoryName),
    );
    setAccessories(
      record.accessories.map((a) => ({
        inventoryItemId: a.inventoryItemId,
        accessorySku: a.accessorySku,
        accessoryName: a.accessoryName,
        expectedQuantity: a.expectedQuantity,
        returnedQuantity: a.returnedQuantity,
        returnCondition: a.returnCondition,
        comments: a.comments ?? "",
      })),
    );
    if (record.acknowledgmentStatus !== "PENDING") {
      setAckStatus(record.acknowledgmentStatus);
    }
    setAckComments(record.acknowledgmentComments ?? "");
    setUnavailableReason(record.unavailableReason ?? "");
    setWitnessInfo(record.witnessInformation ?? "");
    if (record.readinessAssessment) {
      setPhysicalUsable(record.readinessAssessment.physicalUsable);
      setBackupStatus(record.readinessAssessment.backupStatus);
      setDataWipeStatus(record.readinessAssessment.dataWipeStatus);
      setLicenseReleaseStatus(record.readinessAssessment.licenseReleaseStatus);
      setAccessoriesReviewed(record.readinessAssessment.accessoriesReviewed);
      setReadinessComments(record.readinessAssessment.readinessComments ?? "");
    } else {
      setLicenseReleaseStatus(
        record.activeDeviceLicenseCount > 0 ? "PENDING" : "NOT_APPLICABLE",
      );
    }

    if (record.status === "CONFIRMED") {
      setStage(7);
    } else if (record.acknowledgmentStatus !== "PENDING") {
      setStage(6);
    } else if (record.inspectionCondition) {
      setStage(5);
    } else if (record.physicalReceiptConfirmed) {
      setStage(4);
    } else {
      setStage(3);
    }
  }, []);

  /**
   * Single shared asset lookup used by BOTH Manual Entry and Camera Code 128 Scanning.
   */
  const runLookup = useCallback(
    async (rawTag: string, source: IdentifyMode) => {
      if (lookupInFlightRef.current) {
        return;
      }
      const trimmed = rawTag.trim();
      setAssetTagInput(trimmed);
      if (!trimmed) {
        setFeedback({
          tone: "destructive",
          title: "Asset tag required",
          message:
            "Enter an asset tag (for example AST-0025) before verifying.",
        });
        return;
      }
      if (!ASSET_TAG_REGEX.test(trimmed)) {
        setFeedback({
          tone: "destructive",
          title: "Invalid asset tag format",
          message:
            "Asset tags must be 2–80 alphanumeric characters (dashes, dots, or underscores allowed).",
        });
        return;
      }

      lookupInFlightRef.current = true;
      setBusy(true);
      setFeedback(null);
      setVerified(null);
      setActiveRecord(null);
      try {
        const res = await assetCheckInServiceClient.verifyAssetTag(trimmed);
        setVerified(res.data);
        setActualPresenterName(res.data.employeeName);
        setActualPresenterSubjectId(res.data.employeeSubjectId);
        setAccessories(
          res.data.issuedAccessories.map((acc) => ({
            inventoryItemId: acc.inventoryItemId,
            accessorySku: acc.sku,
            accessoryName: acc.name,
            expectedQuantity: acc.netQuantity,
            returnedQuantity: acc.netQuantity,
            returnCondition: "RETURNED",
            comments: "",
          })),
        );
        setPhysicalChecklist(buildDefaultChecklist(res.data.categoryName));
        setFunctionalChecks(
          buildDefaultFunctionalChecks(res.data.categoryName),
        );
        setLicenseReleaseStatus(
          res.data.activeDeviceLicenseCount > 0 ? "PENDING" : "NOT_APPLICABLE",
        );

        if (res.data.existingDraftReturnId) {
          const draft = await assetCheckInServiceClient.getCheckIn(
            res.data.existingDraftReturnId,
          );
          hydrateFromRecord(draft.data);
          setFeedback({
            tone: "warning",
            title: "Resumed draft check-in",
            message: `Found in-progress check-in ${draft.data.returnReference}.`,
          });
        } else {
          setStage(2);
          notify({
            tone: "success",
            title: "Asset verified",
            description:
              source === "camera"
                ? `Code 128 barcode decoded (${res.data.assetTag}). Review verified specifications.`
                : `${res.data.assetTag} loaded from database. Review verified specifications.`,
          });
        }
      } catch (err) {
        setFeedback({
          tone: "destructive",
          title: "Verification failed",
          message: resolveErrorMessage(err),
        });
      } finally {
        lookupInFlightRef.current = false;
        setBusy(false);
      }
    },
    [hydrateFromRecord, notify],
  );

  const handleManualVerify = (e: FormEvent) => {
    e.preventDefault();
    void runLookup(assetTagInput, "manual");
  };

  const handleSaveReceipt = async () => {
    const tag = verified?.assetTag ?? activeRecord?.assetTag;
    if (!tag) return;

    if (!physicalReceiptConfirmed) {
      setFeedback({
        tone: "destructive",
        title: "Physical receipt confirmation required",
        message: "Confirm that the physical asset has been presented.",
      });
      return;
    }
    if (!tagMatchesDatabase) {
      setFeedback({
        tone: "destructive",
        title: "Asset tag verification required",
        message: "Confirm that the physical asset tag matches the database record.",
      });
      return;
    }
    if (!actualPresenterName.trim()) {
      setFeedback({
        tone: "destructive",
        title: "Actual presenter required",
        message: "Record the name of the person presenting the asset.",
      });
      return;
    }
    if ((thirdPartyReturn || !serialModelVerified) && !discrepancyNotes.trim()) {
      setFeedback({
        tone: "destructive",
        title: "Discrepancy notes required",
        message:
          "Explain why the return is via a third party or why the serial/model does not match.",
      });
      return;
    }

    setBusy(true);
    setFeedback(null);
    try {
      const res = await assetCheckInServiceClient.saveReceipt({
        assetTag: tag,
        returnReasonCode,
        returnReason: returnReason.trim() || undefined,
        physicalReceiptConfirmed,
        tagMatchesDatabase,
        serialModelVerified,
        actualPresenterName: actualPresenterName.trim(),
        actualPresenterSubjectId: actualPresenterSubjectId.trim() || undefined,
        thirdPartyReturn,
        discrepancyNotes: discrepancyNotes.trim() || undefined,
      });
      setActiveRecord(res.data);
      if (res.data.accessories.length > 0) {
        setAccessories(
          res.data.accessories.map((a) => ({
            inventoryItemId: a.inventoryItemId,
            accessorySku: a.accessorySku,
            accessoryName: a.accessoryName,
            expectedQuantity: a.expectedQuantity,
            returnedQuantity: a.returnedQuantity,
            returnCondition: a.returnCondition,
            comments: a.comments ?? "",
          })),
        );
      }
      setStage(4);
      notify({
        tone: "success",
        title: "Physical receipt confirmed",
        description: `Draft ${res.data.returnReference} recorded. Complete physical & functional inspection.`,
      });
      await invalidateHistory();
    } catch (err) {
      setFeedback({
        tone: "destructive",
        title: "Unable to confirm physical receipt",
        message: resolveErrorMessage(err),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveInspection = async () => {
    const tag = verified?.assetTag ?? activeRecord?.assetTag;
    if (!tag) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await assetCheckInServiceClient.saveInspection({
        assetTag: tag,
        returnReasonCode,
        returnReason: returnReason.trim() || undefined,
        inspectionCondition,
        inspectionComments: inspectionComments.trim() || undefined,
        accessories: accessories.map((a) => ({
          ...a,
          returnedQuantity:
            a.returnCondition === "MISSING" ? 0 : a.returnedQuantity,
          comments: a.comments?.trim() || undefined,
        })),
        physicalChecklist: physicalChecklist.map((c) => ({
          ...c,
          notes: c.notes?.trim() || undefined,
        })),
        functionalChecks: functionalChecks.map((f) => ({
          ...f,
          notes: f.notes?.trim() || undefined,
        })),
      });
      setActiveRecord(res.data);
      notify({
        tone: "success",
        title: "Inspection saved",
        description: `Draft check-in ${res.data.returnReference} saved (${inspectionCondition}).`,
      });
      await invalidateHistory();
    } catch (err) {
      setFeedback({
        tone: "destructive",
        title: "Unable to save inspection",
        message: resolveErrorMessage(err),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleUploadPhoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeRecord) return;
    setBusy(true);
    setFeedback(null);
    try {
      await assetCheckInServiceClient.uploadAttachment(activeRecord.id, file);
      const refreshed = await assetCheckInServiceClient.getCheckIn(
        activeRecord.id,
      );
      setActiveRecord(refreshed.data);
      notify({
        tone: "success",
        title: "Evidence attached",
        description: `${file.name} added to ${activeRecord.returnReference}.`,
      });
    } catch (err) {
      setFeedback({
        tone: "destructive",
        title: "Photo upload failed",
        message: resolveErrorMessage(err),
      });
    } finally {
      e.target.value = "";
      setBusy(false);
    }
  };

  const handleSaveAcknowledgment = async () => {
    if (!activeRecord) return;
    if (ackStatus === "DISPUTED" && !ackComments.trim()) {
      setFeedback({
        tone: "destructive",
        title: "Disagreement comments required",
        message: "Explain why the employee disagrees with the inspection.",
      });
      return;
    }
    if (ackStatus === "UNAVAILABLE" && !unavailableReason.trim()) {
      setFeedback({
        tone: "destructive",
        title: "Reason required",
        message: "Enter why the employee is unavailable to acknowledge.",
      });
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const res = await assetCheckInServiceClient.saveAcknowledgment(
        activeRecord.id,
        {
          status: ackStatus,
          comments: ackComments.trim() || undefined,
          unavailableReason:
            ackStatus === "UNAVAILABLE" ? unavailableReason.trim() : undefined,
          witnessInformation:
            ackStatus === "UNAVAILABLE"
              ? witnessInfo.trim() || undefined
              : undefined,
        },
      );
      setActiveRecord(res.data);
      setStage(6);
      notify({
        tone: "success",
        title: "Acknowledgment recorded",
        description: `Status set to ${ackStatus}. Review all details before final confirmation.`,
      });
      await invalidateHistory();
    } catch (err) {
      setFeedback({
        tone: "destructive",
        title: "Failed to save acknowledgment",
        message: resolveErrorMessage(err),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmCheckIn = async () => {
    if (!activeRecord) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await assetCheckInServiceClient.confirmCheckIn(
        activeRecord.id,
        confirmationNotes.trim() || undefined,
      );
      setActiveRecord(res.data);
      setStage(7);
      const needsWorkshop = requiresWorkshop(
        res.data.inspectionCondition,
        res.data.functionalChecks ?? [],
      );
      if (needsWorkshop && res.data.maintenanceReferralStatus === "FAILED") {
        setFeedback({
          tone: "warning",
          title: "Return confirmed — maintenance referral pending",
          message:
            res.data.maintenanceReferralError ??
            "Workshop Management could not be reached. Retry referral below.",
        });
      } else {
        notify({
          tone: "success",
          title: `Check-in confirmed (${res.data.returnReference})`,
          description: needsWorkshop
            ? `Referred to maintenance ${res.data.maintenanceRequestReference ?? ""}`
            : "Asset status set to UNAVAILABLE pending readiness check.",
        });
      }
      await invalidateHistory();
    } catch (err) {
      setFeedback({
        tone: "destructive",
        title: "Check-in confirmation failed",
        message: resolveErrorMessage(err),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitReadiness = async () => {
    if (!activeRecord) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await assetCheckInServiceClient.submitReadiness(
        activeRecord.id,
        {
          physicalUsable,
          backupStatus,
          dataWipeStatus,
          licenseReleaseStatus,
          accessoriesReviewed,
          readinessComments: readinessComments.trim() || undefined,
        },
      );
      setActiveRecord(res.data);
      const passed = res.data.readinessAssessment?.readinessResult === "PASSED";
      notify({
        tone: passed ? "success" : "warning",
        title: passed ? "Asset is now AVAILABLE" : "Readiness incomplete",
        description: passed
          ? `${res.data.assetTag} passed all readiness checks.`
          : `${res.data.assetTag} remains UNAVAILABLE until remaining checks pass.`,
      });
      await invalidateHistory();
    } catch (err) {
      setFeedback({
        tone: "destructive",
        title: "Readiness submission failed",
        message: resolveErrorMessage(err),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleRetryReferral = async () => {
    if (!activeRecord) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await assetCheckInServiceClient.retryMaintenanceReferral(
        activeRecord.id,
      );
      setActiveRecord(res.data);
      notify({
        tone: "success",
        title: "Referred to Workshop Management",
        description: `Maintenance request ${res.data.maintenanceRequestReference} linked.`,
      });
      await invalidateHistory();
    } catch (err) {
      setFeedback({
        tone: "destructive",
        title: "Maintenance referral failed",
        message: resolveErrorMessage(err),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleRefreshLinkedStatus = async () => {
    if (!activeRecord) return;
    setBusy(true);
    setFeedback(null);
    try {
      const refreshed = await assetCheckInServiceClient.getCheckIn(
        activeRecord.id,
      );
      setActiveRecord(refreshed.data);
      if (linkedMaintenanceId !== null) {
        await linkedMaintenanceQuery.refetch();
      }
      await invalidateHistory();
    } catch (err) {
      setFeedback({
        tone: "destructive",
        title: "Status refresh failed",
        message: resolveErrorMessage(err),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmRepairedReceipt = async () => {
    if (!activeRecord || linkedMaintenanceId === null) return;
    setBusy(true);
    setFeedback(null);
    try {
      await maintenanceServiceClient.confirmReceipt(linkedMaintenanceId, {
        remarks: receiptRemarks.trim() || undefined,
      });
      await linkedMaintenanceQuery.refetch();
      const refreshed = await assetCheckInServiceClient.getCheckIn(
        activeRecord.id,
      );
      setActiveRecord(refreshed.data);
      setReceiptRemarks("");
      await invalidateHistory();
      notify({
        tone: "success",
        title: "Repaired asset receipt confirmed",
        description:
          refreshed.data.currentAssetStatus === "AVAILABLE"
            ? `${refreshed.data.assetTag} is now AVAILABLE.`
            : `${activeRecord.maintenanceRequestReference} closed. Asset status sync is in progress—click Refresh Status if still updating.`,
      });
    } catch (err) {
      setFeedback({
        tone: "destructive",
        title: "Receipt confirmation failed",
        message: resolveErrorMessage(err),
      });
    } finally {
      setBusy(false);
    }
  };

  const updateAccessory = (
    index: number,
    patch: Partial<AccessoryInspectionInput>,
  ) => {
    setAccessories((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item)),
    );
  };

  const updateChecklistItem = (
    index: number,
    patch: Partial<ChecklistItemRecord>,
  ) => {
    setPhysicalChecklist((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item)),
    );
  };

  const updateFunctionalCheck = (
    index: number,
    patch: Partial<FunctionalCheckRecord>,
  ) => {
    setFunctionalChecks((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item)),
    );
  };

  const historyColumns: readonly DataTableColumn<CheckInDetail>[] = [
    {
      key: "ref",
      header: "Return Ref",
      cell: (r) => (
        <div>
          <p className="font-mono text-xs font-semibold text-[#04264A]">
            {r.returnReference ?? `#${r.id}`}
          </p>
          <p className="text-[11px] text-muted-foreground">{r.assetTag}</p>
        </div>
      ),
    },
    {
      key: "employee",
      header: "Employee",
      cell: (r) => (
        <div className="text-xs">
          <p className="font-medium">{r.employeeName}</p>
          <p className="text-muted-foreground">
            {r.employeeCode ?? r.departmentCode ?? "—"}
          </p>
        </div>
      ),
    },
    {
      key: "cond",
      header: "Return Condition / Ack",
      cell: (r) => (
        <div className="space-y-1">
          <StatusBadge
            tone={
              requiresWorkshop(r.inspectionCondition, r.functionalChecks ?? [])
                ? "danger"
                : "success"
            }
            label={r.inspectionCondition ?? "—"}
          />
          <p className="text-[11px] text-muted-foreground">
            Ack: {r.acknowledgmentStatus}
          </p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status / Asset State",
      cell: (r) => (
        <div className="space-y-1">
          <StatusBadge
            tone={
              r.status === "CONFIRMED"
                ? "success"
                : r.status === "CANCELLED"
                  ? "danger"
                  : "warning"
            }
            label={r.status.replaceAll("_", " ")}
          />
          <p className="text-[11px] text-muted-foreground">
            Asset: {r.currentAssetStatus}
            {r.maintenanceRequestReference
              ? ` · ${r.maintenanceRequestReference}`
              : ""}
          </p>
          {r.currentAssetCondition ? (
            <p className="text-[11px] text-muted-foreground">
              Live Condition:{" "}
              <span className="font-medium text-foreground">
                {r.currentAssetCondition}
              </span>
            </p>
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
          variant="outline"
          onClick={() => {
            hydrateFromRecord(r);
            setActiveTab("wizard");
            setFeedback(null);
          }}
        >
          {r.status === "CONFIRMED" ? "Open Receipt / Status" : "Continue"}
        </Button>
      ),
    },
  ];

  const inspectionRequiresWorkshop = requiresWorkshop(
    inspectionCondition,
    functionalChecks,
  );
  const recordRequiresWorkshop = requiresWorkshop(
    activeRecord?.inspectionCondition,
    activeRecord?.functionalChecks ?? [],
  );

  const specSource = verified ?? activeRecord;

  return (
    <div className="space-y-6">
      {!canCheckIn ? (
        <FeedbackBanner
          tone="warning"
          title="Read-only view"
          description="Only authorized Asset Officers with ASSET_RETURN_CONFIRM can execute asset check-ins."
        />
      ) : null}

      {feedback ? (
        <FeedbackBanner
          tone={feedback.tone}
          title={feedback.title}
          description={feedback.message}
        />
      ) : null}

      <Tabs
        value={activeTab}
        onValueChange={(v) =>
          setActiveTab((v as "wizard" | "history") ?? "wizard")
        }
        className="space-y-4"
      >
        <TabsList>
          <TabsTrigger value="wizard">Asset Check-In Workflow</TabsTrigger>
          <TabsTrigger value="history">
            Check-In History ({historyQuery.data?.totalElements ?? 0})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="wizard" className="space-y-6">
          {/* 7-Stage Connected Progress Bar */}
          <div className="overflow-x-auto pb-1">
            <div className="flex min-w-[640px] items-start justify-between">
              {STAGE_LABELS.map((s, idx) => {
                const active = stage === s.num;
                const completed = stage > s.num;
                const isLast = idx === STAGE_LABELS.length - 1;
                return (
                  <div
                    key={s.num}
                    className="relative flex flex-1 flex-col items-center"
                  >
                    {!isLast ? (
                      <div
                        className={`absolute top-3.5 left-1/2 h-0.5 w-full ${
                          completed ? "bg-[#04264A]" : "bg-[#DCE2EA]"
                        }`}
                        aria-hidden="true"
                      />
                    ) : null}
                    <div
                      className={`relative z-10 flex size-7 items-center justify-center rounded-full text-xs font-semibold transition-colors ${
                        active || completed
                          ? "bg-[#04264A] text-white"
                          : "border border-[#CBD3DF] bg-white text-muted-foreground"
                      }`}
                    >
                      {completed ? (
                        <Check className="size-3.5" aria-hidden="true" />
                      ) : (
                        s.num
                      )}
                    </div>
                    <span
                      className={`mt-1.5 px-1 text-center text-[11px] leading-tight ${
                        active
                          ? "font-semibold text-[#04264A]"
                          : completed
                            ? "font-medium text-[#04264A]"
                            : "text-muted-foreground"
                      }`}
                    >
                      {s.title}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* STAGE 1: IDENTIFY ASSET (Manual Entry OR Camera Code 128 Scan) */}
          {stage === 1 ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Search className="size-4 text-[#04264A]" />
                  <span>Identify Asset</span>
                </CardTitle>
                <CardDescription>
                  Identify the returned asset by manual asset-tag entry or
                  camera-based Code 128 barcode scan. Both methods use the same
                  verified lookup.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="inline-flex rounded-lg border bg-muted/40 p-1">
                  <button
                    type="button"
                    onClick={() => setIdentifyMode("manual")}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                      identifyMode === "manual"
                        ? "bg-white text-[#04264A] shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <Keyboard className="size-3.5" />
                    Manual Entry
                  </button>
                  <button
                    type="button"
                    onClick={() => setIdentifyMode("camera")}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                      identifyMode === "camera"
                        ? "bg-white text-[#04264A] shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <Camera className="size-3.5" />
                    Camera Scan
                  </button>
                </div>

                {identifyMode === "manual" ? (
                  <form
                    onSubmit={handleManualVerify}
                    className="flex flex-col gap-3 sm:flex-row sm:items-end"
                  >
                    <div className="flex-1">
                      <FormField label="Asset Tag" required>
                        <Input
                          value={assetTagInput}
                          onChange={(e) => setAssetTagInput(e.target.value)}
                          placeholder="e.g. AST-0025"
                          disabled={!canCheckIn || busy}
                          autoComplete="off"
                        />
                      </FormField>
                    </div>
                    <Button type="submit" disabled={!canCheckIn || busy}>
                      {busy ? "Verifying..." : "Verify Asset"}
                    </Button>
                  </form>
                ) : (
                  <CameraBarcodeScanner
                    disabled={!canCheckIn || busy}
                    onDetected={(tag) => void runLookup(tag, "camera")}
                    onSwitchToManual={() => setIdentifyMode("manual")}
                  />
                )}
              </CardContent>
            </Card>
          ) : null}

          {/* STAGE 2: VERIFY ASSET (Image + 2x2 Specification Cards) */}
          {stage === 2 && specSource ? (
            <div className="space-y-4">
              {/* Success Banner */}
              <div className="flex items-center gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-50 px-4 py-3 text-emerald-900">
                <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
                  <Check className="size-4" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-semibold">
                    Asset Found Successfully!
                  </p>
                  <p className="text-xs text-emerald-800">
                    Please confirm the asset details and proceed with the
                    check-in process.
                  </p>
                </div>
              </div>

              <Card>
                <CardContent className="space-y-5 p-5">
                  <div className="grid gap-5 lg:grid-cols-[minmax(260px,340px)_1fr] lg:items-stretch">
                    {/* Left: Attached Asset Photo */}
                    <CheckInAssetImage
                      assetId={specSource.assetId}
                      assetTag={specSource.assetTag}
                      assetName={specSource.assetName}
                    />

                    {/* Right: Header + 2x2 Detail Cards */}
                    <div className="flex flex-col gap-4">
                      <div className="flex flex-wrap items-center gap-3">
                        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF5FC] text-[#04264A]">
                          <Laptop className="size-5" aria-hidden="true" />
                        </div>
                        <div className="space-y-1">
                          <h2 className="text-lg font-bold leading-tight text-[#04264A]">
                            {specSource.assetName}
                          </h2>
                          <span className="inline-block rounded-md bg-[#EEF5FC] px-2 py-0.5 font-mono text-xs font-semibold text-[#04264A]">
                            {specSource.assetTag}
                          </span>
                        </div>
                      </div>

                      <div className="grid gap-3 text-xs sm:grid-cols-2">
                        {/* Asset Identification */}
                        <div className="space-y-2 rounded-xl border border-[#DCE2EA] bg-slate-50/40 p-3.5">
                          <p className="flex items-center gap-1.5 text-xs font-semibold text-[#04264A]">
                            <Box className="size-3.5" aria-hidden="true" />
                            <span>Asset Identification</span>
                          </p>
                          <dl className="grid grid-cols-[110px_1fr] gap-x-2 gap-y-1.5">
                            <dt className="text-muted-foreground">Asset Tag:</dt>
                            <dd className="font-mono font-semibold text-[#04264A]">
                              {specSource.assetTag}
                            </dd>
                            <dt className="text-muted-foreground">Category:</dt>
                            <dd className="font-medium">
                              {specSource.categoryName ?? "—"}
                            </dd>
                            <dt className="text-muted-foreground">
                              Manufacturer:
                            </dt>
                            <dd className="font-medium">
                              {specSource.manufacturer ?? "—"}
                            </dd>
                            <dt className="text-muted-foreground">Model:</dt>
                            <dd className="font-medium">
                              {specSource.hardwareModel ?? "—"}
                            </dd>
                            <dt className="text-muted-foreground">
                              Serial Number:
                            </dt>
                            <dd className="font-mono font-medium">
                              {specSource.serialNumber ?? "—"}
                            </dd>
                          </dl>
                        </div>

                        {/* Assignment Information */}
                        <div className="space-y-2 rounded-xl border border-[#DCE2EA] bg-slate-50/40 p-3.5">
                          <p className="flex items-center gap-1.5 text-xs font-semibold text-[#04264A]">
                            <Users className="size-3.5" aria-hidden="true" />
                            <span>Assignment Information</span>
                          </p>
                          <dl className="grid grid-cols-[110px_1fr] gap-x-2 gap-y-1.5">
                            <dt className="text-muted-foreground">
                              Assigned To:
                            </dt>
                            <dd className="font-semibold">
                              {specSource.employeeName}
                            </dd>
                            <dt className="text-muted-foreground">
                              Employee ID:
                            </dt>
                            <dd className="font-mono font-medium">
                              {specSource.employeeCode ?? "—"}
                            </dd>
                            <dt className="text-muted-foreground">
                              Department:
                            </dt>
                            <dd className="font-medium">
                              {specSource.departmentName ??
                                specSource.departmentCode ??
                                "—"}
                            </dd>
                            <dt className="text-muted-foreground">Location:</dt>
                            <dd className="font-medium">
                              {specSource.location ?? "—"}
                            </dd>
                            <dt className="text-muted-foreground">
                              Assigned Date:
                            </dt>
                            <dd className="font-medium">
                              {formatTimestamp(specSource.assignedAt)}
                            </dd>
                            <dt className="text-muted-foreground">Status:</dt>
                            <dd>
                              <StatusBadge
                                tone="success"
                                label={specSource.currentAssetStatus}
                              />
                            </dd>
                          </dl>
                        </div>

                        {/* Hardware Specifications */}
                        <div className="space-y-2 rounded-xl border border-[#DCE2EA] bg-slate-50/40 p-3.5">
                          <p className="flex items-center gap-1.5 text-xs font-semibold text-[#04264A]">
                            <Cpu className="size-3.5" aria-hidden="true" />
                            <span>Hardware Specifications</span>
                          </p>
                          <dl className="grid grid-cols-[110px_1fr] gap-x-2 gap-y-1.5">
                            <dt className="text-muted-foreground">Processor:</dt>
                            <dd className="font-medium">
                              {specSource.processor ?? "—"}
                            </dd>
                            <dt className="text-muted-foreground">RAM:</dt>
                            <dd className="font-medium">
                              {specSource.ramSpec ?? "—"}
                            </dd>
                            <dt className="text-muted-foreground">Storage:</dt>
                            <dd className="font-medium">
                              {specSource.storageSpec ?? "—"}
                            </dd>
                            <dt className="text-muted-foreground">OS:</dt>
                            <dd className="font-medium">
                              {specSource.operatingSystem ?? "—"}
                            </dd>
                            {specSource.otherSpecs ? (
                              <>
                                <dt className="text-muted-foreground">
                                  Other Specs:
                                </dt>
                                <dd className="font-medium">
                                  {specSource.otherSpecs}
                                </dd>
                              </>
                            ) : null}
                            {specSource.description ? (
                              <>
                                <dt className="text-muted-foreground">
                                  Description:
                                </dt>
                                <dd className="font-medium">
                                  {specSource.description}
                                </dd>
                              </>
                            ) : null}
                          </dl>
                        </div>

                        {/* Asset Status */}
                        <div className="space-y-2 rounded-xl border border-[#DCE2EA] bg-slate-50/40 p-3.5">
                          <p className="flex items-center gap-1.5 text-xs font-semibold text-[#04264A]">
                            <Info className="size-3.5" aria-hidden="true" />
                            <span>Asset Status</span>
                          </p>
                          <dl className="grid grid-cols-[110px_1fr] gap-x-2 gap-y-1.5">
                            <dt className="text-muted-foreground">Condition:</dt>
                            <dd>
                              {specSource.currentAssetCondition ? (
                                <StatusBadge
                                  tone={
                                    specSource.currentAssetCondition ===
                                      "DAMAGED" ||
                                    specSource.currentAssetCondition === "POOR"
                                      ? "danger"
                                      : "success"
                                  }
                                  label={specSource.currentAssetCondition}
                                />
                              ) : (
                                "—"
                              )}
                            </dd>
                            <dt className="text-muted-foreground">
                              Current Status:
                            </dt>
                            <dd>
                              <StatusBadge
                                tone="info"
                                label={specSource.currentAssetStatus}
                              />
                            </dd>
                            <dt className="text-muted-foreground">
                              Acquisition:
                            </dt>
                            <dd className="font-medium">
                              {specSource.acquisitionType ?? "—"}
                              {specSource.acquisitionDate
                                ? ` · ${specSource.acquisitionDate}`
                                : ""}
                            </dd>
                            <dt className="text-muted-foreground">
                              Warranty Start:
                            </dt>
                            <dd className="font-medium">
                              {specSource.warrantyStartDate ?? "—"}
                            </dd>
                            <dt className="text-muted-foreground">
                              Warranty Expiry:
                            </dt>
                            <dd className="font-medium">
                              {specSource.warrantyExpiryDate ?? "—"}
                            </dd>
                            <dt className="text-muted-foreground">
                              Device Licenses:
                            </dt>
                            <dd className="font-medium">
                              {specSource.activeDeviceLicenseCount}
                            </dd>
                          </dl>
                        </div>
                      </div>
                    </div>
                  </div>

                  {verified && verified.issuedAccessories.length > 0 ? (
                    <div className="rounded-xl border border-[#DCE2EA] bg-muted/20 p-3 text-xs">
                      <p className="mb-1.5 font-semibold text-[#04264A]">
                        Issued Accessories ({verified.issuedAccessories.length})
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {verified.issuedAccessories.map((acc) => (
                          <span
                            key={acc.inventoryItemId}
                            className="rounded-md border bg-white px-2.5 py-1 font-medium text-[#252B35]"
                          >
                            {acc.name} ({acc.sku}) — {acc.netQuantity}{" "}
                            {acc.unitOfMeasure}
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          setIdentifyMode("camera");
                          setStage(1);
                        }}
                      >
                        <Camera className="mr-1.5 size-4" aria-hidden="true" />
                        Scan Again
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          setIdentifyMode("manual");
                          setStage(1);
                        }}
                      >
                        <Keyboard className="mr-1.5 size-4" aria-hidden="true" />
                        Enter Manually
                      </Button>
                    </div>
                    <Button
                      type="button"
                      disabled={!canCheckIn}
                      onClick={() => setStage(3)}
                    >
                      <span>Proceed to Physical Receipt</span>
                      <ArrowRight className="ml-1.5 size-4" aria-hidden="true" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          ) : null}

          {/* STAGE 3: PHYSICAL RECEIPT CONFIRMATION */}
          {stage === 3 && specSource ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <PackageCheck className="size-4 text-[#04264A]" />
                  <span>
                    Physical Receipt Confirmation — {specSource.assetTag}
                  </span>
                </CardTitle>
                <CardDescription>
                  Confirm physical handover, verify asset tag and serial/model,
                  and record who presented the equipment.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 text-xs">
                <div className="grid gap-3 sm:grid-cols-3">
                  <label className="flex items-start gap-2 rounded-lg border p-3">
                    <input
                      type="checkbox"
                      checked={physicalReceiptConfirmed}
                      onChange={(e) =>
                        setPhysicalReceiptConfirmed(e.target.checked)
                      }
                      className="mt-0.5"
                    />
                    <span>
                      <strong>Asset is physically present</strong>
                      <span className="block text-muted-foreground">
                        Device has been handed over to the Asset Officer.
                      </span>
                    </span>
                  </label>
                  <label className="flex items-start gap-2 rounded-lg border p-3">
                    <input
                      type="checkbox"
                      checked={tagMatchesDatabase}
                      onChange={(e) => setTagMatchesDatabase(e.target.checked)}
                      className="mt-0.5"
                    />
                    <span>
                      <strong>Physical asset tag matches database</strong>
                      <span className="block font-mono text-muted-foreground">
                        {specSource.assetTag}
                      </span>
                    </span>
                  </label>
                  <label className="flex items-start gap-2 rounded-lg border p-3">
                    <input
                      type="checkbox"
                      checked={serialModelVerified}
                      onChange={(e) => setSerialModelVerified(e.target.checked)}
                      className="mt-0.5"
                    />
                    <span>
                      <strong>Serial number & model verified</strong>
                      <span className="block text-muted-foreground">
                        {specSource.serialNumber ?? "No serial"} ·{" "}
                        {specSource.hardwareModel ?? "—"}
                      </span>
                    </span>
                  </label>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField label="Return Reason" required>
                    <Select
                      value={returnReasonCode}
                      onValueChange={(v) =>
                        setReturnReasonCode(
                          (v as CheckInReturnReason) ?? "REPLACEMENT",
                        )
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {RETURN_REASONS.map((r) => (
                          <SelectItem key={r.value} value={r.value}>
                            {r.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormField>
                  <FormField label="Return Reason Details">
                    <Input
                      value={returnReason}
                      onChange={(e) => setReturnReason(e.target.value)}
                      placeholder="Optional context (e.g. upgraded to newer model)"
                    />
                  </FormField>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField label="Actual Presenter Name" required>
                    <Input
                      value={actualPresenterName}
                      onChange={(e) => setActualPresenterName(e.target.value)}
                      placeholder="Person physically handing over the device"
                    />
                  </FormField>
                  <FormField label="Presenter ID / Subject (Optional)">
                    <Input
                      value={actualPresenterSubjectId}
                      onChange={(e) =>
                        setActualPresenterSubjectId(e.target.value)
                      }
                      placeholder="Employee code or user subject"
                    />
                  </FormField>
                </div>

                <label className="flex items-center gap-2 rounded-lg border p-3">
                  <input
                    type="checkbox"
                    checked={thirdPartyReturn}
                    onChange={(e) => setThirdPartyReturn(e.target.checked)}
                  />
                  <span>
                    Returned by a third party (someone other than assigned
                    employee {specSource.employeeName})
                  </span>
                </label>

                <FormField
                  label="Discrepancy Notes"
                  required={thirdPartyReturn || !serialModelVerified}
                >
                  <Textarea
                    value={discrepancyNotes}
                    onChange={(e) => setDiscrepancyNotes(e.target.value)}
                    rows={2}
                    placeholder={
                      thirdPartyReturn || !serialModelVerified
                        ? "Required: describe third-party drop-off or serial/model mismatch"
                        : "Optional notes regarding identification or handover discrepancies"
                    }
                  />
                </FormField>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setStage(2)}
                  >
                    Back to Verify
                  </Button>
                  <Button
                    type="button"
                    disabled={busy || !canCheckIn}
                    onClick={() => void handleSaveReceipt()}
                  >
                    {busy
                      ? "Saving Receipt..."
                      : "Confirm Physical Receipt & Continue"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : null}

          {/* STAGE 4: PHYSICAL INSPECTION + FUNCTIONAL CHECKS + ACCESSORIES */}
          {stage === 4 && specSource ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <ClipboardCheck className="size-4 text-[#04264A]" />
                  <span>
                    Physical & Functional Inspection — {specSource.assetTag}
                  </span>
                </CardTitle>
                <CardDescription>
                  Complete the category-appropriate physical checklist,
                  functional checks, overall condition, accessories, and
                  optional photo evidence.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5 text-xs">
                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField label="Overall Physical Condition" required>
                    <Select
                      value={inspectionCondition}
                      onValueChange={(v) =>
                        setInspectionCondition(
                          (v as CheckInCondition) ?? "GOOD",
                        )
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="GOOD">GOOD</SelectItem>
                        <SelectItem value="FAIR">FAIR</SelectItem>
                        <SelectItem value="DAMAGED">
                          DAMAGED (Refer to Workshop)
                        </SelectItem>
                        <SelectItem value="FAULTY">
                          FAULTY (Refer to Workshop)
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </FormField>
                  <FormField label="Inspection Comments">
                    <Input
                      value={inspectionComments}
                      onChange={(e) => setInspectionComments(e.target.value)}
                      placeholder="Describe physical condition, scratches, or faults"
                    />
                  </FormField>
                </div>

                {inspectionRequiresWorkshop ? (
                  <FeedbackBanner
                    tone="warning"
                    title="Workshop referral will be triggered"
                    description="Because condition is DAMAGED/FAULTY or at least one functional check failed, this asset will be routed to Workshop Management on confirmation and blocked from readiness reuse."
                  />
                ) : null}

                {/* Physical Checklist */}
                <div className="space-y-2">
                  <p className="font-semibold text-[#252B35]">
                    Physical Inspection Checklist (
                    {specSource.categoryName ?? "General"})
                  </p>
                  <div className="space-y-2">
                    {physicalChecklist.map((item, idx) => (
                      <div
                        key={item.itemKey}
                        className="grid gap-2 rounded-lg border p-2.5 sm:grid-cols-12 sm:items-center"
                      >
                        <div className="font-medium sm:col-span-4">
                          {item.label}
                        </div>
                        <div className="sm:col-span-3">
                          <Select
                            value={item.status}
                            onValueChange={(v) =>
                              updateChecklistItem(idx, { status: v ?? "OK" })
                            }
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {CHECKLIST_STATUS_OPTIONS.map((opt) => (
                                <SelectItem key={opt} value={opt}>
                                  {opt}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="sm:col-span-5">
                          <Input
                            value={item.notes ?? ""}
                            onChange={(e) =>
                              updateChecklistItem(idx, {
                                notes: e.target.value,
                              })
                            }
                            placeholder="Optional finding note"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Functional Checks */}
                <div className="space-y-2">
                  <p className="font-semibold text-[#252B35]">
                    Functional Verification Checks
                  </p>
                  <div className="space-y-2">
                    {functionalChecks.map((check, idx) => (
                      <div
                        key={check.checkKey}
                        className="grid gap-2 rounded-lg border p-2.5 sm:grid-cols-12 sm:items-center"
                      >
                        <div className="font-medium sm:col-span-4">
                          {check.label}
                        </div>
                        <div className="sm:col-span-3">
                          <Select
                            value={check.result}
                            onValueChange={(v) =>
                              updateFunctionalCheck(idx, {
                                result:
                                  (v as FunctionalCheckStatus) ?? "NOT_TESTED",
                              })
                            }
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="PASS">PASS</SelectItem>
                              <SelectItem value="FAIL">
                                FAIL (Workshop Required)
                              </SelectItem>
                              <SelectItem value="NOT_TESTED">
                                NOT TESTED
                              </SelectItem>
                              <SelectItem value="NOT_APPLICABLE">
                                NOT APPLICABLE
                              </SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="sm:col-span-5">
                          <Input
                            value={check.notes ?? ""}
                            onChange={(e) =>
                              updateFunctionalCheck(idx, {
                                notes: e.target.value,
                              })
                            }
                            placeholder="Optional test note"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Accessories */}
                <div className="space-y-2">
                  <p className="font-semibold text-[#252B35]">
                    Accessory Reconciliation ({accessories.length})
                  </p>
                  {accessories.length === 0 ? (
                    <p className="text-muted-foreground">
                      No accessories associated with this return.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {accessories.map((acc, idx) => (
                        <div
                          key={`${acc.inventoryItemId ?? acc.accessoryName}-${idx}`}
                          className="grid gap-2 rounded-lg border p-3 sm:grid-cols-12 sm:items-end"
                        >
                          <div className="sm:col-span-4">
                            <p className="font-medium">{acc.accessoryName}</p>
                            <p className="font-mono text-[11px] text-muted-foreground">
                              {acc.accessorySku ?? "—"} · Expected:{" "}
                              {acc.expectedQuantity}
                            </p>
                          </div>
                          <div className="sm:col-span-3">
                            <Select
                              value={acc.returnCondition}
                              onValueChange={(v) => {
                                const next =
                                  (v as AccessoryReturnCondition) ?? "RETURNED";
                                updateAccessory(idx, {
                                  returnCondition: next,
                                  returnedQuantity:
                                    next === "MISSING"
                                      ? 0
                                      : acc.expectedQuantity,
                                });
                              }}
                            >
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="RETURNED">
                                  RETURNED
                                </SelectItem>
                                <SelectItem value="MISSING">MISSING</SelectItem>
                                <SelectItem value="DAMAGED">DAMAGED</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="sm:col-span-2">
                            <Input
                              type="number"
                              min={0}
                              max={acc.expectedQuantity}
                              value={
                                acc.returnCondition === "MISSING"
                                  ? 0
                                  : acc.returnedQuantity
                              }
                              disabled={acc.returnCondition === "MISSING"}
                              onChange={(e) =>
                                updateAccessory(idx, {
                                  returnedQuantity: Number(e.target.value),
                                })
                              }
                            />
                          </div>
                          <div className="sm:col-span-3">
                            <Input
                              value={acc.comments ?? ""}
                              onChange={(e) =>
                                updateAccessory(idx, {
                                  comments: e.target.value,
                                })
                              }
                              placeholder="Note"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Evidence Upload */}
                {activeRecord ? (
                  <div className="space-y-2 border-t pt-4">
                    <p className="font-semibold text-[#252B35]">
                      Optional Inspection Evidence Photos (PNG, JPEG, PDF)
                    </p>
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 font-medium hover:bg-muted">
                        <Upload className="size-3.5" />
                        <span>Upload Photo</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,application/pdf"
                          className="sr-only"
                          onChange={(e) => void handleUploadPhoto(e)}
                        />
                      </label>
                      {activeRecord.attachments.map((att) => (
                        <span
                          key={att.id}
                          className="rounded-md bg-muted px-2 py-1"
                        >
                          {att.fileName}
                        </span>
                      ))}
                    </div>
                  </div>
                ) : null}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setStage(3)}
                  >
                    Back to Physical Receipt
                  </Button>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      disabled={busy || !canCheckIn}
                      onClick={() => void handleSaveInspection()}
                    >
                      {busy ? "Saving..." : "Save Inspection"}
                    </Button>
                    <Button
                      type="button"
                      disabled={
                        busy || !activeRecord?.inspectionCondition
                      }
                      onClick={() => setStage(5)}
                    >
                      Proceed to Acknowledgment
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ) : null}

          {/* STAGE 5: RETURN ACKNOWLEDGMENT */}
          {stage === 5 && activeRecord ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Return Acknowledgment — {activeRecord.returnReference}
                </CardTitle>
                <CardDescription>
                  Record whether the assigned employee agrees, disputes the
                  inspection findings, or is unavailable during handover.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 text-xs">
                <FormField label="Acknowledgment Outcome" required>
                  <Select
                    value={ackStatus}
                    onValueChange={(v) =>
                      setAckStatus(
                        (v as Exclude<AcknowledgmentStatus, "PENDING">) ??
                          "AGREED",
                      )
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="AGREED">
                        AGREED — Employee agrees with inspection
                      </SelectItem>
                      <SelectItem value="DISPUTED">
                        DISPUTED — Employee disagrees (comments required)
                      </SelectItem>
                      <SelectItem value="UNAVAILABLE">
                        UNAVAILABLE — Employee unavailable (reason & witness)
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </FormField>

                {ackStatus === "DISPUTED" ? (
                  <FormField label="Disagreement Comments" required>
                    <Textarea
                      value={ackComments}
                      onChange={(e) => setAckComments(e.target.value)}
                      rows={3}
                      placeholder="Record employee objection verbatim"
                    />
                  </FormField>
                ) : null}

                {ackStatus === "AGREED" ? (
                  <FormField label="Acknowledgment Comments (Optional)">
                    <Input
                      value={ackComments}
                      onChange={(e) => setAckComments(e.target.value)}
                      placeholder="Optional handover note"
                    />
                  </FormField>
                ) : null}

                {ackStatus === "UNAVAILABLE" ? (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <FormField label="Reason Employee Unavailable" required>
                      <Input
                        value={unavailableReason}
                        onChange={(e) => setUnavailableReason(e.target.value)}
                        placeholder="e.g. On leave / remote courier drop-off"
                      />
                    </FormField>
                    <FormField label="Witness Name / ID">
                      <Input
                        value={witnessInfo}
                        onChange={(e) => setWitnessInfo(e.target.value)}
                        placeholder="e.g. Dept supervisor or courier receipt"
                      />
                    </FormField>
                  </div>
                ) : null}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setStage(4)}
                  >
                    Back to Inspection
                  </Button>
                  <Button
                    type="button"
                    disabled={busy || !canCheckIn}
                    onClick={() => void handleSaveAcknowledgment()}
                  >
                    {busy ? "Saving..." : "Save Acknowledgment & Review"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : null}

          {/* STAGE 6: FINAL REVIEW & CONFIRM CHECK-IN */}
          {stage === 6 && activeRecord ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Final Review & Confirm Check-In —{" "}
                  {activeRecord.returnReference}
                </CardTitle>
                <CardDescription>
                  Confirming atomically closes the active assignment (history
                  preserved) and transitions the asset to UNAVAILABLE pending
                  readiness or workshop maintenance.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 text-xs">
                <div className="grid gap-3 rounded-xl border p-4 sm:grid-cols-2">
                  <div>
                    <p className="text-muted-foreground">Asset</p>
                    <p className="font-semibold">
                      {activeRecord.assetTag} — {activeRecord.assetName}
                    </p>
                    <p className="text-muted-foreground">
                      {activeRecord.hardwareModel ?? "—"} · SN:{" "}
                      {activeRecord.serialNumber ?? "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Employee</p>
                    <p className="font-semibold">{activeRecord.employeeName}</p>
                    <p className="text-muted-foreground">
                      {activeRecord.employeeCode ?? "—"} ·{" "}
                      {activeRecord.departmentName ?? "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">
                      Physical Receipt & Presenter
                    </p>
                    <p className="font-medium">
                      Presenter: {activeRecord.actualPresenterName ?? "—"}
                      {activeRecord.thirdPartyReturn ? " (Third Party)" : ""}
                    </p>
                    <p className="text-muted-foreground">
                      Reason:{" "}
                      {activeRecord.returnReasonCode ??
                        activeRecord.returnReason}
                      {" · "}Tag Match:{" "}
                      {activeRecord.tagMatchesDatabase ? "Yes" : "No"}
                      {" · "}Serial/Model:{" "}
                      {activeRecord.serialModelVerified ? "Yes" : "No"}
                    </p>
                    {activeRecord.discrepancyNotes ? (
                      <p className="mt-1 text-amber-700">
                        Discrepancies: {activeRecord.discrepancyNotes}
                      </p>
                    ) : null}
                  </div>
                  <div>
                    <p className="text-muted-foreground">
                      Inspected Condition & Routing
                    </p>
                    <div className="mt-0.5 flex flex-wrap gap-1.5">
                      <StatusBadge
                        tone={recordRequiresWorkshop ? "danger" : "success"}
                        label={activeRecord.inspectionCondition ?? "—"}
                      />
                      <StatusBadge
                        tone={recordRequiresWorkshop ? "warning" : "neutral"}
                        label={
                          recordRequiresWorkshop
                            ? "Workshop Referral"
                            : "Readiness Check"
                        }
                      />
                    </div>
                    {activeRecord.inspectionComments ? (
                      <p className="mt-1 text-muted-foreground">
                        {activeRecord.inspectionComments}
                      </p>
                    ) : null}
                  </div>
                  <div>
                    <p className="text-muted-foreground">
                      Checklist & Functional Findings
                    </p>
                    <p className="font-medium">
                      Checklist items:{" "}
                      {activeRecord.physicalChecklist?.length ?? 0} · Failed
                      functional checks:{" "}
                      {
                        (activeRecord.functionalChecks ?? []).filter(
                          (f) => f.result === "FAIL",
                        ).length
                      }
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">
                      Return Acknowledgment
                    </p>
                    <StatusBadge
                      tone={
                        activeRecord.acknowledgmentStatus === "AGREED"
                          ? "success"
                          : "warning"
                      }
                      label={activeRecord.acknowledgmentStatus}
                    />
                    {activeRecord.acknowledgmentComments ? (
                      <p className="mt-1 text-muted-foreground">
                        {activeRecord.acknowledgmentComments}
                      </p>
                    ) : null}
                    {activeRecord.unavailableReason ? (
                      <p className="mt-1 text-muted-foreground">
                        Reason: {activeRecord.unavailableReason}
                        {activeRecord.witnessInformation
                          ? ` · Witness: ${activeRecord.witnessInformation}`
                          : ""}
                      </p>
                    ) : null}
                  </div>
                </div>

                {activeRecord.attachments.length > 0 ? (
                  <div>
                    <p className="mb-1 font-medium text-[#252B35]">
                      Attached Evidence ({activeRecord.attachments.length})
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {activeRecord.attachments.map((att) => (
                        <span
                          key={att.id}
                          className="rounded-md bg-muted px-2 py-0.5"
                        >
                          {att.fileName}
                        </span>
                      ))}
                    </div>
                  </div>
                ) : null}

                <FormField label="Confirmation Notes (Optional)">
                  <Input
                    value={confirmationNotes}
                    onChange={(e) => setConfirmationNotes(e.target.value)}
                    placeholder="Optional final receipt notes"
                  />
                </FormField>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setStage(5)}
                  >
                    Back to Acknowledgment
                  </Button>
                  <Button
                    type="button"
                    disabled={busy || !canCheckIn}
                    onClick={() => void handleConfirmCheckIn()}
                  >
                    <CheckCircle2 className="mr-1.5 size-4" />
                    {busy ? "Confirming..." : "Confirm Check-In"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : null}

          {/* STAGE 7: RECEIPT, BARCODE LABEL & ASSET STATUS */}
          {stage === 7 && activeRecord ? (
            <div className="space-y-6">
              <Card>
                <CardHeader className="gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2 text-base">
                      <span>
                        Return Receipt — {activeRecord.returnReference}
                      </span>
                      <StatusBadge
                        tone={
                          activeRecord.currentAssetStatus === "AVAILABLE"
                            ? "success"
                            : activeRecord.currentAssetStatus ===
                                "UNDER_MAINTENANCE"
                              ? "danger"
                              : "warning"
                        }
                        label={activeRecord.currentAssetStatus}
                      />
                    </CardTitle>
                    <CardDescription>
                      Confirmed {formatTimestamp(activeRecord.confirmedAt)} by{" "}
                      {activeRecord.confirmedBySubjectId}
                    </CardDescription>
                  </div>
                  <div className="flex gap-2 print:hidden">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => window.print()}
                    >
                      <Printer className="mr-1.5 size-4" />
                      Print Receipt
                    </Button>
                    <Button type="button" size="sm" onClick={resetWizard}>
                      New Check-In
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid gap-3 text-xs sm:grid-cols-5">
                    <div>
                      <p className="text-muted-foreground">Asset Tag</p>
                      <p className="font-mono font-semibold">
                        {activeRecord.assetTag}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Employee</p>
                      <p className="font-medium">{activeRecord.employeeName}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Return Condition</p>
                      <p className="font-medium">
                        {activeRecord.inspectionCondition ?? "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Live Condition</p>
                      <p className="font-medium">
                        {activeRecord.currentAssetCondition ?? "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Acknowledgment</p>
                      <p className="font-medium">
                        {activeRecord.acknowledgmentStatus}
                      </p>
                    </div>
                  </div>
                  <div className="border-t pt-3">
                    <AssetBarcodeLabel
                      assetTag={activeRecord.assetTag}
                      assetName={activeRecord.assetName}
                      serialNumber={activeRecord.serialNumber}
                      compact
                    />
                  </div>
                </CardContent>
              </Card>

              {/* Branch B: Damaged / Faulty / Failed Functional Check -> Workshop Referral */}
              {recordRequiresWorkshop ? (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-base">
                      <Wrench className="size-4 text-[#04264A]" />
                      <span>Workshop Management Referral</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {activeRecord.maintenanceReferralStatus === "REFERRED" ? (
                      <div className="space-y-4">
                        {activeRecord.currentAssetStatus === "AVAILABLE" ? (
                          <FeedbackBanner
                            tone="success"
                            title={`Repair verified — ${activeRecord.assetTag} is AVAILABLE`}
                            description={`Workshop request ${activeRecord.maintenanceRequestReference} is closed and ${activeRecord.assetTag} is ready for reassignment. (The receipt above retains the original return inspection condition.)`}
                          />
                        ) : linkedMaintenanceQuery.data?.status ===
                          "READY_FOR_COLLECTION" ? (
                          <div className="space-y-4">
                            <FeedbackBanner
                              tone="warning"
                              title={`Repair complete — ready for verification (${activeRecord.maintenanceRequestReference})`}
                              description={`Verify the repaired hardware before returning ${activeRecord.assetTag} to AVAILABLE stock.`}
                            />
                            <div className="grid gap-3 rounded-xl border p-4 text-xs sm:grid-cols-3">
                              <div>
                                <p className="text-muted-foreground">
                                  Resulting Condition
                                </p>
                                <p className="font-semibold">
                                  {linkedMaintenanceQuery.data
                                    .resultingAssetCondition ?? "—"}
                                </p>
                              </div>
                              <div>
                                <p className="text-muted-foreground">
                                  Collection Location
                                </p>
                                <p className="font-semibold">
                                  {linkedMaintenanceQuery.data
                                    .collectionLocationName ?? "—"}
                                </p>
                              </div>
                              <div>
                                <p className="text-muted-foreground">
                                  Repair Summary
                                </p>
                                <p className="font-medium">
                                  {linkedMaintenanceQuery.data.repairSummary ??
                                    "—"}
                                </p>
                              </div>
                            </div>
                            <FormField label="Verification Remarks (Optional)">
                              <Input
                                value={receiptRemarks}
                                onChange={(e) =>
                                  setReceiptRemarks(e.target.value)
                                }
                                placeholder="e.g. Tested power, display, and keyboard — working properly"
                              />
                            </FormField>
                            <div className="flex flex-wrap gap-2">
                              {canCheckIn ? (
                                <Button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    void handleConfirmRepairedReceipt()
                                  }
                                >
                                  <CheckCircle2 className="mr-1.5 size-4" />
                                  {busy
                                    ? "Confirming..."
                                    : "Confirm Repaired Asset Receipt"}
                                </Button>
                              ) : null}
                              <Button
                                type="button"
                                variant="outline"
                                disabled={busy}
                                onClick={() => void handleRefreshLinkedStatus()}
                              >
                                <RefreshCw className="mr-1.5 size-4" />
                                Refresh Status
                              </Button>
                            </div>
                          </div>
                        ) : linkedMaintenanceQuery.data?.status === "CLOSED" ? (
                          <div className="space-y-3">
                            <FeedbackBanner
                              tone="warning"
                              title={`Receipt confirmed for ${activeRecord.maintenanceRequestReference}`}
                              description={`Asset status sync for ${activeRecord.assetTag} is in progress. Click Refresh Status to view the updated AVAILABLE status.`}
                            />
                            <Button
                              type="button"
                              variant="outline"
                              disabled={busy}
                              onClick={() => void handleRefreshLinkedStatus()}
                            >
                              <RefreshCw className="mr-1.5 size-4" />
                              Refresh Status
                            </Button>
                          </div>
                        ) : (
                          <div className="space-y-3">
                            <FeedbackBanner
                              tone="success"
                              title={`Referred to Workshop: ${activeRecord.maintenanceRequestReference}`}
                              description={`Asset ${activeRecord.assetTag} is currently ${activeRecord.currentAssetStatus}${
                                linkedMaintenanceQuery.data?.status
                                  ? ` (Workshop status: ${linkedMaintenanceQuery.data.status})`
                                  : ""
                              }. Track technician assignment and repair in Workshop Management.`}
                            />
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={busy}
                              onClick={() => void handleRefreshLinkedStatus()}
                            >
                              <RefreshCw className="mr-1.5 size-4" />
                              Refresh Status
                            </Button>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <FeedbackBanner
                          tone="warning"
                          title="Maintenance referral incomplete"
                          description={
                            activeRecord.maintenanceReferralError ??
                            "Asset remains UNAVAILABLE until Workshop Management accepts the maintenance request."
                          }
                        />
                        {canCheckIn ? (
                          <Button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleRetryReferral()}
                          >
                            <RefreshCw className="mr-1.5 size-4" />
                            {busy
                              ? "Retrying..."
                              : "Retry Maintenance Referral"}
                          </Button>
                        ) : null}
                      </div>
                    )}
                  </CardContent>
                </Card>
              ) : (
                /* Branch A: Healthy -> Post-Return Readiness Check */
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">
                      Post-Return Readiness Assessment
                    </CardTitle>
                    <CardDescription>
                      Asset remains UNAVAILABLE until all applicable readiness
                      checks pass.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {activeRecord.readinessAssessment?.readinessResult ===
                    "INCOMPLETE" ? (
                      <FeedbackBanner
                        tone="warning"
                        title="Outstanding readiness checks"
                        description={activeRecord.readinessAssessment.outstandingChecks.join(
                          " · ",
                        )}
                      />
                    ) : null}

                    {activeRecord.readinessAssessment?.readinessResult ===
                    "PASSED" ? (
                      <FeedbackBanner
                        tone="success"
                        title="Asset ready for reassignment"
                        description={`${activeRecord.assetTag} passed readiness checks and is now AVAILABLE.`}
                      />
                    ) : (
                      <div className="space-y-4">
                        <div className="grid gap-3 text-xs sm:grid-cols-2">
                          <label className="flex items-center gap-2 rounded-lg border p-3">
                            <input
                              type="checkbox"
                              checked={physicalUsable}
                              onChange={(e) =>
                                setPhysicalUsable(e.target.checked)
                              }
                            />
                            <span>Asset is physically usable</span>
                          </label>
                          <label className="flex items-center gap-2 rounded-lg border p-3">
                            <input
                              type="checkbox"
                              checked={accessoriesReviewed}
                              onChange={(e) =>
                                setAccessoriesReviewed(e.target.checked)
                              }
                            />
                            <span>Accessories & asset records reviewed</span>
                          </label>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-3">
                          <FormField label="Data Backup">
                            <Select
                              value={backupStatus}
                              onValueChange={(v) =>
                                setBackupStatus(
                                  (v as ReadinessCheckStatus) ?? "COMPLETED",
                                )
                              }
                            >
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="COMPLETED">
                                  COMPLETED
                                </SelectItem>
                                <SelectItem value="PENDING">PENDING</SelectItem>
                                <SelectItem value="NOT_APPLICABLE">
                                  NOT APPLICABLE
                                </SelectItem>
                              </SelectContent>
                            </Select>
                          </FormField>
                          <FormField label="Data Wiping">
                            <Select
                              value={dataWipeStatus}
                              onValueChange={(v) =>
                                setDataWipeStatus(
                                  (v as ReadinessCheckStatus) ?? "COMPLETED",
                                )
                              }
                            >
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="COMPLETED">
                                  COMPLETED
                                </SelectItem>
                                <SelectItem value="PENDING">PENDING</SelectItem>
                                <SelectItem value="NOT_APPLICABLE">
                                  NOT APPLICABLE
                                </SelectItem>
                              </SelectContent>
                            </Select>
                          </FormField>
                          <FormField label="License Release">
                            <Select
                              value={licenseReleaseStatus}
                              onValueChange={(v) =>
                                setLicenseReleaseStatus(
                                  (v as ReadinessCheckStatus) ??
                                    "NOT_APPLICABLE",
                                )
                              }
                            >
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="COMPLETED">
                                  COMPLETED
                                </SelectItem>
                                <SelectItem value="PENDING">PENDING</SelectItem>
                                <SelectItem value="NOT_APPLICABLE">
                                  NOT APPLICABLE
                                </SelectItem>
                              </SelectContent>
                            </Select>
                          </FormField>
                        </div>

                        <FormField label="Readiness Comments">
                          <Input
                            value={readinessComments}
                            onChange={(e) =>
                              setReadinessComments(e.target.value)
                            }
                            placeholder="Optional notes on wipe, backup, or cleaning"
                          />
                        </FormField>

                        <div className="flex justify-end">
                          <Button
                            type="button"
                            disabled={busy || !canCheckIn}
                            onClick={() => void handleSubmitReadiness()}
                          >
                            {busy
                              ? "Saving..."
                              : "Submit Readiness Assessment"}
                          </Button>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}
            </div>
          ) : null}
        </TabsContent>

        <TabsContent value="history" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Asset Check-In History
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <DataTable
                columns={historyColumns}
                data={historyQuery.data?.content ?? []}
                rowKey={(r) => String(r.id)}
                isLoading={historyQuery.isLoading}
                emptyTitle="No check-in records yet"
                emptyDescription="Verified and confirmed asset returns will appear here."
              />
              <Pagination
                page={historyPag.page}
                pageSize={historyPag.size}
                totalPages={historyQuery.data?.totalPages ?? 0}
                totalElements={historyQuery.data?.totalElements ?? 0}
                onPageChange={historyPag.setPage}
                onPageSizeChange={historyPag.setSize}
                itemLabel="returns"
                isLoading={historyQuery.isFetching}
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
