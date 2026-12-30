"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  Cog,
  MapPin,
  Play,
  Send,
  Stethoscope,
  UserCheck,
  Wrench,
  XCircle,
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
import type { AssetCondition } from "@/entities/asset/model/asset.types";
import type { RepairClassification } from "@/entities/maintenance/model/maintenance.types";
import { useAuth } from "@/features/authentication/hooks/use-auth";
import { hasUserPermission } from "@/features/authentication/utils/roles";
import { resolveErrorMessage } from "@/features/dashboards/shared/format-error";
import { itamOpsServiceClient } from "@/services/itam-ops-service";
import { maintenanceServiceClient } from "@/services/maintenance-service";
import { ErrorState } from "@/shared/components/feedback/error-state";
import { FeedbackBanner } from "@/shared/components/feedback/feedback-banner";
import { LoadingState } from "@/shared/components/feedback/loading-state";
import { FormField } from "@/shared/components/forms/form-field";
import { SubjectIdInput } from "@/shared/components/forms/subject-id-input";
import { ConfirmationDialog } from "@/shared/components/overlays/confirmation-dialog";
import { WorkflowStatusBadge } from "@/shared/components/workflow/status-helpers";
import { WorkflowStepper } from "@/shared/components/workflow/workflow-stepper";
import {
  dashboardQueryKeys,
  useMaintenanceRequestQuery,
  useSparePartsQuery,
} from "@/shared/hooks/use-dashboard-queries";
import { useToast } from "@/shared/providers/ToastProvider";

const CONDITIONS: readonly AssetCondition[] = [
  "NEW",
  "GOOD",
  "FAIR",
  "POOR",
  "DAMAGED",
];

