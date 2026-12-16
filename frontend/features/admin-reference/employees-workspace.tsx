"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Ban,
  CheckCircle2,
  Edit3,
  Eye,
  Plus,
  UserPlus,
  Users,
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
import type { Employee } from "@/entities/employee/model/employee.types";
import { useAuth } from "@/features/authentication/hooks/use-auth";
import { hasPermission } from "@/features/authentication/utils/roles";
import { resolveErrorMessage } from "@/features/dashboards/shared/format-error";
import { assetServiceClient } from "@/services/asset-service";
import type { KeycloakActorUser } from "@/services/keycloak-admin/client";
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
  useAssignmentsQuery,
  useDepartmentsQuery,
  useEmployeesQuery,
} from "@/shared/hooks/use-dashboard-queries";
import { useToast } from "@/shared/providers/ToastProvider";

interface ObservedStaffRow {
  subjectId: string;
  departmentCode: string;
  departmentName: string;
  assignmentCount: number;
  activeAssignments: number;
}

export function EmployeesWorkspace() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { notify } = useToast();
  const roles = user?.roles ?? [];
  const canManage = hasPermission(roles, "DEPARTMENT_CATEGORY_MANAGE");
  const canToggleStatus = hasPermission(roles, "DEPARTMENT_CATEGORY_DEACTIVATE");

  const [search, setSearch] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL");
  const [page, setPage] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [selectedEmployeeId, setSelectedEmployeeId] = useState<number | null>(null);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [employeeCode, setEmployeeCode] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [departmentId, setDepartmentId] = useState<string>("NONE");
  const [keycloakUserId, setKeycloakUserId] = useState("");
  const [saving, setSaving] = useState(false);

  const departmentsQuery = useDepartmentsQuery({ page: 0, size: 100 });
  const employeesQuery = useEmployeesQuery({
    departmentId:
      departmentFilter === "ALL" ? undefined : Number(departmentFilter),
    active: statusFilter === "ALL" ? undefined : statusFilter === "ACTIVE",
    query: search.trim() || undefined,
    page,
    size: 15,
  });

  const employeeDetailQuery = useQuery({
    queryKey: ["dashboard", "employee", selectedEmployeeId],
    queryFn: async () =>
      (await assetServiceClient.getEmployee(selectedEmployeeId as number)).data,
    enabled: Boolean(selectedEmployeeId),
  });

  const assignmentsQuery = useAssignmentsQuery({ page: 0, size: 100 });
  const keycloakUsersQuery = useQuery({
    queryKey: ["admin", "keycloak", "users"],
    queryFn: async () => {
      try {
        const res = await fetch("/api/admin/keycloak/users", {
          cache: "no-store",
        });
        if (!res.ok) return [];
        const body = (await res.json()) as { users?: KeycloakActorUser[] };
        return body.users ?? [];
      } catch {
        return [];
      }
    },
  });

  const userById = useMemo(
    () =>
      new Map((keycloakUsersQuery.data ?? []).map((u) => [u.id, u] as const)),
    [keycloakUsersQuery.data],
  );

  const resetForm = () => {
    setEditingEmployee(null);
    setEmployeeCode("");
    setFullName("");
    setEmail("");
    setPhone("");
    setJobTitle("");
    setDepartmentId("NONE");
    setKeycloakUserId("");
  };

  const prefillFromMyAccount = () => {
    if (!user) return;
    if (!editingEmployee && !employeeCode.trim()) {
      const base = (user.username ?? "ADMIN")
        .replace(/[^a-zA-Z0-9]/g, "")
        .toUpperCase()
        .slice(0, 8);
      setEmployeeCode(`EMP-${base || "001"}`);
    }
    setFullName(user.name ?? user.username ?? "");
    setEmail(user.email ?? "");
    setKeycloakUserId(user.id);
    if (!jobTitle.trim()) {
      setJobTitle(user.roles.includes("SYSTEM_ADMIN") ? "System Administrator" : "Staff");
    }
  };

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMsg(null);
    setSaving(true);
    try {
      const parsedDeptId =
        departmentId !== "NONE" ? Number(departmentId) : undefined;
      if (editingEmployee) {
        await assetServiceClient.updateEmployee(editingEmployee.id, {
          fullName: fullName.trim(),
          email: email.trim() || undefined,
          phone: phone.trim() || undefined,
          jobTitle: jobTitle.trim() || undefined,
          departmentId: parsedDeptId,
          keycloakUserId: keycloakUserId.trim() || undefined,
        });
        notify({
          tone: "success",
          title: "Employee updated",
          description: `${editingEmployee.employeeCode} updated successfully.`,
        });
      } else {
        const normalizedCode = employeeCode.trim().toUpperCase();
        await assetServiceClient.createEmployee({
          employeeCode: normalizedCode,
          fullName: fullName.trim(),
          email: email.trim() || undefined,
          phone: phone.trim() || undefined,
          jobTitle: jobTitle.trim() || undefined,
          departmentId: parsedDeptId,
          keycloakUserId: keycloakUserId.trim() || undefined,
        });
        notify({
          tone: "success",
          title: "Employee registered",
          description: `${normalizedCode} added to organization directory.`,
        });
      }
      resetForm();
      await queryClient.invalidateQueries({ queryKey: ["dashboard", "employees"] });
      if (selectedEmployeeId) {
        await queryClient.invalidateQueries({
          queryKey: ["dashboard", "employee", selectedEmployeeId],
        });
      }
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setErrorMsg(msg);
      notify({
        tone: "destructive",
        title: "Employee save failed",
        description: msg,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (emp: Employee) => {
    setErrorMsg(null);
    try {
      if (emp.active) {
        await assetServiceClient.deactivateEmployee(emp.id);
        notify({
          tone: "success",
          title: "Employee deactivated",
          description: `${emp.employeeCode} — ${emp.fullName} marked inactive.`,
        });
      } else {
        await assetServiceClient.activateEmployee(emp.id);
        notify({
          tone: "success",
          title: "Employee activated",
          description: `${emp.employeeCode} — ${emp.fullName} marked active.`,
        });
      }
      await queryClient.invalidateQueries({ queryKey: ["dashboard", "employees"] });
      await queryClient.invalidateQueries({
        queryKey: ["dashboard", "employee", emp.id],
      });
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setErrorMsg(msg);
      notify({
        tone: "destructive",
        title: "Status update failed",
        description: msg,
      });
    }
  };

  const observedCustodians = useMemo<ObservedStaffRow[]>(() => {
    const byKey = new Map<string, ObservedStaffRow>();
    for (const row of assignmentsQuery.data?.content ?? []) {
      const key = `${row.custodianSubjectId}::${row.departmentId}`;
      const existing = byKey.get(key);
      if (existing) {
        existing.assignmentCount += 1;
        if (row.status === "ACTIVE" || row.status === "PENDING_CONFIRMATION") {
          existing.activeAssignments += 1;
        }
      } else {
        byKey.set(key, {
          subjectId: row.custodianSubjectId,
          departmentCode: row.departmentCode,
          departmentName: row.departmentName,
          assignmentCount: 1,
          activeAssignments:
            row.status === "ACTIVE" || row.status === "PENDING_CONFIRMATION"
              ? 1
              : 0,
        });
      }
    }
    return Array.from(byKey.values());
  }, [assignmentsQuery.data]);

  const activeDepartments = (departmentsQuery.data?.content ?? []).filter(
    (d) => d.active,
  );

  const columns: readonly DataTableColumn<Employee>[] = [
    {
      key: "code",
      header: "Code",
      cell: (row) => (
        <span className="font-mono text-xs font-semibold">
          {row.employeeCode}
        </span>
      ),
    },
    {
      key: "name",
      header: "Employee & Role",
      cell: (row) => (
        <div>
          <p className="font-medium">{row.fullName}</p>
          <p className="text-xs text-muted-foreground">
            {[row.jobTitle, row.email].filter(Boolean).join(" · ") || "—"}
          </p>
        </div>
      ),
    },
    {
      key: "department",
      header: "Department",
      cell: (row) => (
        <span className="text-xs">
          {row.departmentCode
            ? `${row.departmentCode} — ${row.departmentName}`
            : "Unassigned"}
        </span>
      ),
    },
    {
      key: "account",
      header: "System Account",
      cell: (row) => {
        if (!row.keycloakUserId) {
          return (
            <span className="text-xs text-muted-foreground">Not linked</span>
          );
        }
        const linkedUser = userById.get(row.keycloakUserId);
        return (
          <StatusBadge
            label={linkedUser ? `@${linkedUser.username}` : "Linked"}
            tone="info"
          />
        );
      },
    },
    {
      key: "status",
      header: "Status",
      cell: (row) => (
        <StatusBadge
          label={row.active ? "ACTIVE" : "INACTIVE"}
          tone={row.active ? "success" : "neutral"}
        />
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
            variant={selectedEmployeeId === row.id ? "default" : "outline"}
            onClick={() => setSelectedEmployeeId(row.id)}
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
                setEditingEmployee(row);
                setEmployeeCode(row.employeeCode);
                setFullName(row.fullName);
                setEmail(row.email ?? "");
                setPhone(row.phone ?? "");
                setJobTitle(row.jobTitle ?? "");
                setDepartmentId(
                  row.departmentId ? String(row.departmentId) : "NONE",
                );
                setKeycloakUserId(row.keycloakUserId ?? "");
              }}
            >
              <Edit3 className="size-3" aria-hidden="true" />
              <span>Edit</span>
            </Button>
          ) : null}
          {canToggleStatus ? (
            <ConfirmationDialog
              title={
                row.active
                  ? `Deactivate employee ${row.employeeCode}?`
                  : `Activate employee ${row.employeeCode}?`
              }
              description={
                row.active
                  ? "Inactive employees remain in historical records and can be reactivated later."
                  : "Restores active employment status for organizational directories."
              }
              confirmLabel={row.active ? "Deactivate" : "Activate"}
              destructive={row.active}
              onConfirm={() => void handleToggleStatus(row)}
              trigger={
                <Button
                  type="button"
                  size="xs"
                  variant={row.active ? "destructive" : "outline"}
                >
                  {row.active ? (
                    <Ban className="size-3" aria-hidden="true" />
                  ) : (
                    <CheckCircle2 className="size-3" aria-hidden="true" />
                  )}
                  <span>{row.active ? "Deactivate" : "Activate"}</span>
                </Button>
              }
            />
          ) : null}
        </div>
      ),
    },
  ];

  const totalPages = employeesQuery.data?.totalPages ?? 1;

  return (
    <div className="space-y-6">
      {errorMsg ? (
        <FeedbackBanner
          tone="destructive"
          title="Employee operation failed"
          description={errorMsg}
        />
      ) : null}

      {canManage ? (
        <Card>
          <CardHeader className="gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <UserPlus className="size-4 text-primary" aria-hidden="true" />
                <span>
                  {editingEmployee
                    ? `Edit Employee (${editingEmployee.employeeCode})`
                    : "Register Employee"}
                </span>
              </CardTitle>
              <CardDescription>
                {editingEmployee
                  ? `PATCH /api/v1/employees/${editingEmployee.id}`
                  : "POST /api/v1/employees — register staff members, link departments, and optionally attach Keycloak subject IDs."}
              </CardDescription>
            </div>
            {!editingEmployee && user ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={prefillFromMyAccount}
              >
                Fill from My Keycloak Account
              </Button>
            ) : null}
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSave} className="grid gap-3 md:grid-cols-3">
              <FormField htmlFor="emp-code" label="Employee Code" required>
                <Input
                  id="emp-code"
                  value={employeeCode}
                  onChange={(e) => setEmployeeCode(e.target.value)}
                  disabled={Boolean(editingEmployee)}
                  maxLength={30}
                  placeholder="EMP-001"
                  required
                />
              </FormField>
              <FormField htmlFor="emp-name" label="Full Name" required>
                <Input
                  id="emp-name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  maxLength={150}
                  placeholder="Abdurehman Seid"
                  required
                />
              </FormField>
              <FormField htmlFor="emp-dept" label="Department">
                <Select
                  value={departmentId}
                  onValueChange={(val) => val && setDepartmentId(val)}
                >
                  <SelectTrigger id="emp-dept">
                    <SelectValue placeholder="Select department" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="NONE">Unassigned</SelectItem>
                    {activeDepartments.map((dept) => (
                      <SelectItem key={dept.id} value={String(dept.id)}>
                        {dept.code} — {dept.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
              <FormField htmlFor="emp-email" label="Email">
                <Input
                  id="emp-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  maxLength={150}
                  placeholder="staff@asseterp.com"
                />
              </FormField>
              <FormField htmlFor="emp-phone" label="Phone">
                <Input
                  id="emp-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  maxLength={40}
                  placeholder="+251-900-000-000"
                />
              </FormField>
              <FormField htmlFor="emp-title" label="Job Title">
                <Input
                  id="emp-title"
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  maxLength={100}
                  placeholder="Department Custodian"
                />
              </FormField>
              <FormField
                htmlFor="emp-keycloak"
                label="Linked User Account (Optional)"
              >
                <Select
                  value={keycloakUserId || "NONE"}
                  onValueChange={(val) =>
                    val && setKeycloakUserId(val === "NONE" ? "" : val)
                  }
                >
                  <SelectTrigger id="emp-keycloak">
                    <SelectValue placeholder="Not linked (optional)" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="NONE">Not linked</SelectItem>
                    {(keycloakUsersQuery.data ?? []).map((u) => {
                      const displayName = [u.firstName, u.lastName]
                        .filter(Boolean)
                        .join(" ");
                      return (
                        <SelectItem key={u.id} value={u.id}>
                          @{u.username}
                          {displayName ? ` — ${displayName}` : ""}
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              </FormField>
              <div className="flex flex-wrap items-end gap-2 md:col-span-2">
                <Button type="submit" disabled={saving}>
                  <Plus className="size-4" aria-hidden="true" />
                  <span>
                    {saving
                      ? "Saving..."
                      : editingEmployee
                        ? "Update Employee"
                        : "Register Employee"}
                  </span>
                </Button>
                {editingEmployee ? (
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
            <CardTitle className="flex items-center gap-2 text-base">
              <Users className="size-4 text-primary" aria-hidden="true" />
              <span>
                Employees Directory ({employeesQuery.data?.totalElements ?? 0})
              </span>
            </CardTitle>
            <CardDescription>
              Registered employee records, department associations, and Keycloak account links (`/api/v1/employees`).
            </CardDescription>
          </div>

          <div className="flex flex-wrap gap-2">
            <Select
              value={statusFilter}
              onValueChange={(val) => {
                if (val) {
                  setStatusFilter(val as "ALL" | "ACTIVE" | "INACTIVE");
                  setPage(0);
                }
              }}
            >
              <SelectTrigger className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Statuses</SelectItem>
                <SelectItem value="ACTIVE">ACTIVE</SelectItem>
                <SelectItem value="INACTIVE">INACTIVE</SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={departmentFilter}
              onValueChange={(val) => {
                if (val) {
                  setDepartmentFilter(val);
                  setPage(0);
                }
              }}
            >
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Filter by department" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Departments</SelectItem>
                {(departmentsQuery.data?.content ?? []).map((dept) => (
                  <SelectItem key={dept.id} value={String(dept.id)}>
                    {dept.code} — {dept.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <SearchInput
              value={search}
              onChange={(val) => {
                setSearch(val);
                setPage(0);
              }}
              placeholder="Search code, name, email..."
              className="w-56"
            />
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <DataTable
            columns={columns}
            data={employeesQuery.data?.content ?? []}
            rowKey={(row) => String(row.id)}
            loading={employeesQuery.isLoading}
            error={
              employeesQuery.isError
                ? resolveErrorMessage(employeesQuery.error)
                : null
            }
            onRetry={() => void employeesQuery.refetch()}
            emptyTitle="No employees registered yet"
            emptyDescription="Use the registration form above (or 'Fill from My Keycloak Account') to add your first employee."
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

      {selectedEmployeeId ? (
        <Card className="border-primary/40">
          <CardHeader>
            <CardTitle className="text-base">
              Employee Details (#{selectedEmployeeId})
            </CardTitle>
            <CardDescription>
              Authoritative staff profile retrieved from `GET /api/v1/employees/{selectedEmployeeId}`.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {employeeDetailQuery.isLoading ? (
              <LoadingState label="Loading employee details..." />
            ) : employeeDetailQuery.data ? (
              <div className="grid gap-3 text-xs sm:grid-cols-3">
                <div className="rounded-lg border p-3">
                  <p className="text-muted-foreground">Employee &amp; Title</p>
                  <p className="mt-1 font-semibold">
                    {employeeDetailQuery.data.employeeCode} —{" "}
                    {employeeDetailQuery.data.fullName}
                  </p>
                  <p className="text-muted-foreground">
                    {employeeDetailQuery.data.jobTitle ?? "No title set"}
                  </p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-muted-foreground">Department &amp; Contact</p>
                  <p className="mt-1 font-semibold">
                    {employeeDetailQuery.data.departmentCode
                      ? `${employeeDetailQuery.data.departmentCode} — ${employeeDetailQuery.data.departmentName}`
                      : "Unassigned"}
                  </p>
                  <p className="text-muted-foreground">
                    {[
                      employeeDetailQuery.data.email,
                      employeeDetailQuery.data.phone,
                    ]
                      .filter(Boolean)
                      .join(" · ") || "No contact info"}
                  </p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-muted-foreground">Account Link &amp; Status</p>
                  <div className="mt-1 flex items-center gap-2">
                    <StatusBadge
                      label={
                        employeeDetailQuery.data.active ? "ACTIVE" : "INACTIVE"
                      }
                      tone={
                        employeeDetailQuery.data.active ? "success" : "neutral"
                      }
                    />
                    <span className="font-mono text-[11px] text-muted-foreground">
                      v{employeeDetailQuery.data.version}
                    </span>
                  </div>
                  <p className="mt-1 break-all font-mono text-[11px] text-muted-foreground">
                    {employeeDetailQuery.data.keycloakUserId ??
                      "No Keycloak link"}
                  </p>
                </div>
              </div>
            ) : (
              <EmptyState
                title="Employee record not found"
                description="Unable to load employee details."
              />
            )}
          </CardContent>
        </Card>
      ) : null}

      {observedCustodians.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Observed Custody Subjects ({observedCustodians.length})
            </CardTitle>
            <CardDescription>
              Keycloak subjects currently holding department asset assignments in `/api/v1/assignments`.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2 sm:grid-cols-2">
            {observedCustodians.map((item) => (
              <div
                key={`${item.subjectId}-${item.departmentCode}`}
                className="flex items-center justify-between gap-2 rounded-lg border p-2.5 text-xs"
              >
                <div>
                  <p className="font-mono font-semibold">{item.subjectId}</p>
                  <p className="text-muted-foreground">
                    {item.departmentCode} — {item.departmentName}
                  </p>
                </div>
                <StatusBadge
                  label={`${item.activeAssignments} open / ${item.assignmentCount} total`}
                  tone={item.activeAssignments > 0 ? "success" : "neutral"}
                />
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
