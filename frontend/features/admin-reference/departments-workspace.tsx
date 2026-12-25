"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { Ban, Building2, CheckCircle2, Edit3, Eye, Plus, Users } from "lucide-react";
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
import type { Department } from "@/entities/department/model/department.types";
import { useAuth } from "@/features/authentication/hooks/use-auth";
import { hasUserPermission } from "@/features/authentication/utils/roles";
import { resolveErrorMessage } from "@/features/dashboards/shared/format-error";
import { assetServiceClient } from "@/services/asset-service";
import {
  DataTable,
  type DataTableColumn,
} from "@/shared/components/data-display/data-table";
import { StatusBadge } from "@/shared/components/data-display/status-badge";
import { EmptyState } from "@/shared/components/feedback/empty-state";
import { FeedbackBanner } from "@/shared/components/feedback/feedback-banner";
import { LoadingState } from "@/shared/components/feedback/loading-state";
import { FormField } from "@/shared/components/forms/form-field";
import { SearchInput } from "@/shared/components/forms/search-input";
import { ConfirmationDialog } from "@/shared/components/overlays/confirmation-dialog";
import {
  Pagination,
  usePagination,
} from "@/shared/components/pagination";
import { WorkflowStatusBadge } from "@/shared/components/workflow/status-helpers";
import {
  useAssignmentsQuery,
  useDepartmentSummaryQuery,
  useDepartmentsQuery,
} from "@/shared/hooks/use-dashboard-queries";
import { useToast } from "@/shared/providers/ToastProvider";

