"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Ban,
  Building2,
  CheckCircle2,
  CheckSquare,
  Edit3,
  Plus,
  ShieldCheck,
  Square,
  UserCog,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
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
import type { UserDepartmentSummary } from "@/entities/employee/model/employee.types";
import { useAuth } from "@/features/authentication/hooks/use-auth";
import { resolveErrorMessage } from "@/features/dashboards/shared/format-error";
import { assetServiceClient } from "@/services/asset-service";
import type { KeycloakActorUser } from "@/services/keycloak-admin/client";
import {
  DataTable,
  type DataTableColumn,
} from "@/shared/components/data-display/data-table";
import { StatusBadge } from "@/shared/components/data-display/status-badge";
import { FeedbackBanner } from "@/shared/components/feedback/feedback-banner";
import {
  PASSWORD_MIN_LENGTH,
  PASSWORD_POLICY_HINT,
  validatePasswordPolicy,
} from "@/shared/constants/password-policy";
import { FormField } from "@/shared/components/forms/form-field";
import { SearchInput } from "@/shared/components/forms/search-input";
import { ConfirmationDialog } from "@/shared/components/overlays/confirmation-dialog";
import {
  Pagination,
  paginateClientItems,
  usePagination,
} from "@/shared/components/pagination";
import {
  APPLICATION_ROLES,
  ROLE_LABELS,
  type ApplicationRole,
} from "@/shared/constants/roles";
import {
  useDepartmentsQuery,
  useUserDirectoryQuery,
} from "@/shared/hooks/use-dashboard-queries";
import { useToast } from "@/shared/providers/ToastProvider";

interface MergedUserAccountRow extends KeycloakActorUser {
  employeeCode: string | null;
  departmentId: number | null;
  departmentCode: string | null;
  departmentName: string | null;
  departmentActive: boolean;
  activeAssignedAssetCount: number;
  pendingConfirmationAssetCount: number;
}

async function fetchKeycloakUsers(): Promise<KeycloakActorUser[]> {
  const res = await fetch("/api/admin/keycloak/users", { cache: "no-store" });
  const body = (await res.json()) as {
    users?: KeycloakActorUser[];
    detail?: string;
  };
  if (!res.ok) {
    throw new Error(body.detail ?? `Failed to load Keycloak users (${res.status})`);
  }
  return body.users ?? [];
}

function combineFullName(
  firstName?: string | null,
  lastName?: string | null,
  fallback?: string,
): string {
  const combined = [firstName, lastName]
    .map((p) => p?.trim())
    .filter(Boolean)
    .join(" ");
  return combined || fallback || "";
}