export function MaintenanceRequestDetail({ requestId }: { requestId: number }) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { notify } = useToast();
  const canAssign = hasUserPermission(user, "MAINTENANCE_ASSIGN");
  const canWork = hasUserPermission(user, "MAINTENANCE_WORK");
  const canSubmitApproval = hasUserPermission(user, "MAINTENANCE_SUBMIT_APPROVAL");
  const canCancel = canAssign || canWork;

  const requestQuery = useMaintenanceRequestQuery(requestId);
  const inspectionsQuery = useQuery({
    queryKey: dashboardQueryKeys.maintenanceInspections(requestId),
    queryFn: async () =>
      (await maintenanceServiceClient.listInspections(requestId)).data,
  });
  const diagnosesQuery = useQuery({
    queryKey: dashboardQueryKeys.maintenanceDiagnoses(requestId),
    queryFn: async () =>
      (await maintenanceServiceClient.listDiagnoses(requestId)).data,
  });
  const workRecordsQuery = useQuery({
    queryKey: dashboardQueryKeys.maintenanceWorkRecords(requestId),
    queryFn: async () =>
      (await maintenanceServiceClient.listWorkRecords(requestId)).data,
  });
  const materialsQuery = useQuery({
    queryKey: dashboardQueryKeys.maintenanceMaterials(requestId),
    queryFn: async () =>
      (await maintenanceServiceClient.listMaterials(requestId)).data,
  });
  const approvalsQuery = useQuery({
    queryKey: dashboardQueryKeys.maintenanceApprovalsForRequest(requestId),
    queryFn: async () =>
      (await maintenanceServiceClient.listApprovalsForRequest(requestId)).data,
  });
  const assignmentHistoryQuery = useQuery({
    queryKey: ["dashboard", "maintenance", "assignment-history", requestId],
    queryFn: async () =>
      (await maintenanceServiceClient.listAssignmentHistory(requestId)).data,
  });
  const sparePartsQuery = useSparePartsQuery({ status: "ACTIVE", page: 0, size: 100 });
  const locationsQuery = useQuery({
    queryKey: ["itam-ops", "locations", "maintenance-collection"],
    enabled: canWork,
    queryFn: async () =>
      (await itamOpsServiceClient.listLocations({ active: true, page: 0, size: 100 })).data,
  });
  const activeLocations = (locationsQuery.data?.content ?? []).filter((l) => l.active);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [techSubjectId, setTechSubjectId] = useState("");
  const [assigning, setAssigning] = useState(false);

  // Inspection
  const [findings, setFindings] = useState("");
  const [condAssess, setCondAssess] = useState("");
  const [recommendation, setRecommendation] = useState("");
  const [savingInspection, setSavingInspection] = useState(false);

  // Diagnosis
  const [faultDesc, setFaultDesc] = useState("");
  const [rootCause, setRootCause] = useState("");
  const [diagAction, setDiagAction] = useState("");
  const [repairClassification, setRepairClassification] =
    useState<RepairClassification>("ROUTINE_REPAIR");
  const [replacementDetails, setReplacementDetails] = useState("");
  const [requiredParts, setRequiredParts] = useState("");
  const [estimatedCost, setEstimatedCost] = useState("");
  const [savingDiagnosis, setSavingDiagnosis] = useState(false);

  // Approval submission
  const [approvalRemarks, setApprovalRemarks] = useState("");
  const [submittingApproval, setSubmittingApproval] = useState(false);

  // Work record
  const [workDesc, setWorkDesc] = useState("");
  const [workResult, setWorkResult] = useState("");
  const [laborCost, setLaborCost] = useState("");
  const [savingWork, setSavingWork] = useState(false);

  // Material consumption
  const [sparePartId, setSparePartId] = useState("");
  const [qtyUsed, setQtyUsed] = useState("1");
  const [savingMaterial, setSavingMaterial] = useState(false);

  // Complete & Cancel
  const [repairSummary, setRepairSummary] = useState("");
  const [completionNotes, setCompletionNotes] = useState("");
  const [resultingCondition, setResultingCondition] =
    useState<AssetCondition>("GOOD");
  const [collectionLocationId, setCollectionLocationId] = useState("");
  const [completing, setCompleting] = useState(false);
  const [cancelNotes, setCancelNotes] = useState("");
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const invalidateAll = async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ["dashboard", "maintenance"],
      }),
      queryClient.invalidateQueries({ queryKey: ["dashboard", "assets"] }),
      queryClient.invalidateQueries({ queryKey: ["dashboard", "asset"] }),
    ]);
  };

  if (requestQuery.isLoading) {
    return <LoadingState label="Loading internal workshop work order..." />;
  }

  if (requestQuery.isError || !requestQuery.data) {
    return (
      <div className="space-y-4">
        <Link
          href="/maintenance/orders"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          <span>Back to Work Orders</span>
        </Link>
        <ErrorState
          title="Unable to load maintenance request"
          message={resolveErrorMessage(requestQuery.error)}
          onRetry={() => void requestQuery.refetch()}
        />
      </div>
    );
  }

  const req = requestQuery.data;
  const finalized =
    req.status === "READY_FOR_COLLECTION" ||
    req.status === "CLOSED" ||
    req.status === "COMPLETED" ||
    req.status === "CANCELLED";
  const isAssigned = req.status !== "REQUESTED";
  const latestDiagnosis = (diagnosesQuery.data ?? [])[0] ?? null;
  const requiresMajorApproval = latestDiagnosis
    ? (latestDiagnosis.repairClassification ??
        (latestDiagnosis.majorRepairRequired
          ? "MAJOR_REPLACEMENT"
          : "ROUTINE_REPAIR")) === "MAJOR_REPLACEMENT"
    : req.majorMaintenance;
  const latestApproval = (approvalsQuery.data ?? [])[0] ?? null;
  const approvalMatchesLatestDiagnosis =
    Boolean(latestApproval) &&
    latestApproval?.approvalStatus === "APPROVED" &&
    (!latestDiagnosis ||
      !latestApproval.diagnosisId ||
      latestApproval.diagnosisId === latestDiagnosis.id);
  const hasApprovedApproval = approvalMatchesLatestDiagnosis;
  const hasPendingApproval = (approvalsQuery.data ?? []).some(
    (a) => a.approvalStatus === "PENDING",
  );
  const executableForRepair =
    !finalized &&
    isAssigned &&
    (!requiresMajorApproval ||
      (hasApprovedApproval &&
        req.status !== "PENDING_APPROVAL" &&
        req.status !== "APPROVAL_REJECTED"));
  const workCount = workRecordsQuery.data?.length ?? 0;

  const handleAssign = async (e: FormEvent) => {
    e.preventDefault();
    if (!techSubjectId.trim()) return;
    setErrorMsg(null);
    setAssigning(true);
    try {
      const res = await maintenanceServiceClient.assignTechnician(
        req.id,
        techSubjectId.trim(),
      );
      notify({
        tone: "success",
        title: "Workshop technician assigned",
        description: `${res.data.requestReference} assigned. Asset transitioned to UNDER_MAINTENANCE.`,
      });
      await invalidateAll();
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setErrorMsg(msg);
      notify({ tone: "destructive", title: "Assignment failed", description: msg });
    } finally {
      setAssigning(false);
    }
  };

  const handleRecordInspection = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSavingInspection(true);
    try {
      await maintenanceServiceClient.recordInspection(req.id, {
        findings: findings.trim(),
        conditionAssessment: condAssess.trim() || undefined,
        recommendation: recommendation.trim() || undefined,
      });
      setFindings("");
      setCondAssess("");
      setRecommendation("");
      notify({
        tone: "success",
        title: "Inspection recorded",
        description: "Findings logged on workshop request.",
      });
      await invalidateAll();
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setErrorMsg(msg);
      notify({ tone: "destructive", title: "Inspection failed", description: msg });
    } finally {
      setSavingInspection(false);
    }
  };

  const handleRecordDiagnosis = async (e: FormEvent) => {
    e.preventDefault();
    const isMajor = repairClassification === "MAJOR_REPLACEMENT";
    if (isMajor && !replacementDetails.trim() && !diagAction.trim()) {
      setErrorMsg("Enter replacement details or recommended action for a major replacement.");
      return;
    }
    setErrorMsg(null);
    setSavingDiagnosis(true);
    try {
      await maintenanceServiceClient.recordDiagnosis(req.id, {
        faultDescription: faultDesc.trim(),
        rootCause: rootCause.trim() || undefined,
        recommendedAction: diagAction.trim() || undefined,
        majorRepairRequired: isMajor,
        repairClassification,
        replacementDetails: replacementDetails.trim() || undefined,
        requiredParts: requiredParts.trim() || undefined,
        estimatedCost: estimatedCost.trim()
          ? Number.parseFloat(estimatedCost)
          : undefined,
      });
      setFaultDesc("");
      setRootCause("");
      setDiagAction("");
      setReplacementDetails("");
      setRequiredParts("");
      setEstimatedCost("");
      notify({
        tone: "success",
        title: isMajor
          ? "Major replacement diagnosis submitted for approval"
          : "Diagnosis recorded",
        description: isMajor
          ? "Automatically routed to Authorized Manager for approval."
          : `${repairClassification.replaceAll("_", " ")} saved — no manager approval required. Click Start Repair to proceed.`,
      });
      await invalidateAll();
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setErrorMsg(msg);
      notify({ tone: "destructive", title: "Diagnosis failed", description: msg });
    } finally {
      setSavingDiagnosis(false);
    }
  };

  const handleSubmitApproval = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmittingApproval(true);
    try {
      await maintenanceServiceClient.submitForApproval(
        req.id,
        approvalRemarks.trim() || undefined,
      );
      setApprovalRemarks("");
      notify({
        tone: "success",
        title: "Submitted for manager approval",
        description: "Authorized Manager can now review and decide in Manager Approvals.",
      });
      await invalidateAll();
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setErrorMsg(msg);
      notify({ tone: "destructive", title: "Submit approval failed", description: msg });
    } finally {
      setSubmittingApproval(false);
    }
  };

  const handleStartWork = async () => {
    setErrorMsg(null);
    setUpdatingStatus(true);
    try {
      await maintenanceServiceClient.updateStatus(
        req.id,
        "IN_PROGRESS",
        "Workshop repair execution started",
      );
      notify({
        tone: "success",
        title: "Repair started",
        description: `${req.requestReference} moved to IN_PROGRESS.`,
      });
      await invalidateAll();
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setErrorMsg(msg);
      notify({ tone: "destructive", title: "Status update failed", description: msg });
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleCancelRequest = async () => {
    setErrorMsg(null);
    setUpdatingStatus(true);
    try {
      await maintenanceServiceClient.updateStatus(
        req.id,
        "CANCELLED",
        cancelNotes.trim() || "Cancelled from workshop workspace",
      );
      notify({
        tone: "warning",
        title: "Request cancelled",
        description: `${req.requestReference} cancelled.`,
      });
      await invalidateAll();
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setErrorMsg(msg);
      notify({ tone: "destructive", title: "Cancel failed", description: msg });
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleRecordWork = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSavingWork(true);
    try {
      await maintenanceServiceClient.recordWork(req.id, {
        workDescription: workDesc.trim(),
        workResult: workResult.trim() || undefined,
        laborCost: laborCost.trim() ? Number.parseFloat(laborCost) : undefined,
      });
      setWorkDesc("");
      setWorkResult("");
      setLaborCost("");
      notify({
        tone: "success",
        title: "Repair work record logged",
        description: "Internal repair log appended.",
      });
      await invalidateAll();
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setErrorMsg(msg);
      notify({ tone: "destructive", title: "Work record failed", description: msg });
    } finally {
      setSavingWork(false);
    }
  };

  const handleRecordMaterial = async (e: FormEvent) => {
    e.preventDefault();
    if (!sparePartId) return;
    setErrorMsg(null);
    setSavingMaterial(true);
    try {
      await maintenanceServiceClient.recordMaterialUsage(req.id, {
        sparePartId: Number(sparePartId),
        quantityUsed: Number.parseFloat(qtyUsed || "1"),
      });
      setSparePartId("");
      setQtyUsed("1");
      notify({
        tone: "success",
        title: "Material consumption recorded",
        description: "Spare part stock decremented and material cost updated.",
      });
      await invalidateAll();
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setErrorMsg(msg);
      notify({ tone: "destructive", title: "Material log failed", description: msg });
    } finally {
      setSavingMaterial(false);
    }
  };

  const handleComplete = async () => {
    if (!completionNotes.trim()) {
      setErrorMsg("Completion notes are required.");
      return;
    }
    if (!collectionLocationId) {
      setErrorMsg("Select a registered collection location before marking ready for collection.");
      return;
    }
    setErrorMsg(null);
    setCompleting(true);
    try {
      await maintenanceServiceClient.complete(req.id, {
        repairSummary: repairSummary.trim() || undefined,
        completionNotes: completionNotes.trim(),
        resultingAssetCondition: resultingCondition,
        collectionLocationId: Number(collectionLocationId),
      });
      notify({
        tone: "success",
        title: "Repair complete — ready for collection",
        description: `${req.requestReference} moved to READY_FOR_COLLECTION. Awaiting custodian receipt confirmation.`,
      });
      await invalidateAll();
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setErrorMsg(msg);
      notify({ tone: "destructive", title: "Completion failed", description: msg });
    } finally {
      setCompleting(false);
    }
  };

  const nextSummary =
    req.status === "REQUESTED"
      ? "System Administrator must assign an available WORKSHOP_TECHNICIAN (transitions asset to UNDER_MAINTENANCE)."
      : req.status === "PENDING_APPROVAL"
        ? "Authorized Manager must approve or reject this major repair in Manager Approvals before repair execution."
        : req.status === "APPROVAL_REJECTED"
          ? "Major repair approval was rejected. Review diagnosis or submit a revised approval / cancel request."
          : req.status === "READY_FOR_COLLECTION"
            ? "Repair completed! Asset remains in UNDER_MAINTENANCE with its original custodian until the custodian confirms collection receipt."
            : req.status === "CLOSED" || req.status === "COMPLETED"
              ? "Custodian confirmed receipt; request is CLOSED and asset status has been restored."
              : req.status === "CANCELLED"
                ? "Maintenance request cancelled."
                : req.majorMaintenance && !hasApprovedApproval
                  ? "Record inspection/diagnosis and submit for Authorized Manager approval before work execution."
                  : workCount === 0
                    ? "Workshop Technician records inspection, diagnosis, and at least one repair work record."
                    : "Record additional parts/work or complete repair to mark equipment READY_FOR_COLLECTION.";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/maintenance/orders"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          <span>Back to Work Orders</span>
        </Link>
        <div className="flex flex-wrap gap-2">
          <WorkflowStatusBadge status={req.priority} />
          <WorkflowStatusBadge status={req.status} />
          {req.majorMaintenance ? (
            <WorkflowStatusBadge status="MAJOR_MAINTENANCE" />
          ) : null}
        </div>
      </div>

      {errorMsg ? (
        <FeedbackBanner
          tone="destructive"
          title="Workshop workflow error"
          description={errorMsg}
        />
      ) : null}

      {!finalized &&
      isAssigned &&
      canWork &&
      req.assignedTechnicianSubjectId &&
      user?.id &&
      req.assignedTechnicianSubjectId !== user.id ? (
        <FeedbackBanner
          tone="warning"
          title="Assigned to Another Workshop Technician"
          description={`Backend policy restricts inspection, diagnosis, repair work, and completion on this order to the assigned technician (${req.assignedTechnicianSubjectId}).`}
        />
      ) : null}

      <WorkflowStepper
        title={`Internal Work Order · ${req.requestReference} (${req.assetTagSnapshot})`}
        reference={req.problemDescription}
        currentStatusLabel={req.status}
        nextStepSummary={nextSummary}
        steps={[
          {
            key: "requested",
            label: "Request Logged",
            actor: "DEPARTMENT_CUSTODIAN",
            state: "completed",
            timestamp: req.requestDate,
          },
          {
            key: "assign",
            label: "Technician Assigned",
            actor: "SYSTEM_ADMIN",
            state: isAssigned ? "completed" : "current",
            detail: req.assignedTechnicianSubjectId ?? "Awaiting assignment",
          },
          {
            key: "diagnose",
            label: req.majorMaintenance
              ? "Inspect, Diagnose & Approval"
              : "Inspect & Diagnose",
            actor: req.majorMaintenance
              ? "TECHNICIAN -> AUTHORIZED_MANAGER"
              : "WORKSHOP_TECHNICIAN",
            state: !isAssigned
              ? "upcoming"
              : req.status === "APPROVAL_REJECTED"
                ? "rejected"
                : executableForRepair ||
                    req.status === "READY_FOR_COLLECTION" ||
                    req.status === "CLOSED" ||
                    req.status === "COMPLETED"
                  ? "completed"
                  : "current",
          },
          {
            key: "ready",
            label: "Repair & Ready",
            actor: "WORKSHOP_TECHNICIAN",
            state:
              req.status === "READY_FOR_COLLECTION" ||
              req.status === "CLOSED" ||
              req.status === "COMPLETED"
                ? "completed"
                : req.status === "CANCELLED"
                  ? "rejected"
                  : executableForRepair
                    ? "current"
                    : "upcoming",
            timestamp: req.completedAt,
          },
          {
            key: "closed",
            label: "Custodian Confirmed",
            actor: "DEPARTMENT_CUSTODIAN",
            state:
              req.status === "CLOSED" || req.status === "COMPLETED"
                ? "completed"
                : req.status === "READY_FOR_COLLECTION"
                  ? "current"
                  : req.status === "CANCELLED"
                    ? "rejected"
                    : "upcoming",
            timestamp: req.receiptConfirmedAt ?? undefined,
          },
        ]}
      />

      {/* Key Request Metadata */}
      <Card>
        <CardContent className="grid gap-3 pt-4 text-xs sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border p-3">
            <p className="text-muted-foreground">Asset Reference</p>
            <p className="mt-1 font-medium tabular-nums">
              {req.assetTagSnapshot} (#{req.assetId})
            </p>
          </div>
          <div className="rounded-lg border p-3">
            <p className="text-muted-foreground">Assigned Internal Technician</p>
            <p className="mt-1 break-all font-medium tabular-nums">
              {req.assignedTechnicianSubjectId ?? "Unassigned"}
            </p>
          </div>
          <div className="rounded-lg border p-3">
            <p className="text-muted-foreground">Total Material Cost</p>
            <p className="mt-1 font-medium tabular-nums">
              {req.totalMaterialCost !== null
                ? req.totalMaterialCost.toLocaleString()
                : "0"}
            </p>
          </div>
          <div className="rounded-lg border p-3">
            <p className="text-muted-foreground">Work Records Logged</p>
            <p className="mt-1 font-medium tabular-nums">{workCount}</p>
          </div>
          {req.collectionLocationName ? (
            <div className="rounded-lg border border-[#04264A]/30 bg-[#04264A]/5 p-3 sm:col-span-2 lg:col-span-4">
              <p className="flex items-center gap-1.5 font-semibold text-[#04264A]">
                <MapPin className="size-3.5" aria-hidden="true" />
                <span>Equipment Collection Location</span>
              </p>
              <p className="mt-1 text-foreground">
                {req.collectionLocationName}
                {req.collectionLocationCode ? ` (${req.collectionLocationCode})` : ""}
              </p>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* Asset Officer Assignment + Cancel Controls */}
      {!finalized &&
      ((canAssign &&
        (req.status === "REQUESTED" || req.status === "ASSIGNED")) ||
        canCancel) ? (
        <div className="grid gap-6 lg:grid-cols-2">
          {canAssign &&
          (req.status === "REQUESTED" || req.status === "ASSIGNED") ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <UserCheck className="size-4 text-primary" aria-hidden="true" />
                  <span>Assign Internal Workshop Technician</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleAssign} className="space-y-3">
                  <SubjectIdInput
                    id="assign-tech-sub"
                    label="Assigned Workshop Technician"
                    value={techSubjectId}
                    onChange={setTechSubjectId}
                    knownSubjects={
                      req.assignedTechnicianSubjectId
                        ? [req.assignedTechnicianSubjectId]
                        : []
                    }
                  />
                  <Button type="submit" disabled={assigning}>
                    {assigning ? "Assigning..." : "Assign Technician"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          ) : null}

          {canCancel ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <XCircle className="size-4 text-destructive" aria-hidden="true" />
                  <span>Cancel / Manage Execution Status</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {executableForRepair && req.status !== "IN_PROGRESS" ? (
                  <Button
                    type="button"
                    disabled={updatingStatus}
                    onClick={() => void handleStartWork()}
                  >
                    <Play className="size-4" aria-hidden="true" />
                    <span>Start Repair</span>
                  </Button>
                ) : null}

                <FormField htmlFor="cancel-notes" label="Cancellation Reason">
                  <Input
                    id="cancel-notes"
                    value={cancelNotes}
                    onChange={(e) => setCancelNotes(e.target.value)}
                    placeholder="Duplicate request or issue resolved"
                  />
                </FormField>

                <ConfirmationDialog
                  title={`Cancel maintenance request ${req.requestReference}?`}
                  description="Cancelling ends the workflow and transitions the asset out of UNDER_MAINTENANCE back to AVAILABLE."
                  confirmLabel="Cancel Request"
                  destructive
                  onConfirm={() => void handleCancelRequest()}
                  trigger={
                    <Button
                      type="button"
                      variant="destructive"
                      disabled={updatingStatus}
                    >
                      Cancel Request
                    </Button>
                  }
                />
              </CardContent>
            </Card>
          ) : null}
        </div>
      ) : null}

      {/* Inspection & Diagnosis */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ClipboardCheck className="size-4 text-primary" aria-hidden="true" />
              <span>Workshop Inspections</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {canWork && !finalized && isAssigned ? (
              <form onSubmit={handleRecordInspection} className="space-y-3">
                <FormField htmlFor="insp-findings" label="Inspection Findings" required>
                  <Textarea
                    id="insp-findings"
                    value={findings}
                    onChange={(e) => setFindings(e.target.value)}
                    rows={2}
                    required
                  />
                </FormField>
                <div className="grid gap-2 sm:grid-cols-2">
                  <FormField htmlFor="insp-cond" label="Condition Assessment">
                    <Input
                      id="insp-cond"
                      value={condAssess}
                      onChange={(e) => setCondAssess(e.target.value)}
                      maxLength={30}
                      placeholder="POOR / DAMAGED"
                    />
                  </FormField>
                  <FormField htmlFor="insp-rec" label="Recommendation">
                    <Input
                      id="insp-rec"
                      value={recommendation}
                      onChange={(e) => setRecommendation(e.target.value)}
                      placeholder="Replace failed component"
                    />
                  </FormField>
                </div>
                <Button type="submit" size="sm" disabled={savingInspection}>
                  {savingInspection ? "Saving..." : "Record Inspection"}
                </Button>
              </form>
            ) : null}

            <div className="space-y-2 text-xs">
              {(inspectionsQuery.data ?? []).length === 0 ? (
                <p className="text-muted-foreground">No inspections recorded yet.</p>
              ) : (
                inspectionsQuery.data?.map((item) => (
                  <div key={item.id} className="rounded-lg border p-3">
                    <p className="font-medium text-foreground">{item.findings}</p>
                    <p className="mt-1 text-muted-foreground">
                      {item.conditionAssessment ? `Assessment: ${item.conditionAssessment} · ` : ""}
                      {item.recommendation ?? ""}
                    </p>
                    <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                      {new Date(item.inspectionDate).toLocaleString()} · {item.inspectedBySubjectId}
                    </p>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Stethoscope className="size-4 text-primary" aria-hidden="true" />
              <span>Fault Diagnoses</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {canWork && !finalized && isAssigned && req.status !== "PENDING_APPROVAL" ? (
              <form onSubmit={handleRecordDiagnosis} className="space-y-3">
                <FormField htmlFor="diag-fault" label="Fault Description" required>
                  <Textarea
                    id="diag-fault"
                    value={faultDesc}
                    onChange={(e) => setFaultDesc(e.target.value)}
                    rows={2}
                    required
                  />
                </FormField>
                <div className="grid gap-2 sm:grid-cols-2">
                  <FormField htmlFor="diag-root" label="Root Cause">
                    <Input
                      id="diag-root"
                      value={rootCause}
                      onChange={(e) => setRootCause(e.target.value)}
                    />
                  </FormField>
                  <FormField htmlFor="diag-act" label="Recommended Action">
                    <Input
                      id="diag-act"
                      value={diagAction}
                      onChange={(e) => setDiagAction(e.target.value)}
                    />
                  </FormField>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <FormField htmlFor="diag-class" label="Repair Classification" required>
                    <Select
                      value={repairClassification}
                      onValueChange={(v) =>
                        v && setRepairClassification(v as RepairClassification)
                      }
                    >
                      <SelectTrigger id="diag-class">
                        <SelectValue>
                          {(val: string | null) =>
                            val === "MINOR_REPLACEMENT"
                              ? "Minor Replacement (No Approval)"
                              : val === "MAJOR_REPLACEMENT"
                                ? "Major Replacement (Approval Required)"
                                : "Routine Repair (No Approval)"
                          }
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ROUTINE_REPAIR">
                          Routine Repair (No Approval)
                        </SelectItem>
                        <SelectItem value="MINOR_REPLACEMENT">
                          Minor Replacement (No Approval)
                        </SelectItem>
                        <SelectItem value="MAJOR_REPLACEMENT">
                          Major Replacement (Approval Required)
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </FormField>
                  <FormField htmlFor="diag-cost" label="Estimated Cost">
                    <Input
                      id="diag-cost"
                      type="number"
                      min={0}
                      step="0.01"
                      value={estimatedCost}
                      onChange={(e) => setEstimatedCost(e.target.value)}
                      placeholder="0.00"
                    />
                  </FormField>
                </div>
                <FormField htmlFor="diag-parts" label="Required Spare Parts">
                  <Input
                    id="diag-parts"
                    value={requiredParts}
                    onChange={(e) => setRequiredParts(e.target.value)}
                    placeholder="Optional part list"
                  />
                </FormField>
                {repairClassification === "MAJOR_REPLACEMENT" ? (
                  <FormField
                    htmlFor="diag-replacement"
                    label="Major Replacement Details & Justification"
                    required
                  >
                    <Textarea
                      id="diag-replacement"
                      value={replacementDetails}
                      onChange={(e) => setReplacementDetails(e.target.value)}
                      rows={2}
                      placeholder="Specify major component (e.g. motherboard, CPU) and why replacement is required..."
                      required
                    />
                  </FormField>
                ) : null}
                <Button type="submit" size="sm" disabled={savingDiagnosis}>
                  {savingDiagnosis
                    ? "Saving..."
                    : repairClassification === "MAJOR_REPLACEMENT"
                      ? "Record & Submit for Approval"
                      : "Record Diagnosis"}
                </Button>
              </form>
            ) : null}

            <div className="space-y-2 text-xs">
              {(diagnosesQuery.data ?? []).length === 0 ? (
                <p className="text-muted-foreground">No diagnoses recorded yet.</p>
              ) : (
                diagnosesQuery.data?.map((d) => (
                  <div key={d.id} className="rounded-lg border p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-medium text-foreground">{d.faultDescription}</p>
                      <WorkflowStatusBadge
                        status={
                          d.repairClassification ??
                          (d.majorRepairRequired ? "MAJOR_REPLACEMENT" : "ROUTINE_REPAIR")
                        }
                      />
                    </div>
                    <p className="mt-1 text-muted-foreground">
                      {[d.rootCause, d.recommendedAction].filter(Boolean).join(" · ")}
                    </p>
                    {d.replacementDetails ? (
                      <p className="mt-1 text-foreground">
                        Replacement: {d.replacementDetails}
                        {d.estimatedCost != null
                          ? ` · Est. ${d.estimatedCost.toLocaleString()}`
                          : ""}
                      </p>
                    ) : null}
                    <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                      {new Date(d.diagnosedAt).toLocaleString()} · {d.diagnosedBySubjectId}
                    </p>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Major Replacement Approval Gate */}
      {(requiresMajorApproval || (approvalsQuery.data?.length ?? 0) > 0) ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Major Replacement Approval History
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {requiresMajorApproval &&
            !finalized &&
            !hasPendingApproval &&
            !hasApprovedApproval ? (
              <FeedbackBanner
                tone="warning"
                title="Manager Approval Required Before Major Replacement"
                description="Submit this major replacement diagnosis for Authorized Manager review below before executing the replacement."
              />
            ) : null}
            {requiresMajorApproval && canSubmitApproval && !finalized && !hasPendingApproval && !hasApprovedApproval ? (
              <form
                onSubmit={handleSubmitApproval}
                className="flex flex-wrap items-end gap-3"
              >
                <FormField
                  htmlFor="appr-rem"
                  label="Approval Justification / Scope"
                  className="w-full min-w-0 flex-1 sm:min-w-64"
                >
                  <Input
                    id="appr-rem"
                    value={approvalRemarks}
                    onChange={(e) => setApprovalRemarks(e.target.value)}
                    placeholder="Estimated spare parts & major repair scope"
                  />
                </FormField>
                <Button type="submit" disabled={submittingApproval}>
                  <Send className="size-4" aria-hidden="true" />
                  <span>
                    {submittingApproval
                      ? "Submitting..."
                      : "Submit Approval"}
                  </span>
                </Button>
              </form>
            ) : null}

            <div className="space-y-2 text-xs">
              {(approvalsQuery.data ?? []).map((ap) => (
                <div
                  key={ap.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3"
                >
                  <div>
                    <p className="font-medium tabular-nums">Approval #{ap.id}</p>
                    <p className="text-muted-foreground">
                      {ap.approvalRemarks ?? "No remarks"}
                    </p>
                  </div>
                  <WorkflowStatusBadge status={ap.approvalStatus} />
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Repair Work Records & Materials */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Wrench className="size-4 text-primary" aria-hidden="true" />
              <span>Internal Repair Work Log</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {canWork && executableForRepair ? (
              <form onSubmit={handleRecordWork} className="space-y-3">
                <FormField htmlFor="work-desc" label="Work Performed" required>
                  <Textarea
                    id="work-desc"
                    value={workDesc}
                    onChange={(e) => setWorkDesc(e.target.value)}
                    rows={2}
                    required
                  />
                </FormField>
                <div className="grid gap-2 sm:grid-cols-2">
                  <FormField htmlFor="work-res" label="Work Result">
                    <Input
                      id="work-res"
                      value={workResult}
                      onChange={(e) => setWorkResult(e.target.value)}
                      placeholder="Diagnostics passed"
                    />
                  </FormField>
                  <FormField htmlFor="work-labor" label="Internal Labor Cost">
                    <Input
                      id="work-labor"
                      type="number"
                      min={0}
                      step="0.01"
                      value={laborCost}
                      onChange={(e) => setLaborCost(e.target.value)}
                    />
                  </FormField>
                </div>
                <Button type="submit" size="sm" disabled={savingWork}>
                  {savingWork ? "Saving..." : "Log Repair Work"}
                </Button>
              </form>
            ) : !finalized ? (
              <p className="text-xs text-muted-foreground">
                Repair work logging unlocks after technician assignment and any required major repair approval.
              </p>
            ) : null}

            <div className="space-y-2 text-xs">
              {(workRecordsQuery.data ?? []).map((w) => (
                <div key={w.id} className="rounded-lg border p-3">
                  <p className="font-medium text-foreground">{w.workDescription}</p>
                  <p className="mt-1 text-muted-foreground">
                    {w.workResult ?? ""}
                    {w.laborCost !== null ? ` · Labor: ${w.laborCost}` : ""}
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                    {new Date(w.createdAt).toLocaleString()} · {w.technicianSubjectId}
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Cog className="size-4 text-primary" aria-hidden="true" />
              <span>Spare Parts Consumed</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {canWork && executableForRepair ? (
              <form onSubmit={handleRecordMaterial} className="space-y-3">
                <div className="grid gap-2 sm:grid-cols-3">
                  <FormField
                    htmlFor="mat-part"
                    label="Spare Part"
                    required
                    className="sm:col-span-2"
                  >
                    <Select value={sparePartId} onValueChange={(v) => v && setSparePartId(v)}>
                      <SelectTrigger id="mat-part">
                        <SelectValue placeholder="Select active part" />
                      </SelectTrigger>
                      <SelectContent>
                        {(sparePartsQuery.data?.content ?? [])
                          .filter((p) => p.availableQuantity > 0)
                          .map((p) => (
                            <SelectItem key={p.id} value={String(p.id)}>
                              {p.partCode} — {p.partName} ({p.availableQuantity} {p.unitOfMeasure})
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                  </FormField>
                  <FormField htmlFor="mat-qty" label="Qty Used" required>
                    <Input
                      id="mat-qty"
                      type="number"
                      min={0.01}
                      step="0.01"
                      value={qtyUsed}
                      onChange={(e) => setQtyUsed(e.target.value)}
                      required
                    />
                  </FormField>
                </div>
                <Button type="submit" size="sm" disabled={savingMaterial || !sparePartId}>
                  {savingMaterial ? "Recording..." : "Log Material"}
                </Button>
              </form>
            ) : null}

            <div className="space-y-2 text-xs">
              {(materialsQuery.data ?? []).length === 0 ? (
                <p className="text-muted-foreground">No spare parts consumed yet.</p>
              ) : (
                materialsQuery.data?.map((m) => (
                  <div key={m.id} className="rounded-lg border p-3">
                    <div className="flex justify-between gap-2 font-medium">
                      <span>
                        {m.partCode} — {m.partName}
                      </span>
                      <span className="font-mono">
                        {m.quantityUsed} {m.unitOfMeasure}
                      </span>
                    </div>
                    <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                      {new Date(m.usedAt).toLocaleString()} · {m.recordedBySubjectId}
                    </p>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Complete Maintenance -> READY_FOR_COLLECTION */}
      {(assignmentHistoryQuery.data?.length ?? 0) > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Technician Assignment &amp; Reassignment History
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {assignmentHistoryQuery.data!.map((h) => (
              <div key={h.id} className="rounded-lg border p-3">
                <p className="font-medium tabular-nums">
                  {h.previousTechnicianSubjectId
                    ? `${h.previousTechnicianSubjectId} → ${h.assignedTechnicianSubjectId}`
                    : `Assigned to ${h.assignedTechnicianSubjectId}`}
                </p>
                <p className="mt-1 text-muted-foreground">
                  By {h.assignedBySubjectId} ·{" "}
                  {new Date(h.assignedAt).toLocaleString()}
                  {h.reason ? ` — ${h.reason}` : ""}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {canWork && executableForRepair ? (
        <Card className="border-success/40">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CheckCircle2 className="size-4 text-success" aria-hidden="true" />
              <span>Complete Repair (Ready for Collection)</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid gap-3 md:grid-cols-2">
              <FormField htmlFor="comp-summary" label="Repair Summary">
                <Input
                  id="comp-summary"
                  value={repairSummary}
                  onChange={(e) => setRepairSummary(e.target.value)}
                  placeholder="Brief summary of the completed repair (shown to custodian)"
                />
              </FormField>
              <FormField
                htmlFor="comp-location"
                label="Collection Location"
                required
              >
                <Select
                  value={collectionLocationId}
                  onValueChange={(v) => v && setCollectionLocationId(v)}
                  disabled={activeLocations.length === 0}
                >
                  <SelectTrigger id="comp-location">
                    <SelectValue
                      placeholder={
                        locationsQuery.isLoading
                          ? "Loading locations..."
                          : activeLocations.length === 0
                            ? "No active locations configured"
                            : "Select IT Support / collection location"
                      }
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {activeLocations.map((loc) => (
                      <SelectItem key={loc.id} value={String(loc.id)}>
                        {loc.name} ({loc.code})
                        {loc.address ? ` — ${loc.address}` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
            </div>
            {!locationsQuery.isLoading && activeLocations.length === 0 ? (
              <p className="text-xs text-warning">
                No active locations found. Register a collection location in Models &amp; Locations before completing this repair.
              </p>
            ) : null}
            <div className="grid gap-3 md:grid-cols-3">
              <FormField
                htmlFor="comp-notes"
                label="Completion Notes"
                required
                className="md:col-span-2"
              >
                <Textarea
                  id="comp-notes"
                  value={completionNotes}
                  onChange={(e) => setCompletionNotes(e.target.value)}
                  rows={2}
                  placeholder="Summary of tested functionality and post-repair handoff..."
                  required
                />
              </FormField>
              <FormField htmlFor="comp-cond" label="Resulting Asset Condition">
                <Select
                  value={resultingCondition}
                  onValueChange={(v) => setResultingCondition(v as AssetCondition)}
                >
                  <SelectTrigger id="comp-cond">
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
              </FormField>
            </div>
            <ConfirmationDialog
              title={`Mark ${req.requestReference} ready for collection?`}
              description="The repair will be locked as READY_FOR_COLLECTION at the selected collection location. The asset stays assigned to its custodian until they confirm physical receipt."
              confirmLabel="Mark Ready for Collection"
              onConfirm={() => void handleComplete()}
              trigger={
                <Button
                  type="button"
                  disabled={
                    completing || workCount === 0 || !collectionLocationId
                  }
                >
                  {completing ? "Saving..." : "Complete Repair"}
                </Button>
              }
            />
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}