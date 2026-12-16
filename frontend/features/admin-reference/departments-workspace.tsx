"use client";

import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Ban, Building2, Edit3, Eye, Plus } from "lucide-react";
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
import { hasPermission } from "@/features/authentication/utils/roles";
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
import { WorkflowStatusBadge } from "@/shared/components/workflow/status-helpers";
import {
  useAssignmentsQuery,
  useDepartmentsQuery,
} from "@/shared/hooks/use-dashboard-queries";
import { useToast } from "@/shared/providers/ToastProvider";

export function DepartmentsWorkspace() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { notify } = useToast();
  const roles = user?.roles ?? [];

  const canManage = hasPermission(roles, "DEPARTMENT_CATEGORY_MANAGE");
  const canDeactivate = hasPermission(roles, "DEPARTMENT_CATEGORY_DEACTIVATE");

  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL");
  const [page, setPage] = useState(0);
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
    size: 15,
  });

  const deptDetailQuery = useQuery({
    queryKey: ["dashboard", "department", selectedDeptId],
    queryFn: async () =>
      (await assetServiceClient.listDepartments({ page: 0, size: 100 })).data.content.find(
        (d) => d.id === selectedDeptId,
      ) ?? null,
    enabled: Boolean(selectedDeptId),
  });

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
      await queryClient.invalidateQueries({ queryKey: ["dashboard", "departments"] });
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
        description: `${dept.code} — ${dept.name} marked inactive.`,
      });
      await queryClient.invalidateQueries({ queryKey: ["dashboard", "departments"] });
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setErrorMsg(msg);
      notify({ tone: "destructive", title: "Deactivation failed", description: msg });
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
              description="Deactivating prevents new asset assignments or transfers to this department. Backend does not expose reactivation."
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
        title="Backend Lifecycle Note"
        description="Departments support creation, editing, and deactivation via /api/v1/departments. Re-activation and dedicated employee directory lookups are not exposed by asset-service; department custody subjects are shown under Details via assignments."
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
                ? `PATCH /api/v1/departments/${editingDept.id}`
                : "POST /api/v1/departments — duplicate codes are rejected by asset-service."}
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
              className="w-56"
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

          {totalPages > 1 ? (
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>
                Page {page + 1} of {totalPages}
              </span>
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  disabled={page === 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  disabled={page + 1 >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {selectedDeptId ? (
        <Card className="border-primary/40">
          <CardHeader>
            <CardTitle className="text-base">
              Department Details (#{selectedDeptId})
            </CardTitle>
            <CardDescription>
              Metadata and custodians holding asset assignments in this department (`GET /api/v1/assignments?departmentId={selectedDeptId}`).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {deptDetailQuery.isLoading ? (
              <LoadingState label="Loading department details..." />
            ) : deptDetailQuery.data ? (
              <div className="grid gap-3 text-xs sm:grid-cols-3">
                <div className="rounded-lg border p-3">
                  <p className="text-muted-foreground">Code & Name</p>
                  <p className="mt-1 font-semibold">
                    {deptDetailQuery.data.code} — {deptDetailQuery.data.name}
                  </p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-muted-foreground">Status & Version</p>
                  <div className="mt-1 flex items-center gap-2">
                    <StatusBadge
                      label={deptDetailQuery.data.active ? "ACTIVE" : "INACTIVE"}
                      tone={deptDetailQuery.data.active ? "success" : "neutral"}
                    />
                    <span className="font-mono text-muted-foreground">
                      v{deptDetailQuery.data.version}
                    </span>
                  </div>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-muted-foreground">Created</p>
                  <p className="mt-1">
                    {new Date(deptDetailQuery.data.createdAt).toLocaleString()}
                  </p>
                </div>
              </div>
            ) : (
              <EmptyState
                title="Department record not found"
                description="Unable to load department metadata."
              />
            )}

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Associated Custody Assignments ({deptAssignmentsQuery.data?.totalElements ?? 0})
              </p>
              {deptAssignmentsQuery.isLoading ? (
                <LoadingState label="Loading department custody records..." />
              ) : (deptAssignmentsQuery.data?.content.length ?? 0) === 0 ? (
                <EmptyState
                  title="No assigned custodians in this department"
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
