"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { ClipboardList, UserMinus } from "lucide-react";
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
import { SubjectIdInput } from "@/shared/components/forms/subject-id-input";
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
  const observedCustodians = (assignmentsQuery.data?.content ?? []).map(
    (a) => a.custodianSubjectId,
  );

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedAssetId || !selectedDepartmentId || !custodianSubjectId.trim()) {
      setErrorMsg("Select an asset, active department, and custodian Keycloak ID.");
      return;
    }
    setErrorMsg(null);
    setCreating(true);
    try {
      const res = await assetServiceClient.createAssignment({
        assetId: Number(selectedAssetId),
        departmentId: Number(selectedDepartmentId),
        custodianSubjectId: custodianSubjectId.trim(),
      });
      setLatestAssignment(res.data);
      setSelectedAssetId("");
      setCustodianSubjectId("");
      notify({
        tone: "success",
        title: "Assignment created (PENDING_CONFIRMATION)",
        description: `${res.data.assetTag} assigned to ${res.data.departmentCode}. Awaiting custodian receipt confirmation.`,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["dashboard", "assignments"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard", "assets"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard", "asset"] }),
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
          <p className="font-mono text-xs font-semibold">{row.assetTag}</p>
          <p className="text-xs text-muted-foreground">{row.assetName}</p>
        </div>
      ),
    },
    {
      key: "dept",
      header: "Department & Custodian",
      cell: (row) => (
        <div className="text-xs">
          <p className="font-medium">
            {row.departmentCode} — {row.departmentName}
          </p>
          <p className="font-mono text-[11px] text-muted-foreground">
            Custodian: {row.custodianSubjectId}
          </p>
        </div>
      ),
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
              ? "Department Custodian must sign in and confirm receipt via POST /api/v1/assignments/{id}/confirmation."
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
            <CardDescription>
              Eligible assets in `REGISTERED` or `AVAILABLE` status transition to `ASSIGNED` pending custodian receipt confirmation.
            </CardDescription>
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
                  onValueChange={(v) => v && setSelectedAssetId(v)}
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
                    />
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
                  onValueChange={(v) => v && setSelectedDepartmentId(v)}
                >
                  <SelectTrigger id="assign-dept">
                    <SelectValue placeholder="Select active department" />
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

              <div className="md:col-span-2">
                <SubjectIdInput
                  id="assign-custodian"
                  label="Assigned Custodian"
                  value={custodianSubjectId}
                  onChange={setCustodianSubjectId}
                  knownSubjects={observedCustodians}
                />
              </div>

              <div>
                <Button type="submit" disabled={creating || assignableAssets.length === 0}>
                  {creating ? "Creating Assignment..." : "Issue Assignment"}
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
            <CardDescription>
              Inspect assignment handoffs (`PENDING_CONFIRMATION`, `ACTIVE`, `ENDED`).
            </CardDescription>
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
    </div>
  );
}