export function DepartmentsWorkspace() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { notify } = useToast();
  const canManage = hasUserPermission(user, "DEPARTMENT_CATEGORY_MANAGE");
  const canDeactivate = hasUserPermission(user, "DEPARTMENT_CATEGORY_DEACTIVATE");

  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL");
  const { page, size: pageSize, setPage, setSize: setPageSize } = usePagination(10);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [selectedDeptId, setSelectedDeptId] = useState<number | null>(null);
  const [editingDept, setEditingDept] = useState<Department | null>(null);
  const [deptCode, setDeptCode] = useState("");
  const [deptName, setDeptName] = useState("");
  const [deptDescription, setDeptDescription] = useState("");
  const [saving, setSaving] = useState(false);

  const departmentsQuery = useDepartmentsQuery({
    query: search.trim() || undefined,
    active:
      activeFilter === "ALL" ? undefined : activeFilter === "ACTIVE",
    page,
    size: pageSize,
  });

  const deptSummaryQuery = useDepartmentSummaryQuery(selectedDeptId);

  const deptAssignmentsQuery = useAssignmentsQuery(
    { departmentId: selectedDeptId ?? undefined, page: 0, size: 25 },
    Boolean(selectedDeptId),
  );

  const resetForm = () => {
    setEditingDept(null);
    setDeptCode("");
    setDeptName("");
    setDeptDescription("");
  };

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMsg(null);
    setSaving(true);
    try {
      if (editingDept) {
        await assetServiceClient.updateDepartment(editingDept.id, {
          name: deptName.trim(),
          description: deptDescription.trim() || undefined,
        });
        notify({
          tone: "success",
          title: "Department updated",
          description: `${editingDept.code} updated successfully.`,
        });
      } else {
        await assetServiceClient.createDepartment({
          code: deptCode.trim().toUpperCase(),
          name: deptName.trim(),
          description: deptDescription.trim() || undefined,
        });
        notify({
          tone: "success",
          title: "Department registered",
          description: `${deptCode.trim().toUpperCase()} added to organization directory.`,
        });
      }
      resetForm();
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["dashboard", "departments"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard", "department"] }),
      ]);
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setErrorMsg(msg);
      notify({ tone: "destructive", title: "Department save failed", description: msg });
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivate = async (dept: Department) => {
    setErrorMsg(null);
    try {
      await assetServiceClient.deactivateDepartment(dept.id);
      notify({
        tone: "success",
        title: "Department deactivated",
        description: `${dept.code} — ${dept.name} marked inactive. Historical records preserved.`,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["dashboard", "departments"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard", "department"] }),
      ]);
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setErrorMsg(msg);
      notify({ tone: "destructive", title: "Deactivation failed", description: msg });
    }
  };

  const handleActivate = async (dept: Department) => {
    setErrorMsg(null);
    try {
      await assetServiceClient.activateDepartment(dept.id);
      notify({
        tone: "success",
        title: "Department activated",
        description: `${dept.code} — ${dept.name} is now active for custodian & asset assignments.`,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["dashboard", "departments"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard", "department"] }),
      ]);
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setErrorMsg(msg);
      notify({ tone: "destructive", title: "Activation failed", description: msg });
    }
  };

  const columns: readonly DataTableColumn<Department>[] = [
    {
      key: "code",
      header: "Code",
      cell: (row) => (
        <span className="font-mono text-xs font-semibold">{row.code}</span>
      ),
    },
    {
      key: "name",
      header: "Department Name & Description",
      cell: (row) => (
        <div>
          <p className="font-medium">{row.name}</p>
          {row.description ? (
            <p className="text-xs text-muted-foreground">{row.description}</p>
          ) : null}
        </div>
      ),
    },
    {
      key: "active",
      header: "Status",
      cell: (row) => (
        <StatusBadge
          label={row.active ? "ACTIVE" : "INACTIVE"}
          tone={row.active ? "success" : "neutral"}
        />
      ),
    },
    {
      key: "updated",
      header: "Updated",
      cell: (row) => (
        <span className="text-xs text-muted-foreground">
          {new Date(row.updatedAt).toLocaleDateString()}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      cell: (row) => (
        <div className="flex flex-wrap gap-1.5">
          <Button
            type="button"
            size="xs"
            variant={selectedDeptId === row.id ? "default" : "outline"}
            onClick={() => setSelectedDeptId(row.id)}
          >
            <Eye className="size-3" aria-hidden="true" />
            <span>Details</span>
          </Button>
          {canManage ? (
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={() => {
                setEditingDept(row);
                setDeptCode(row.code);
                setDeptName(row.name);
                setDeptDescription(row.description ?? "");
              }}
            >
              <Edit3 className="size-3" aria-hidden="true" />
              <span>Edit</span>
            </Button>
          ) : null}
          {canDeactivate && row.active ? (
            <ConfirmationDialog
              title={`Deactivate department ${row.code}?`}
              description="Deactivating prevents new custodians or asset assignments in this department while preserving all historical records."
              confirmLabel="Deactivate"
              destructive
              onConfirm={() => void handleDeactivate(row)}
              trigger={
                <Button type="button" size="xs" variant="destructive">
                  <Ban className="size-3" aria-hidden="true" />
                  <span>Deactivate</span>
                </Button>
              }
            />
          ) : null}
          {canDeactivate && !row.active ? (
            <ConfirmationDialog
              title={`Activate department ${row.code}?`}
              description="Activating allows new custodians and fixed asset assignments to be associated with this department."
              confirmLabel="Activate"
              onConfirm={() => void handleActivate(row)}
              trigger={
                <Button type="button" size="xs" variant="outline">
                  <CheckCircle2 className="size-3 text-emerald-600" aria-hidden="true" />
                  <span>Activate</span>
                </Button>
              }
            />
          ) : null}
        </div>
      ),
    },
  ];

  const totalPages = departmentsQuery.data?.totalPages ?? 1;

  return (
    <div className="space-y-6">
      {errorMsg ? (
        <FeedbackBanner
          tone="destructive"
          title="Department operation failed"
          description={errorMsg}
        />
      ) : null}

      <FeedbackBanner
        tone="info"
        title="Department Governance &amp; Custody Model"
        description="Departments represent organizational units and can contain multiple custodians (`DEPARTMENT_CUSTODIAN`). Deactivating a department prevents new custodian/asset assignments while preserving historical assignments."
      />

      {canManage ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Building2 className="size-4 text-primary" aria-hidden="true" />
              <span>
                {editingDept
                  ? `Edit Department (${editingDept.code})`
                  : "Register New Department"}
              </span>
            </CardTitle>
            <CardDescription>
              {editingDept
                ? `Update details for department ${editingDept.code}.`
                : "Register a new organizational department. Duplicate codes are rejected."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleSave}
              className="grid gap-3 md:grid-cols-3"
            >
              <FormField htmlFor="dept-code" label="Department Code" required>
                <Input
                  id="dept-code"
                  value={deptCode}
                  onChange={(e) => setDeptCode(e.target.value)}
                  disabled={Boolean(editingDept)}
                  maxLength={30}
                  placeholder="IT-OPS"
                  required
                />
              </FormField>
              <FormField htmlFor="dept-name" label="Department Name" required>
                <Input
                  id="dept-name"
                  value={deptName}
                  onChange={(e) => setDeptName(e.target.value)}
                  maxLength={150}
                  placeholder="Information Technology"
                  required
                />
              </FormField>
              <FormField htmlFor="dept-desc" label="Description">
                <Textarea
                  id="dept-desc"
                  value={deptDescription}
                  onChange={(e) => setDeptDescription(e.target.value)}
                  rows={1}
                  placeholder="Optional organizational unit scope"
                />
              </FormField>
              <div className="flex flex-wrap gap-2 md:col-span-3">
                <Button type="submit" disabled={saving}>
                  <Plus className="size-4" aria-hidden="true" />
                  <span>
                    {saving
                      ? "Saving..."
                      : editingDept
                        ? "Update Department"
                        : "Register Department"}
                  </span>
                </Button>
                {editingDept ? (
                  <Button type="button" variant="outline" onClick={resetForm}>
                    Cancel Edit
                  </Button>
                ) : null}
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">
              Departments Directory ({departmentsQuery.data?.totalElements ?? 0})
            </CardTitle>
            <CardDescription>
              Search, filter active/inactive units, inspect details, or manage configuration.
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Select
              value={activeFilter}
              onValueChange={(val) => {
                if (val) {
                  setActiveFilter(val as "ALL" | "ACTIVE" | "INACTIVE");
                  setPage(0);
                }
              }}
            >
              <SelectTrigger className="w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Statuses</SelectItem>
                <SelectItem value="ACTIVE">ACTIVE</SelectItem>
                <SelectItem value="INACTIVE">INACTIVE</SelectItem>
              </SelectContent>
            </Select>
            <SearchInput
              value={search}
              onChange={(val) => {
                setSearch(val);
                setPage(0);
              }}
              placeholder="Search code or name..."
              className="w-full sm:w-56"
            />
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <DataTable
            columns={columns}
            data={departmentsQuery.data?.content ?? []}
            rowKey={(row) => String(row.id)}
            loading={departmentsQuery.isLoading}
            error={
              departmentsQuery.isError
                ? resolveErrorMessage(departmentsQuery.error)
                : null
            }
            onRetry={() => void departmentsQuery.refetch()}
            emptyTitle="No departments found"
            emptyDescription="Register a department above or adjust active filters."
          />

          <Pagination
            page={page}
            pageSize={pageSize}
            totalPages={totalPages}
            totalElements={departmentsQuery.data?.totalElements ?? 0}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            itemLabel="departments"
            isLoading={departmentsQuery.isFetching}
          />
        </CardContent>
      </Card>

      {selectedDeptId ? (
        <Card className="border-primary/40">
          <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-base">
                Department Details (#{selectedDeptId})
              </CardTitle>
              <CardDescription>
                Organizational unit metadata, associated custodians, and department-level asset summaries.
              </CardDescription>
            </div>
            <Link
              href="/admin/users"
              className="inline-flex items-center gap-1.5 rounded-md border bg-background px-3 py-1.5 text-xs font-medium hover:bg-accent"
            >
              <Users className="size-3.5" aria-hidden="true" />
              <span>Manage Custodians &amp; Users</span>
            </Link>
          </CardHeader>
          <CardContent className="space-y-5">
            {deptSummaryQuery.isLoading ? (
              <LoadingState label="Loading department summary and custodians..." />
            ) : deptSummaryQuery.data ? (
              <>
                <div className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-5">
                  <div className="rounded-lg border p-3">
                    <p className="text-muted-foreground">Unit &amp; Status</p>
                    <p className="mt-1 font-semibold">
                      {deptSummaryQuery.data.department.code} —{" "}
                      {deptSummaryQuery.data.department.name}
                    </p>
                    <div className="mt-1.5">
                      <StatusBadge
                        label={
                          deptSummaryQuery.data.department.active
                            ? "ACTIVE"
                            : "INACTIVE"
                        }
                        tone={
                          deptSummaryQuery.data.department.active
                            ? "success"
                            : "neutral"
                        }
                      />
                    </div>
                  </div>
                  <div className="rounded-lg border p-3">
                    <p className="text-muted-foreground">Active Custodians</p>
                    <p className="mt-1 text-xl font-bold text-[#0756A5]">
                      {deptSummaryQuery.data.activeCustodianCount}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {deptSummaryQuery.data.totalEmployeeCount} total employees
                    </p>
                  </div>
                  <div className="rounded-lg border p-3">
                    <p className="text-muted-foreground">Active Assigned Assets</p>
                    <p className="mt-1 text-xl font-bold text-emerald-700">
                      {deptSummaryQuery.data.activeAssignedAssetCount}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Confirmed in custody
                    </p>
                  </div>
                  <div className="rounded-lg border p-3">
                    <p className="text-muted-foreground">Pending Confirmation</p>
                    <p className="mt-1 text-xl font-bold text-[#F58220]">
                      {deptSummaryQuery.data.pendingConfirmationAssetCount}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Awaiting custodian receipt
                    </p>
                  </div>
                  <div className="rounded-lg border p-3">
                    <p className="text-muted-foreground">Assignment History</p>
                    <p className="mt-1 text-xl font-bold text-[#252B35]">
                      {deptSummaryQuery.data.totalAssignmentHistoryCount}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Total cumulative records
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Associated Department Custodians ({deptSummaryQuery.data.custodians.length})
                  </p>
                  {deptSummaryQuery.data.custodians.length === 0 ? (
                    <EmptyState
                      title="No custodians associated with this department"
                      description="Associate existing DEPARTMENT_CUSTODIAN users with this department from User Accounts."
                    />
                  ) : (
                    <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                      {deptSummaryQuery.data.custodians.map((cust) => (
                        <div
                          key={cust.keycloakUserId}
                          className="rounded-lg border bg-card p-3 text-xs space-y-1.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="font-semibold text-[#252B35]">
                                {cust.fullName}
                              </p>
                              <p className="font-mono text-[11px] text-muted-foreground">
                                {cust.employeeCode}
                              </p>
                            </div>
                            <StatusBadge
                              label={cust.active ? "ACTIVE" : "INACTIVE"}
                              tone={cust.active ? "success" : "neutral"}
                            />
                          </div>
                          {cust.email ? (
                            <p className="text-[11px] text-muted-foreground">
                              {cust.email}
                            </p>
                          ) : null}
                          <div className="flex items-center justify-between border-t pt-1.5 text-[11px]">
                            <span>
                              Active assets:{" "}
                              <strong>{cust.activeAssignedAssetCount}</strong>
                            </span>
                            <span>
                              Pending:{" "}
                              <strong>{cust.pendingConfirmationAssetCount}</strong>
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            ) : (
              <EmptyState
                title="Department record not found"
                description="Unable to load department metadata."
              />
            )}

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Department Asset Assignments ({deptAssignmentsQuery.data?.totalElements ?? 0})
              </p>
              {deptAssignmentsQuery.isLoading ? (
                <LoadingState label="Loading department custody records..." />
              ) : (deptAssignmentsQuery.data?.content.length ?? 0) === 0 ? (
                <EmptyState
                  title="No asset assignments in this department"
                  description="No asset assignments have been recorded for this department yet."
                />
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {deptAssignmentsQuery.data?.content.map((a) => (
                    <div
                      key={a.id}
                      className="flex items-center justify-between gap-2 rounded-lg border p-2.5 text-xs"
                    >
                      <div>
                        <p className="font-mono font-semibold">
                          {a.assetTag} — {a.assetName}
                        </p>
                        <p className="font-mono text-[11px] text-muted-foreground">
                          Custodian: {a.custodianSubjectId}
                        </p>
                      </div>
                      <WorkflowStatusBadge status={a.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
