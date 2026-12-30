"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ClipboardList, ShieldPlus, UserMinus } from "lucide-react";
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
import type { Asset } from "@/entities/asset/model/asset.types";
import type {
  AssetAssignment,
  AssignmentStatus,
} from "@/entities/assignment/model/assignment.types";
import { useAuth } from "@/features/authentication/hooks/use-auth";
import { hasUserPermission } from "@/features/authentication/utils/roles";
import { resolveErrorMessage as formatQueryError } from "@/features/dashboards/shared/format-error";
import { assetServiceClient } from "@/services/asset-service";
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
import { WorkflowStepper } from "@/shared/components/workflow/workflow-stepper";
import {
  useAssetsQuery,
  useAssignmentsQuery,
  useCategoriesQuery,
  useCustodiansQuery,
  useDepartmentCustodiansQuery,
  useDepartmentsQuery,
  useReceivedItemsQuery,
} from "@/shared/hooks/use-dashboard-queries";
import { useToast } from "@/shared/providers/ToastProvider";

export function AssignmentsWorkspace() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { notify } = useToast();
  const canManage = hasUserPermission(user, "ASSIGNMENT_MANAGE");

  const [statusFilter, setStatusFilter] = useState<"ALL" | AssignmentStatus>(
    "ALL",
  );
  const { page, size: pageSize, setPage, setSize: setPageSize } = usePagination(10);
  const [selectedAssetId, setSelectedAssetId] = useState("");
  const [selectedDepartmentId, setSelectedDepartmentId] = useState("");
  const [custodianSubjectId, setCustodianSubjectId] = useState("");
  const [selectedExceptionId, setSelectedExceptionId] = useState("");
  const [exceptionDialogOpen, setExceptionDialogOpen] = useState(false);
  const [exceptionReason, setExceptionReason] = useState("");
  const [requestingException, setRequestingException] = useState(false);
  const [creating, setCreating] = useState(false);
  const [endReasonById, setEndReasonById] = useState<Record<number, string>>({});
  const [endingId, setEndingId] = useState<number | null>(null);
  const [latestAssignment, setLatestAssignment] =
    useState<AssetAssignment | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const assignmentsQuery = useAssignmentsQuery({
    status: statusFilter === "ALL" ? undefined : statusFilter,
    page,
    size: pageSize,
  });
  const registeredAssetsQuery = useAssetsQuery({
    status: "REGISTERED",
    page: 0,
    size: 100,
  });
  const availableAssetsQuery = useAssetsQuery({
    status: "AVAILABLE",
    page: 0,
    size: 100,
  });
  const qualifiedFixedQuery = useReceivedItemsQuery({
    verificationStatus: "VERIFIED",
    qualificationStatus: "FIXED_ASSET",
    page: 0,
    size: 100,
  });
  const departmentsQuery = useDepartmentsQuery({
    active: true,
    page: 0,
    size: 100,
  });
  const selectedDeptNumber = selectedDepartmentId
    ? Number(selectedDepartmentId)
    : null;
  const deptCustodiansQuery = useDepartmentCustodiansQuery(
    selectedDeptNumber,
    true,
    Boolean(selectedDeptNumber),
  );
  const allCustodiansQuery = useCustodiansQuery({ page: 0, size: 100 });
  const categoriesQuery = useCategoriesQuery({ active: true, page: 0, size: 100 });
  const custodianSummaryQuery = useQuery({
    queryKey: ["dashboard", "custodian-summary", custodianSubjectId],
    enabled: Boolean(custodianSubjectId),
    queryFn: async () => {
      const res = await assetServiceClient.getCustodianAssignmentSummary(
        custodianSubjectId,
      );
      return res.data;
    },
  });

  const custodianBySubject = useMemo(
    () =>
      new Map(
        (allCustodiansQuery.data?.content ?? []).map((c) => [
          c.keycloakUserId,
          c,
        ]),
      ),
    [allCustodiansQuery.data],
  );

  const assignableAssets = useMemo(() => {
    const byId = new Map<number, Asset>();
    for (const a of [
      ...(registeredAssetsQuery.data?.content ?? []),
      ...(availableAssetsQuery.data?.content ?? []),
    ]) {
      if (a.status === "REGISTERED" || a.status === "AVAILABLE") {
        byId.set(a.id, a);
      }
    }
    return Array.from(byId.values());
  }, [availableAssetsQuery.data, registeredAssetsQuery.data]);
  const unregisteredFixedCount = useMemo(
    () =>
      (qualifiedFixedQuery.data?.content ?? []).filter(
        (item) => item.qualifiedAssetId === null,
      ).length,
    [qualifiedFixedQuery.data],
  );
  const assetsLoading =
    registeredAssetsQuery.isLoading || availableAssetsQuery.isLoading;
  const activeDepartments = (departmentsQuery.data?.content ?? []).filter(
    (d) => d.active,
  );
  const deptCustodians = useMemo(
    () => (deptCustodiansQuery.data ?? []).filter((c) => c.active),
    [deptCustodiansQuery.data],
  );
  const selectedAssetObj = useMemo(
    () => assignableAssets.find((a) => String(a.id) === selectedAssetId) ?? null,
    [assignableAssets, selectedAssetId],
  );
  const selectedDepartmentObj = useMemo(
    () => activeDepartments.find((d) => String(d.id) === selectedDepartmentId) ?? null,
    [activeDepartments, selectedDepartmentId],
  );
  const selectedCustodianObj = useMemo(
    () => deptCustodians.find((c) => c.keycloakUserId === custodianSubjectId) ?? null,
    [custodianSubjectId, deptCustodians],
  );
  const selectedCategoryObj = useMemo(
    () =>
      selectedAssetObj
        ? (categoriesQuery.data?.content ?? []).find(
            (c) => c.id === selectedAssetObj.categoryId,
          ) ?? null
        : null,
    [categoriesQuery.data, selectedAssetObj],
  );
  const selectedCategoryLimit = selectedCategoryObj?.maxActivePerEmployee ?? null;
  const custodianSummary = custodianSummaryQuery.data ?? null;
  const selectedCategoryUsage = useMemo(
    () =>
      selectedAssetObj && custodianSummary
        ? custodianSummary.categoryUsage.find(
            (u) => u.categoryId === selectedAssetObj.categoryId,
          ) ?? null
        : null,
    [custodianSummary, selectedAssetObj],
  );
  const currentCategoryOpenCount = selectedCategoryUsage?.totalOpenCount ?? 0;
  const isLimitReached =
    selectedCategoryLimit !== null &&
    currentCategoryOpenCount >= selectedCategoryLimit;
  const matchingApprovedExceptions = useMemo(() => {
    if (!custodianSummary || !selectedAssetObj) return [];
    return custodianSummary.approvedExceptions.filter(
      (ex) =>
        ex.assetCategoryId === selectedAssetObj.categoryId &&
        (ex.assetId === null || ex.assetId === selectedAssetObj.id),
    );
  }, [custodianSummary, selectedAssetObj]);

  const groupedCustodianAssets = useMemo(() => {
    const assets = custodianSummary?.assignedAssets ?? [];
    const desktops = assets.filter(
      (a) =>
        a.categoryCode.toUpperCase().includes("DESKTOP") ||
        a.categoryName.toUpperCase().includes("DESKTOP"),
    );
    const laptops = assets.filter(
      (a) =>
        a.categoryCode.toUpperCase().includes("LAPTOP") ||
        a.categoryName.toUpperCase().includes("LAPTOP"),
    );
    const other = assets.filter(
      (a) => !desktops.includes(a) && !laptops.includes(a),
    );
    return { desktops, laptops, other };
  }, [custodianSummary]);

  const handleDepartmentChange = (deptId: string) => {
    setSelectedDepartmentId(deptId);
    // Always reset custodian when department changes to prevent cross-department mismatch
    setCustodianSubjectId("");
    setSelectedExceptionId("");
  };

  const handleRequestException = async () => {
    if (
      !selectedAssetObj ||
      !selectedDepartmentId ||
      !custodianSubjectId ||
      !exceptionReason.trim()
    ) {
      setErrorMsg("Enter a business reason for the exception request.");
      return;
    }
    setRequestingException(true);
    setErrorMsg(null);
    try {
      const res = await assetServiceClient.createAssignmentException({
        custodianSubjectId: custodianSubjectId.trim(),
        departmentId: Number(selectedDepartmentId),
        assetCategoryId: selectedAssetObj.categoryId,
        assetId: selectedAssetObj.id,
        reason: exceptionReason.trim(),
      });
      notify({
        tone: "success",
        title: `Exception requested (${res.data.exceptionReference})`,
        description: `Sent to Authorized Manager for ${selectedAssetObj.categoryName} limit override.`,
      });
      setExceptionReason("");
      setExceptionDialogOpen(false);
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["dashboard", "assignment-exceptions"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["dashboard", "custodian-summary", custodianSubjectId],
        }),
      ]);
    } catch (err) {
      const msg = formatQueryError(err);
      setErrorMsg(msg);
      notify({
        tone: "destructive",
        title: "Exception request failed",
        description: msg,
      });
    } finally {
      setRequestingException(false);
    }
  };

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedAssetId || !selectedDepartmentId || !custodianSubjectId.trim()) {
      setErrorMsg("Select an eligible asset, an active department, and a custodian from that department.");
      return;
    }
    if (isLimitReached && !selectedExceptionId) {
      setErrorMsg(
        `This employee already has ${currentCategoryOpenCount} active/pending ${selectedAssetObj?.categoryName.toLowerCase() ?? "asset"} assignment(s). The default maximum allowed is ${selectedCategoryLimit} per employee. Select an approved exception or request one.`,
      );
      return;
    }
    setErrorMsg(null);
    setCreating(true);
    try {
      const res = await assetServiceClient.createAssignment({
        assetId: Number(selectedAssetId),
        departmentId: Number(selectedDepartmentId),
        custodianSubjectId: custodianSubjectId.trim(),
        exceptionRequestId: selectedExceptionId
          ? Number(selectedExceptionId)
          : undefined,
      });
      setLatestAssignment(res.data);
      setSelectedAssetId("");
      setCustodianSubjectId("");
      setSelectedExceptionId("");
      notify({
        tone: "success",
        title: "Assignment created (PENDING_CONFIRMATION)",
        description: `${res.data.assetTag} assigned to ${res.data.departmentCode}. Awaiting custodian physical receipt confirmation.`,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["dashboard", "assignments"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard", "assets"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard", "asset"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard", "department"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard", "custodians"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard", "custodian-summary"] }),
      ]);
    } catch (err) {
      const msg = formatQueryError(err);
      setErrorMsg(msg);
      notify({ tone: "destructive", title: "Assignment failed", description: msg });
    } finally {
      setCreating(false);
    }
  };

  const handleEndAssignment = async (assignment: AssetAssignment) => {
    const reason = (endReasonById[assignment.id] ?? "").trim();
    if (!reason) {
      setErrorMsg(
        `Enter a reason before ending assignment for ${assignment.assetTag}.`,
      );
      return;
    }
    setErrorMsg(null);
    setEndingId(assignment.id);
    try {
      const res = await assetServiceClient.endAssignment(assignment.id, {
        reason,
      });
      setLatestAssignment(res.data);
      notify({
        tone: "success",
        title: "Assignment ended",
        description: `${res.data.assetTag} returned to AVAILABLE status.`,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["dashboard", "assignments"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard", "assets"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard", "asset"] }),
      ]);
    } catch (err) {
      const msg = formatQueryError(err);
      setErrorMsg(msg);
      notify({
        tone: "destructive",
        title: "Unable to end assignment",
        description: msg,
      });
    } finally {
      setEndingId(null);
    }
  };

  const columns: readonly DataTableColumn<AssetAssignment>[] = [
    {
      key: "asset",
      header: "Asset",
      cell: (row) => (
        <div>
          <p className="text-xs font-medium tabular-nums">{row.assetTag}</p>
          <p className="text-xs text-muted-foreground">{row.assetName}</p>
        </div>
      ),
    },
    {
      key: "dept",
      header: "Department & Custodian",
      cell: (row) => {
        const cust = custodianBySubject.get(row.custodianSubjectId);
        return (
          <div className="text-xs">
            <p className="font-medium">
              {row.departmentCode} — {row.departmentName}
            </p>
            <p className="text-[11px] text-muted-foreground">
              Custodian:{" "}
              {cust
                ? `${cust.fullName} (${cust.employeeCode})`
                : row.custodianSubjectId}
            </p>
          </div>
        );
      },
    },
    {
      key: "status",
      header: "Status & Next Step",
      cell: (row) => (
        <div className="space-y-1 text-xs">
          <WorkflowStatusBadge status={row.status} />
          <p className="text-muted-foreground">
            {row.status === "PENDING_CONFIRMATION"
              ? "Awaiting Department Custodian confirmation"
              : row.status === "ACTIVE"
                ? `Confirmed ${row.confirmedAt ? new Date(row.confirmedAt).toLocaleDateString() : ""}`
                : `Ended: ${row.endReason ?? "—"}`}
          </p>
        </div>
      ),
    },
    {
      key: "action",
      header: "Actions",
      cell: (row) => {
        if (row.status === "ENDED" || !canManage) {
          return (
            <Button
              type="button"
              size="xs"
              variant="ghost"
              onClick={() => setLatestAssignment(row)}
            >
              Inspect Flow
            </Button>
          );
        }

        const busy = endingId === row.id;
        return (
          <div className="w-full space-y-1.5 sm:min-w-52">
            <Input
              value={endReasonById[row.id] ?? ""}
              onChange={(e) =>
                setEndReasonById((p) => ({ ...p, [row.id]: e.target.value }))
              }
              placeholder="Return / end reason"
              className="h-7 text-xs"
            />
            <div className="flex flex-wrap gap-1.5">
              <ConfirmationDialog
                title={`End assignment for ${row.assetTag}?`}
                description="Ending this assignment closes custodian accountability and sets the asset back to AVAILABLE."
                confirmLabel="End Assignment"
                destructive
                onConfirm={() => void handleEndAssignment(row)}
                trigger={
                  <Button
                    type="button"
                    size="xs"
                    variant="destructive"
                    disabled={busy}
                  >
                    <UserMinus className="size-3.5" aria-hidden="true" />
                    <span>{busy ? "Ending..." : "End Assignment"}</span>
                  </Button>
                }
              />
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={() => setLatestAssignment(row)}
              >
                Timeline
              </Button>
            </div>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      {errorMsg ? (
        <FeedbackBanner
          tone="destructive"
          title="Assignment error"
          description={errorMsg}
        />
      ) : null}

      {latestAssignment ? (
        <WorkflowStepper
          title={`Assignment Lifecycle · ${latestAssignment.assetTag}`}
          reference={`${latestAssignment.departmentCode} · Custodian ${latestAssignment.custodianSubjectId}`}
          currentStatusLabel={latestAssignment.status}
          nextStepSummary={
            latestAssignment.status === "PENDING_CONFIRMATION"
              ? "Department Custodian must sign in and confirm physical receipt."
              : latestAssignment.status === "ACTIVE"
                ? "Custody is active. Asset Officer may end assignment or custodian/officer may submit a transfer."
                : "Assignment closed; asset returned to AVAILABLE pool."
          }
          steps={[
            {
              key: "issued",
              label: "Assignment Issued",
              actor: "ASSET_OFFICER",
              state: "completed",
              timestamp: latestAssignment.assignedAt,
            },
            {
              key: "confirm",
              label: "Custodian Receipt Confirmation",
              actor: "DEPARTMENT_CUSTODIAN",
              state:
                latestAssignment.status === "PENDING_CONFIRMATION"
                  ? "current"
                  : "completed",
              timestamp: latestAssignment.confirmedAt,
            },
            {
              key: "active",
              label: "Active Department Custody",
              actor: "DEPARTMENT_CUSTODIAN",
              state:
                latestAssignment.status === "ACTIVE"
                  ? "current"
                  : latestAssignment.status === "ENDED"
                    ? "completed"
                    : "upcoming",
            },
            {
              key: "ended",
              label: "Assignment Ended / Returned",
              actor: "ASSET_OFFICER",
              state:
                latestAssignment.status === "ENDED" ? "completed" : "upcoming",
              timestamp: latestAssignment.endedAt,
              detail: latestAssignment.endReason,
            },
          ]}
        />
      ) : null}

      {canManage ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ClipboardList className="size-4 text-primary" aria-hidden="true" />
              <span>Assign Asset to Department Custodian</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {!assetsLoading && assignableAssets.length === 0 ? (
              <div className="space-y-2.5">
                <FeedbackBanner
                  tone="warning"
                  title="No REGISTERED or AVAILABLE assets ready for assignment"
                  description={
                    unregisteredFixedCount > 0
                      ? `${unregisteredFixedCount} verified item(s) qualified as FIXED_ASSET have not been registered into the fixed asset register yet. Complete Step 2 in Qualify & Register first.`
                      : "All currently registered assets are already assigned, under maintenance, pending disposal, or disposed. Register a newly qualified item or wait for maintenance/return completion."
                  }
                />
                <div className="flex flex-wrap gap-2">
                  <Link
                    href="/assets/registration"
                    className="inline-flex items-center rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                  >
                    Go to Qualify &amp; Register
                  </Link>
                  <Link
                    href="/assets/register"
                    className="inline-flex items-center rounded-md border bg-background px-3 py-1.5 text-xs font-medium hover:bg-accent"
                  >
                    Inspect Asset Register
                  </Link>
                </div>
              </div>
            ) : null}
            <form
              onSubmit={handleCreate}
              className="grid gap-4 md:grid-cols-2"
            >
              <FormField htmlFor="assign-asset" label="Eligible Asset" required>
                <Select
                  value={selectedAssetId}
                  onValueChange={(v) => {
                    if (v) {
                      setSelectedAssetId(v);
                      setSelectedExceptionId("");
                    }
                  }}
                  disabled={assignableAssets.length === 0}
                >
                  <SelectTrigger id="assign-asset">
                    <SelectValue
                      placeholder={
                        assetsLoading
                          ? "Loading eligible assets..."
                          : assignableAssets.length === 0
                            ? "No REGISTERED or AVAILABLE assets found"
                            : "Select REGISTERED or AVAILABLE asset"
                      }
                    >
                      {(val: string | null) => {
                        const match = assignableAssets.find(
                          (a) => String(a.id) === val,
                        );
                        if (match) {
                          return `${match.assetTag} — ${match.name} (${match.status})`;
                        }
                        return assetsLoading
                          ? "Loading eligible assets..."
                          : assignableAssets.length === 0
                            ? "No REGISTERED or AVAILABLE assets found"
                            : "Select REGISTERED or AVAILABLE asset";
                      }}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {assignableAssets.length === 0 ? (
                      <SelectItem value="__none__" disabled>
                        No REGISTERED or AVAILABLE assets available
                      </SelectItem>
                    ) : (
                      assignableAssets.map((a) => (
                        <SelectItem key={a.id} value={String(a.id)}>
                          {a.assetTag} — {a.name} ({a.status})
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              </FormField>

              <FormField htmlFor="assign-dept" label="Active Department" required>
                <Select
                  value={selectedDepartmentId}
                  onValueChange={(v) => v && handleDepartmentChange(v)}
                >
                  <SelectTrigger id="assign-dept">
                    <SelectValue placeholder="Select active department">
                      {(val: string | null) => {
                        const match = activeDepartments.find(
                          (d) => String(d.id) === val,
                        );
                        return match
                          ? `${match.code} — ${match.name}`
                          : "Select active department";
                      }}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {activeDepartments.map((d) => (
                      <SelectItem key={d.id} value={String(d.id)}>
                        {d.code} — {d.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>

              <div className="md:col-span-2 space-y-3">
                <FormField
                  htmlFor="assign-custodian"
                  label="Department Custodian"
                  required
                  helperText={
                    selectedDepartmentId
                      ? "Showing only active employees holding the DEPARTMENT_CUSTODIAN role in the selected department."
                      : "Select an active department first to load its eligible custodians."
                  }
                >
                  <Select
                    value={custodianSubjectId}
                    onValueChange={(v) => v && setCustodianSubjectId(v)}
                    disabled={!selectedDepartmentId || deptCustodiansQuery.isLoading}
                  >
                    <SelectTrigger id="assign-custodian">
                      <SelectValue
                        placeholder={
                          !selectedDepartmentId
                            ? "Select an active department first..."
                            : deptCustodiansQuery.isLoading
                              ? "Loading custodians for department..."
                              : deptCustodians.length === 0
                                ? "No active custodians in this department"
                                : "Select responsible custodian"
                        }
                      >
                        {(val: string | null) => {
                          const match = deptCustodians.find(
                            (c) => c.keycloakUserId === val,
                          );
                          if (match) {
                            return `${match.fullName} (${match.employeeCode}) — ${match.activeAssignedAssetCount} active asset(s)`;
                          }
                          if (!selectedDepartmentId) {
                            return "Select an active department first...";
                          }
                          if (deptCustodiansQuery.isLoading) {
                            return "Loading custodians for department...";
                          }
                          return deptCustodians.length === 0
                            ? "No active custodians in this department"
                            : "Select responsible custodian";
                        }}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {deptCustodians.length === 0 ? (
                        <SelectItem value="__none__" disabled>
                          No active custodians associated with this department
                        </SelectItem>
                      ) : (
                        deptCustodians.map((c) => (
                          <SelectItem
                            key={c.keycloakUserId}
                            value={c.keycloakUserId}
                          >
                            {c.fullName} ({c.employeeCode}) —{" "}
                            {c.activeAssignedAssetCount} active asset(s)
                          </SelectItem>
                        ))
                      )}
                    </SelectContent>
                  </Select>
                </FormField>

                {selectedDepartmentId &&
                !deptCustodiansQuery.isLoading &&
                deptCustodians.length === 0 ? (
                  <FeedbackBanner
                    tone="warning"
                    title="No active custodians associated with this department"
                    description="A custodian (DEPARTMENT_CUSTODIAN) must be associated with this active department under System Admin -> User Accounts before issuing an assignment."
                  />
                ) : null}

                {selectedAssetObj ? (
                  <div className="rounded-lg border bg-muted/40 p-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium text-foreground">
                        Category: {selectedAssetObj.categoryName} (
                        {selectedAssetObj.categoryCode})
                      </span>
                      <span className="font-semibold text-primary">
                        Policy:{" "}
                        {selectedCategoryLimit !== null
                          ? `Max ${selectedCategoryLimit} per employee`
                          : "Multiple allowed"}
                      </span>
                    </div>
                  </div>
                ) : null}

                {selectedCustodianObj && custodianSummary ? (
                  <div className="rounded-lg border bg-muted/30 p-3.5 text-xs space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-semibold text-foreground">
                        {selectedCustodianObj.fullName} (
                        {selectedCustodianObj.employeeCode})
                      </p>
                      <span className="text-muted-foreground">
                        Total open assignments: {custodianSummary.totalOpenCount}
                      </span>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-3">
                      <div className="rounded-md border bg-background p-2">
                        <p className="text-muted-foreground">Desktops</p>
                        <p className="font-semibold text-foreground">
                          {groupedCustodianAssets.desktops.length}
                        </p>
                        {groupedCustodianAssets.desktops.length > 0 ? (
                          <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                            {groupedCustodianAssets.desktops
                              .map((a) => a.assetTag)
                              .join(", ")}
                          </p>
                        ) : null}
                      </div>
                      <div className="rounded-md border bg-background p-2">
                        <p className="text-muted-foreground">Laptops</p>
                        <p className="font-semibold text-foreground">
                          {groupedCustodianAssets.laptops.length}
                        </p>
                        {groupedCustodianAssets.laptops.length > 0 ? (
                          <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                            {groupedCustodianAssets.laptops
                              .map((a) => a.assetTag)
                              .join(", ")}
                          </p>
                        ) : null}
                      </div>
                      <div className="rounded-md border bg-background p-2">
                        <p className="text-muted-foreground">Other Equipment</p>
                        <p className="font-semibold text-foreground">
                          {groupedCustodianAssets.other.length}
                        </p>
                        {groupedCustodianAssets.other.length > 0 ? (
                          <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                            {groupedCustodianAssets.other
                              .map((a) => a.assetTag)
                              .join(", ")}
                          </p>
                        ) : null}
                      </div>
                    </div>
                    {custodianSummary.categoryUsage.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {custodianSummary.categoryUsage.map((u) => (
                          <span
                            key={u.categoryId}
                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                              u.limitReached
                                ? "border-destructive/40 bg-destructive/10 text-destructive"
                                : "border-border bg-background text-muted-foreground"
                            }`}
                          >
                            {u.categoryName}: {u.totalOpenCount} /{" "}
                            {u.maxActivePerEmployee ?? "Multiple"}
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ) : null}

                {isLimitReached && selectedAssetObj ? (
                  <div className="space-y-3 rounded-lg border border-destructive/40 bg-destructive/5 p-3.5 text-xs">
                    <div className="flex items-start gap-2 text-destructive">
                      <AlertTriangle
                        className="mt-0.5 size-4 shrink-0"
                        aria-hidden="true"
                      />
                      <div className="space-y-1">
                        <p className="font-semibold">Assignment limit reached</p>
                        <p className="text-foreground/80">
                          You already have {currentCategoryOpenCount} active/pending{" "}
                          {selectedAssetObj.categoryName.toLowerCase()} assignment(s).
                          The default maximum allowed is {selectedCategoryLimit}{" "}
                          {selectedAssetObj.categoryName.toLowerCase()} per employee.
                          An authorized exception is required to assign another{" "}
                          {selectedAssetObj.categoryName.toLowerCase()}.
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {matchingApprovedExceptions.length > 0 ? (
                        <Select
                          value={selectedExceptionId}
                          onValueChange={(v) => setSelectedExceptionId(v ?? "")}
                        >
                          <SelectTrigger className="h-8 w-full bg-background text-xs sm:w-72">
                            <SelectValue placeholder="Select approved exception..." />
                          </SelectTrigger>
                          <SelectContent>
                            {matchingApprovedExceptions.map((ex) => (
                              <SelectItem key={ex.id} value={String(ex.id)}>
                                {ex.exceptionReference} — {ex.assetCategoryName}
                                {ex.assetTag ? ` (${ex.assetTag})` : " (Any)"}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : null}
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setExceptionDialogOpen(true)}
                      >
                        <ShieldPlus className="size-3.5" aria-hidden="true" />
                        <span>Request Exception</span>
                      </Button>
                    </div>
                  </div>
                ) : null}

                {selectedAssetObj && selectedDepartmentObj && selectedCustodianObj ? (
                  <div className="rounded-lg border bg-[#F3F5F8] p-3 text-xs space-y-1.5">
                    <p className="font-semibold text-[#252B35]">
                      Assignment Review Summary (Status upon submit: PENDING_CONFIRMATION)
                    </p>
                    <div className="grid gap-2 sm:grid-cols-3">
                      <div>
                        <p className="text-muted-foreground">Asset</p>
                        <p className="font-medium">
                          {selectedAssetObj.assetTag} — {selectedAssetObj.name}
                        </p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Department</p>
                        <p className="font-medium">
                          {selectedDepartmentObj.code} — {selectedDepartmentObj.name}
                        </p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Responsible Custodian</p>
                        <p className="font-medium">
                          {selectedCustodianObj.fullName} ({selectedCustodianObj.employeeCode})
                        </p>
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>

              <div>
                <Button
                  type="submit"
                  disabled={
                    creating ||
                    assignableAssets.length === 0 ||
                    !selectedDepartmentId ||
                    !custodianSubjectId ||
                    (isLimitReached && !selectedExceptionId)
                  }
                >
                  {creating ? "Creating..." : "Issue Assignment"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">Asset Assignments Register</CardTitle>
          </div>
          <Select
            value={statusFilter}
            onValueChange={(v) => {
              setStatusFilter(v as "ALL" | AssignmentStatus);
              setPage(0);
            }}
          >
            <SelectTrigger className="w-full sm:w-52">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Statuses</SelectItem>
              <SelectItem value="PENDING_CONFIRMATION">PENDING CONFIRMATION</SelectItem>
              <SelectItem value="ACTIVE">ACTIVE</SelectItem>
              <SelectItem value="ENDED">ENDED</SelectItem>
            </SelectContent>
          </Select>
        </CardHeader>
        <CardContent className="space-y-4">
          <DataTable
            columns={columns}
            data={assignmentsQuery.data?.content ?? []}
            rowKey={(row) => String(row.id)}
            isLoading={assignmentsQuery.isLoading}
            errorMessage={
              assignmentsQuery.isError
                ? formatQueryError(assignmentsQuery.error)
                : null
            }
            onRetry={() => void assignmentsQuery.refetch()}
            emptyTitle="No assignments found"
            emptyDescription="Issue an assignment for a registered or available asset above."
          />
          <Pagination
            page={page}
            pageSize={pageSize}
            totalPages={assignmentsQuery.data?.totalPages ?? 0}
            totalElements={assignmentsQuery.data?.totalElements ?? 0}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            itemLabel="assignments"
            isLoading={assignmentsQuery.isFetching}
          />
        </CardContent>
      </Card>

      <Dialog
        open={exceptionDialogOpen}
        onOpenChange={(open) => !open && setExceptionDialogOpen(false)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Request Exception</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-xs">
            <p className="text-muted-foreground">
              Request Authorized Manager approval to assign{" "}
              <span className="font-semibold text-foreground">
                {selectedAssetObj?.assetTag} ({selectedAssetObj?.categoryName})
              </span>{" "}
              to{" "}
              <span className="font-semibold text-foreground">
                {selectedCustodianObj?.fullName}
              </span>
              .
            </p>
            <FormField label="Exception Reason" required>
              <Input
                value={exceptionReason}
                onChange={(e) => setExceptionReason(e.target.value)}
                placeholder="Explain operational need..."
              />
            </FormField>
          </div>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setExceptionDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={requestingException || !exceptionReason.trim()}
              onClick={() => void handleRequestException()}
            >
              {requestingException ? "Submitting..." : "Submit Request"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}