export function UserAccountsWorkspace() {
  const queryClient = useQueryClient();
  const { user, roles, refreshSession } = useAuth();
  const { notify } = useToast();

  const [search, setSearch] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState<string>("ALL");
  const [roleFilter, setRoleFilter] = useState<"ALL" | ApplicationRole>("ALL");
  const { page, size: pageSize, setPage, setSize: setPageSize } = usePagination(10);

  // Create user state
  const [username, setUsername] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [createEnabled, setCreateEnabled] = useState(true);
  const [initialRoles, setInitialRoles] = useState<ApplicationRole[]>([
    "DEPARTMENT_CUSTODIAN",
  ]);
  const [createDepartmentId, setCreateDepartmentId] = useState<string>("");
  const [creating, setCreating] = useState(false);

  // Edit user state
  const [editingUser, setEditingUser] = useState<MergedUserAccountRow | null>(null);
  const [editFirstName, setEditFirstName] = useState("");
  const [editLastName, setEditLastName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editEnabled, setEditEnabled] = useState(true);
  const [editRoles, setEditRoles] = useState<ApplicationRole[]>([]);
  const [editDepartmentId, setEditDepartmentId] = useState<string>("NONE");
  const [editReason, setEditReason] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const usersQuery = useQuery({
    queryKey: ["admin", "keycloak", "users"],
    queryFn: fetchKeycloakUsers,
  });
  const directoryQuery = useUserDirectoryQuery();
  const departmentsQuery = useDepartmentsQuery({ page: 0, size: 100 });

  const allDepartments = useMemo(
    () => departmentsQuery.data?.content ?? [],
    [departmentsQuery.data],
  );
  const activeDepartments = useMemo(
    () => allDepartments.filter((d) => d.active),
    [allDepartments],
  );

  const directoryBySubject = useMemo(() => {
    const map = new Map<string, UserDepartmentSummary>();
    const rows = Array.isArray(directoryQuery.data) ? directoryQuery.data : [];
    for (const row of rows) {
      map.set(row.keycloakUserId, row);
    }
    return map;
  }, [directoryQuery.data]);

  const mergedUsers = useMemo<MergedUserAccountRow[]>(() => {
    return (usersQuery.data ?? []).map((kc) => {
      const dir = directoryBySubject.get(kc.id);
      return {
        ...kc,
        employeeCode: dir?.employeeCode ?? null,
        departmentId: dir?.departmentId ?? null,
        departmentCode: dir?.departmentCode ?? null,
        departmentName: dir?.departmentName ?? null,
        departmentActive: dir?.departmentActive ?? false,
        activeAssignedAssetCount: dir?.activeAssignedAssetCount ?? 0,
        pendingConfirmationAssetCount: dir?.pendingConfirmationAssetCount ?? 0,
      };
    });
  }, [directoryBySubject, usersQuery.data]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return mergedUsers.filter((u) => {
      if (roleFilter !== "ALL" && !u.roles.includes(roleFilter)) {
        return false;
      }
      if (departmentFilter === "UNASSIGNED" && u.departmentId !== null) {
        return false;
      }
      if (
        departmentFilter !== "ALL" &&
        departmentFilter !== "UNASSIGNED" &&
        String(u.departmentId ?? "") !== departmentFilter
      ) {
        return false;
      }
      if (!q) {
        return true;
      }
      return (
        u.username.toLowerCase().includes(q) ||
        (u.email ?? "").toLowerCase().includes(q) ||
        `${u.firstName ?? ""} ${u.lastName ?? ""}`.toLowerCase().includes(q) ||
        (u.employeeCode ?? "").toLowerCase().includes(q) ||
        (u.departmentCode ?? "").toLowerCase().includes(q) ||
        (u.departmentName ?? "").toLowerCase().includes(q) ||
        u.id.toLowerCase().includes(q)
      );
    });
  }, [departmentFilter, mergedUsers, roleFilter, search]);

  const paginatedUsers = useMemo(
    () => paginateClientItems(filteredUsers, page, pageSize),
    [filteredUsers, page, pageSize],
  );

  const createRequiresDepartment = initialRoles.includes("DEPARTMENT_CUSTODIAN");
  const editRequiresDepartment = editRoles.includes("DEPARTMENT_CUSTODIAN");

  const invalidateUserAndOrgQueries = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin", "keycloak", "users"] }),
      queryClient.invalidateQueries({ queryKey: ["dashboard", "users", "directory"] }),
      queryClient.invalidateQueries({ queryKey: ["dashboard", "custodians"] }),
      queryClient.invalidateQueries({ queryKey: ["dashboard", "employees"] }),
      queryClient.invalidateQueries({ queryKey: ["dashboard", "department"] }),
      queryClient.invalidateQueries({ queryKey: ["admin", "rbac"] }),
    ]);
  };

  const toggleInitialRole = (role: ApplicationRole) => {
    setInitialRoles((prev) => {
      const next = prev.includes(role)
        ? prev.filter((r) => r !== role)
        : [...prev, role];
      if (next.includes("DEPARTMENT_CUSTODIAN") && createDepartmentId === "NONE") {
        setCreateDepartmentId("");
      }
      return next;
    });
  };

  const toggleEditRole = (role: ApplicationRole) => {
    setEditRoles((prev) => {
      const next = prev.includes(role)
        ? prev.filter((r) => r !== role)
        : [...prev, role];
      if (next.includes("DEPARTMENT_CUSTODIAN") && editDepartmentId === "NONE") {
        setEditDepartmentId("");
      }
      return next;
    });
  };

  const formatDepartmentLabel = (
    val: string | null | undefined,
    fallbackLabel: string,
  ): string => {
    if (!val) return fallbackLabel;
    if (val === "ALL") return "All Departments";
    if (val === "UNASSIGNED") return "Unassigned";
    if (val === "NONE") return "None (No department)";
    const matched = allDepartments.find((d) => String(d.id) === val);
    if (!matched) return fallbackLabel;
    return matched.active
      ? `${matched.code} — ${matched.name}`
      : `${matched.code} — ${matched.name} (Inactive)`;
  };

  const handleCreateUser = async (e: FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setErrorMsg("Username and initial password are required.");
      return;
    }
    const passwordError = validatePasswordPolicy(password);
    if (passwordError) {
      setErrorMsg(passwordError);
      return;
    }
    const parsedDeptId =
      createDepartmentId && createDepartmentId !== "NONE"
        ? Number(createDepartmentId)
        : null;
    if (createRequiresDepartment && !parsedDeptId) {
      setErrorMsg(
        "Selecting an active department is required when assigning the DEPARTMENT_CUSTODIAN role.",
      );
      return;
    }

    setErrorMsg(null);
    setCreating(true);
    try {
      const res = await fetch("/api/admin/keycloak/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: username.trim(),
          firstName: firstName.trim() || undefined,
          lastName: lastName.trim() || undefined,
          email: email.trim() || undefined,
          password,
          enabled: createEnabled,
          roles: initialRoles,
        }),
      });
      const body = (await res.json()) as {
        user?: KeycloakActorUser;
        detail?: string;
      };
      if (!res.ok) {
        throw new Error(body.detail ?? `User creation failed (${res.status})`);
      }

      if (body.user?.id) {
        try {
          await assetServiceClient.updateUserDepartmentAssociation(body.user.id, {
            departmentId: parsedDeptId,
            username: body.user.username,
            fullName: combineFullName(
              firstName,
              lastName,
              body.user.username,
            ),
            email: email.trim() || undefined,
            enabled: createEnabled,
            roleNames: initialRoles,
            reason: "Initial account provisioning",
          });
        } catch (assocErr) {
          await invalidateUserAndOrgQueries();
          const assocMsg = resolveErrorMessage(assocErr);
          throw new Error(
            `Account @${body.user.username} was created in Keycloak, but department/employee association failed (${assocMsg}). Click Edit in the table below to finish saving.`,
          );
        }
      }

      setUsername("");
      setFirstName("");
      setLastName("");
      setEmail("");
      setPassword("");
      setCreateEnabled(true);
      setCreateDepartmentId("");
      notify({
        tone: "success",
        title: `Actor account @${body.user?.username ?? username.trim()} created`,
        description: `Roles: ${initialRoles.join(", ") || "None"}${parsedDeptId ? " · Department associated" : ""}`,
      });
      await invalidateUserAndOrgQueries();
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setErrorMsg(msg);
      notify({
        tone: "destructive",
        title: "Account provisioning failed",
        description: msg,
      });
    } finally {
      setCreating(false);
    }
  };

  const openEditUser = (row: MergedUserAccountRow) => {
    setErrorMsg(null);
    setEditingUser(row);
    setEditFirstName(row.firstName ?? "");
    setEditLastName(row.lastName ?? "");
    setEditEmail(row.email ?? "");
    setEditEnabled(row.enabled);
    setEditRoles(
      row.roles.filter((r): r is ApplicationRole =>
        (APPLICATION_ROLES as readonly string[]).includes(r),
      ),
    );
    setEditDepartmentId(
      row.departmentId
        ? String(row.departmentId)
        : row.roles.includes("DEPARTMENT_CUSTODIAN")
          ? ""
          : "NONE",
    );
    setEditReason("");
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;

    const parsedDeptId =
      editDepartmentId && editDepartmentId !== "NONE"
        ? Number(editDepartmentId)
        : null;

    if (editRequiresDepartment && !parsedDeptId) {
      setErrorMsg(
        "Selecting an active department is required for users holding the DEPARTMENT_CUSTODIAN role.",
      );
      return;
    }

    if (
      parsedDeptId &&
      !activeDepartments.some((d) => d.id === parsedDeptId)
    ) {
      setErrorMsg(
        "Selected department is inactive. Choose an active department before saving.",
      );
      return;
    }

    setErrorMsg(null);
    setSavingEdit(true);
    try {
      const patchRes = await fetch(
        `/api/admin/keycloak/users/${encodeURIComponent(editingUser.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            firstName: editFirstName.trim(),
            lastName: editLastName.trim(),
            email: editEmail.trim(),
            enabled: editEnabled,
          }),
        },
      );
      const patchBody = (await patchRes.json()) as {
        user?: KeycloakActorUser;
        detail?: string;
      };
      if (!patchRes.ok) {
        throw new Error(
          patchBody.detail ?? `User profile update failed (${patchRes.status})`,
        );
      }

      const roleRes = await fetch(
        `/api/admin/keycloak/users/${encodeURIComponent(editingUser.id)}/roles`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ roles: editRoles }),
        },
      );
      const roleBody = (await roleRes.json()) as {
        user?: KeycloakActorUser;
        detail?: string;
      };
      if (!roleRes.ok) {
        throw new Error(
          roleBody.detail ?? `Role update failed (${roleRes.status})`,
        );
      }

      await assetServiceClient.updateUserDepartmentAssociation(editingUser.id, {
        departmentId: parsedDeptId,
        username: editingUser.username,
        fullName: combineFullName(
          editFirstName,
          editLastName,
          editingUser.username,
        ),
        email: editEmail.trim() || undefined,
        enabled: editEnabled,
        roleNames: editRoles,
        reason:
          editReason.trim() ||
          "Updated user roles and department via User Accounts",
      });

      if (editingUser.id === user?.id) {
        await refreshSession();
      }

      notify({
        tone: "success",
        title: `Updated @${editingUser.username}`,
        description:
          "Account details, roles, and department association saved. Historical asset assignments remain preserved.",
      });
      setEditingUser(null);
      await invalidateUserAndOrgQueries();
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setErrorMsg(msg);
      notify({
        tone: "destructive",
        title: "Account update failed",
        description: msg,
      });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleToggleEnabled = async (target: MergedUserAccountRow) => {
    setErrorMsg(null);
    try {
      const nextEnabled = !target.enabled;
      const res = await fetch(
        `/api/admin/keycloak/users/${encodeURIComponent(target.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ enabled: nextEnabled }),
        },
      );
      const body = (await res.json()) as {
        user?: KeycloakActorUser;
        detail?: string;
      };
      if (!res.ok) {
        throw new Error(body.detail ?? `Account update failed (${res.status})`);
      }

      await assetServiceClient.updateUserDepartmentAssociation(target.id, {
        departmentId: target.departmentId,
        username: target.username,
        fullName: combineFullName(
          target.firstName,
          target.lastName,
          target.username,
        ),
        email: target.email ?? undefined,
        enabled: nextEnabled,
        roleNames: target.roles,
        reason: nextEnabled
          ? "Account re-enabled in User Accounts"
          : "Account disabled in User Accounts",
      });

      notify({
        tone: "success",
        title: `@${target.username} ${nextEnabled ? "enabled" : "disabled"}`,
        description: "Keycloak and Assetra account status updated.",
      });
      await invalidateUserAndOrgQueries();
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setErrorMsg(msg);
      notify({
        tone: "destructive",
        title: "Account update failed",
        description: msg,
      });
    }
  };

  const columns: readonly DataTableColumn<MergedUserAccountRow>[] = [
    {
      key: "id",
      header: "Employee / User ID",
      cell: (row) => (
        <div className="space-y-0.5 text-xs">
          {row.employeeCode ? (
            <p className="font-mono text-xs font-medium text-[#04264A]">
              {row.employeeCode}
            </p>
          ) : null}
          <p className="font-mono text-[11px] text-muted-foreground">
            {row.id}
          </p>
        </div>
      ),
    },
    {
      key: "username",
      header: "Full Name & Username",
      cell: (row) => (
        <div>
          <p className="font-semibold text-[#252B35]">
            {combineFullName(row.firstName, row.lastName, row.username)}{" "}
            {row.id === user?.id ? (
              <span className="text-[11px] font-normal text-primary">(You)</span>
            ) : null}
          </p>
          <p className="text-xs text-muted-foreground">@{row.username}</p>
        </div>
      ),
    },
    {
      key: "email",
      header: "Email",
      cell: (row) => (
        <span className="text-xs text-muted-foreground">
          {row.email ?? "—"}
        </span>
      ),
    },
    {
      key: "department",
      header: "Department",
      cell: (row) => (
        <div className="text-xs">
          {row.departmentCode ? (
            <>
              <p className="font-medium">
                {row.departmentCode} — {row.departmentName}
              </p>
              {!row.departmentActive ? (
                <span className="text-[11px] font-medium text-[#F58220]">
                  Department inactive
                </span>
              ) : row.activeAssignedAssetCount > 0 ? (
                <span className="text-[11px] text-muted-foreground">
                  {row.activeAssignedAssetCount} active asset(s)
                </span>
              ) : null}
            </>
          ) : (
            <span className="text-muted-foreground">
              {row.roles.includes("DEPARTMENT_CUSTODIAN")
                ? "Unassigned (Action needed)"
                : "Not assigned"}
            </span>
          )}
        </div>
      ),
    },
    {
      key: "roles",
      header: "System Role",
      cell: (row) => (
        <div className="flex flex-wrap gap-1">
          {row.roles.length === 0 ? (
            <span className="text-xs text-muted-foreground">None</span>
          ) : (
            row.roles.map((r) => (
              <Badge key={r} variant="secondary" className="font-mono text-[10px]">
                {r}
              </Badge>
            ))
          )}
        </div>
      ),
    },
    {
      key: "status",
      header: "Account Status",
      cell: (row) => (
        <StatusBadge
          label={row.enabled ? "ENABLED" : "DISABLED"}
          tone={row.enabled ? "success" : "neutral"}
        />
      ),
    },
    {
      key: "actions",
      header: "Actions",
      cell: (row) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            size="xs"
            variant={editingUser?.id === row.id ? "default" : "outline"}
            onClick={() => openEditUser(row)}
          >
            <Edit3 className="size-3" aria-hidden="true" />
            <span>Edit</span>
          </Button>
          <Link
            href={`/admin/role-assignments?userId=${encodeURIComponent(row.id)}`}
            className="text-xs font-medium text-primary hover:underline"
          >
            Roles
          </Link>
          <ConfirmationDialog
            title={
              row.enabled
                ? `Disable account @${row.username}?`
                : `Enable account @${row.username}?`
            }
            description={
              row.enabled
                ? "Disabling revokes Keycloak sign-in access and marks custodian custody eligibility inactive. The server blocks disabling the last active SYSTEM_ADMIN."
                : "Restores Keycloak sign-in access for this account."
            }
            confirmLabel={row.enabled ? "Disable" : "Enable"}
            destructive={row.enabled}
            onConfirm={() => void handleToggleEnabled(row)}
            trigger={
              <Button
                type="button"
                size="xs"
                variant={row.enabled ? "destructive" : "outline"}
              >
                {row.enabled ? (
                  <Ban className="size-3" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="size-3" aria-hidden="true" />
                )}
                <span>{row.enabled ? "Disable" : "Enable"}</span>
              </Button>
            }
          />
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {errorMsg ? (
        <FeedbackBanner
          tone="destructive"
          title="Keycloak user operation failed"
          description={errorMsg}
        />
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="size-4 text-primary" aria-hidden="true" />
            <span>Authenticated Session Identity</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border p-3">
            <p className="text-muted-foreground">Display Name &amp; Username</p>
            <p className="mt-1 font-semibold">
              {user?.name ?? "—"} (@{user?.username ?? "—"})
            </p>
          </div>
          <div className="rounded-lg border p-3">
            <p className="text-muted-foreground">Email</p>
            <p className="mt-1 font-medium">{user?.email ?? "Not provided"}</p>
          </div>
          <div className="rounded-lg border p-3">
            <p className="text-muted-foreground">Keycloak Subject</p>
            <p className="mt-1 break-all font-mono font-medium">
              {user?.id ?? "—"}
            </p>
          </div>
          <div className="rounded-lg border p-3">
            <p className="text-muted-foreground">Effective Realm Roles</p>
            <div className="mt-1 flex flex-wrap gap-1">
              {roles.map((r) => (
                <Badge key={r} variant="secondary" className="text-[10px]">
                  {ROLE_LABELS[r]}
                </Badge>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Plus className="size-4 text-primary" aria-hidden="true" />
            <span>Provision Actor Account</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreateUser} className="grid gap-3 md:grid-cols-3">
            <FormField
              htmlFor="ua-emp-code"
              label="Employee ID (System Generated)"
            >
              <Input
                id="ua-emp-code"
                value="Auto-generated (EMP-XXXX)"
                readOnly
                disabled
                aria-readonly="true"
                className="bg-muted font-mono text-muted-foreground"
              />
            </FormField>
            <FormField htmlFor="ua-username" label="Username" required>
              <Input
                id="ua-username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="custodian.cs"
                required
              />
            </FormField>
            <FormField htmlFor="ua-email" label="Email">
              <Input
                id="ua-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="custodian@asseterp.com"
              />
            </FormField>
            <FormField
              htmlFor="ua-password"
              label="Initial Password"
              hint={PASSWORD_POLICY_HINT}
              required
            >
              <Input
                id="ua-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min 8 characters"
                minLength={PASSWORD_MIN_LENGTH}
                required
              />
            </FormField>
            <FormField htmlFor="ua-first" label="First Name">
              <Input
                id="ua-first"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="First name"
              />
            </FormField>
            <FormField htmlFor="ua-last" label="Last Name">
              <Input
                id="ua-last"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="Last name"
              />
            </FormField>
            <FormField htmlFor="ua-status" label="Status">
              <Select
                value={createEnabled ? "ENABLED" : "DISABLED"}
                onValueChange={(val) =>
                  val && setCreateEnabled(val === "ENABLED")
                }
              >
                <SelectTrigger id="ua-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ENABLED">ENABLED</SelectItem>
                  <SelectItem value="DISABLED">DISABLED</SelectItem>
                </SelectContent>
              </Select>
            </FormField>
            <FormField
              htmlFor="ua-department"
              label="Department"
              className="md:col-span-2"
              required={createRequiresDepartment}
              helperText={
                createRequiresDepartment
                  ? "Required: custodians must belong to an active department."
                  : "Optional for non-custodian roles."
              }
            >
              <Select
                value={createDepartmentId || (createRequiresDepartment ? "" : "NONE")}
                onValueChange={(val) => val && setCreateDepartmentId(val)}
              >
                <SelectTrigger id="ua-department">
                  <SelectValue
                    placeholder={
                      createRequiresDepartment
                        ? "Select active department (required)"
                        : "Select department (optional)"
                    }
                  >
                    {(val: string | null) =>
                      formatDepartmentLabel(
                        val,
                        createRequiresDepartment
                          ? "Select active department (required)"
                          : "Select department (optional)",
                      )
                    }
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {!createRequiresDepartment ? (
                    <SelectItem value="NONE">None (No department)</SelectItem>
                  ) : null}
                  {activeDepartments.map((dept) => (
                    <SelectItem key={dept.id} value={String(dept.id)}>
                      {dept.code} — {dept.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
            <div className="md:col-span-3">
              <p className="mb-2 text-xs font-medium">Initial Actor Roles</p>
              <div className="flex flex-wrap gap-2">
                {APPLICATION_ROLES.map((r) => {
                  const selected = initialRoles.includes(r);
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() => toggleInitialRole(r)}
                      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs ${
                        selected
                          ? "border-primary bg-primary/10 font-medium text-primary"
                          : "border-border text-muted-foreground"
                      }`}
                    >
                      {selected ? (
                        <CheckSquare className="size-3.5" aria-hidden="true" />
                      ) : (
                        <Square className="size-3.5" aria-hidden="true" />
                      )}
                      <span>{r}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="md:col-span-3">
              <Button
                type="submit"
                disabled={
                  creating ||
                  (createRequiresDepartment && activeDepartments.length === 0)
                }
              >
                <Plus className="size-4" aria-hidden="true" />
                <span>{creating ? "Creating Account..." : "Create User Account"}</span>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {editingUser ? (
        <Card className="border-primary/40">
          <CardHeader className="flex flex-row items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Building2 className="size-4 text-[#04264A]" aria-hidden="true" />
                <span>
                  Edit User Account · @{editingUser.username}
                </span>
              </CardTitle>
            </div>
            <Button
              type="button"
              size="xs"
              variant="ghost"
              onClick={() => setEditingUser(null)}
              aria-label="Close edit user panel"
            >
              <X className="size-4" aria-hidden="true" />
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {editingUser.departmentId && !editingUser.departmentActive ? (
              <FeedbackBanner
                tone="warning"
                title="Current department is inactive"
                description={`This user's previous department (${editingUser.departmentCode}) is inactive. Select an active department before saving.`}
              />
            ) : null}

            <form onSubmit={handleSaveEdit} className="grid gap-3 md:grid-cols-3">
              <FormField
                htmlFor="edit-ua-emp-code"
                label="Employee ID (System Generated)"
              >
                <Input
                  id="edit-ua-emp-code"
                  value={editingUser.employeeCode ?? "Auto-generated on save"}
                  readOnly
                  disabled
                  aria-readonly="true"
                  className="bg-muted font-mono text-muted-foreground"
                />
              </FormField>
              <FormField htmlFor="edit-ua-first" label="First Name">
                <Input
                  id="edit-ua-first"
                  value={editFirstName}
                  onChange={(e) => setEditFirstName(e.target.value)}
                />
              </FormField>
              <FormField htmlFor="edit-ua-last" label="Last Name">
                <Input
                  id="edit-ua-last"
                  value={editLastName}
                  onChange={(e) => setEditLastName(e.target.value)}
                />
              </FormField>
              <FormField htmlFor="edit-ua-email" label="Email">
                <Input
                  id="edit-ua-email"
                  type="email"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                />
              </FormField>
              <FormField htmlFor="edit-ua-status" label="Status">
                <Select
                  value={editEnabled ? "ENABLED" : "DISABLED"}
                  onValueChange={(val) =>
                    val && setEditEnabled(val === "ENABLED")
                  }
                >
                  <SelectTrigger id="edit-ua-status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ENABLED">ENABLED</SelectItem>
                    <SelectItem value="DISABLED">DISABLED</SelectItem>
                  </SelectContent>
                </Select>
              </FormField>
              <FormField
                htmlFor="edit-ua-dept"
                label="Department Association"
                required={editRequiresDepartment}
                helperText={
                  editRequiresDepartment
                    ? "Active department required for DEPARTMENT_CUSTODIAN."
                    : "Optional for non-custodian roles."
                }
              >
                <Select
                  value={editDepartmentId}
                  onValueChange={(val) => val && setEditDepartmentId(val)}
                >
                  <SelectTrigger id="edit-ua-dept">
                    <SelectValue placeholder="Select active department">
                      {(val: string | null) =>
                        formatDepartmentLabel(val, "Select active department")
                      }
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {!editRequiresDepartment ? (
                      <SelectItem value="NONE">None (No department)</SelectItem>
                    ) : null}
                    {editingUser.departmentId && !editingUser.departmentActive ? (
                      <SelectItem value={String(editingUser.departmentId)} disabled>
                        {editingUser.departmentCode} — {editingUser.departmentName} (Inactive)
                      </SelectItem>
                    ) : null}
                    {activeDepartments.map((dept) => (
                      <SelectItem key={dept.id} value={String(dept.id)}>
                        {dept.code} — {dept.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
              <FormField
                htmlFor="edit-ua-reason"
                label="Change Reason"
                className="md:col-span-3"
              >
                <Input
                  id="edit-ua-reason"
                  value={editReason}
                  onChange={(e) => setEditReason(e.target.value)}
                  placeholder="Optional audit note for department or role change"
                />
              </FormField>
              <div className="md:col-span-3">
                <p className="mb-2 text-xs font-medium">Assigned System Roles</p>
                <div className="flex flex-wrap gap-2">
                  {APPLICATION_ROLES.map((r) => {
                    const selected = editRoles.includes(r);
                    return (
                      <button
                        key={r}
                        type="button"
                        onClick={() => toggleEditRole(r)}
                        className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs ${
                          selected
                            ? "border-primary bg-primary/10 font-medium text-primary"
                            : "border-border text-muted-foreground"
                        }`}
                      >
                        {selected ? (
                          <CheckSquare className="size-3.5" aria-hidden="true" />
                        ) : (
                          <Square className="size-3.5" aria-hidden="true" />
                        )}
                        <span>{r}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="flex flex-wrap gap-2 md:col-span-3">
                <Button type="submit" disabled={savingEdit}>
                  <span>{savingEdit ? "Saving..." : "Save Account Changes"}</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditingUser(null)}
                >
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader className="gap-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <UserCog className="size-4 text-primary" aria-hidden="true" />
                <span>Keycloak User Accounts ({filteredUsers.length})</span>
              </CardTitle>
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-3">
            <SearchInput
              value={search}
              onChange={(value) => {
                setSearch(value);
                setPage(0);
              }}
              placeholder="Search username, email, name, code..."
            />
            <Select
              value={departmentFilter}
              onValueChange={(val) => {
                if (val) {
                  setDepartmentFilter(val);
                  setPage(0);
                }
              }}
            >
              <SelectTrigger aria-label="Filter by department">
                <SelectValue placeholder="All Departments">
                  {(val: string | null) =>
                    formatDepartmentLabel(val, "All Departments")
                  }
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Departments</SelectItem>
                <SelectItem value="UNASSIGNED">Unassigned</SelectItem>
                {allDepartments.map((dept) => (
                  <SelectItem key={dept.id} value={String(dept.id)}>
                    {dept.code} — {dept.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={roleFilter}
              onValueChange={(val) => {
                if (val) {
                  setRoleFilter(val as "ALL" | ApplicationRole);
                  setPage(0);
                }
              }}
            >
              <SelectTrigger aria-label="Filter by role">
                <SelectValue placeholder="All Roles">
                  {(val: string | null) =>
                    !val || val === "ALL" ? "All Roles" : val
                  }
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Roles</SelectItem>
                {APPLICATION_ROLES.map((r) => (
                  <SelectItem key={r} value={r}>
                    {r}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <DataTable
            columns={columns}
            data={paginatedUsers.items}
            rowKey={(row) => row.id}
            loading={usersQuery.isLoading}
            error={
              usersQuery.isError ? resolveErrorMessage(usersQuery.error) : null
            }
            onRetry={() => void usersQuery.refetch()}
            emptyTitle="No user accounts found"
            emptyDescription="Create an actor user above or adjust your search, department, or role filter."
          />

          <Pagination
            page={paginatedUsers.page}
            pageSize={paginatedUsers.size}
            totalPages={paginatedUsers.totalPages}
            totalElements={paginatedUsers.totalElements}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            itemLabel="accounts"
            isLoading={usersQuery.isFetching}
          />
        </CardContent>
      </Card>
    </div>
  );
}
