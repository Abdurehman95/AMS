"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckSquare,
  KeyRound,
  RefreshCw,
  Save,
  Search,
  ShieldAlert,
  Square,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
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
import type {
  ActorCategory,
  RoleSummary,
} from "@/entities/rbac/model/rbac.types";
import type { AuditLog } from "@/entities/reporting/model/reporting.types";
import { PermissionBadgeList } from "@/features/admin-reference/components/permission-badge";
import { useAuth, useAuthorization } from "@/features/authentication/hooks/use-auth";
import {
  formatTimestamp,
  resolveErrorMessage,
} from "@/features/dashboards/shared/format-error";
import type { KeycloakActorUser } from "@/services/keycloak-admin/client";
import {
  fetchKeycloakDirectoryUsers,
  rbacServiceClient,
} from "@/services/rbac-service";
import { reportingServiceClient } from "@/services/reporting-service";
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
import { ROLE_PERMISSIONS } from "@/shared/constants/permissions";
import { APPLICATION_ROLES, ROLE_LABELS } from "@/shared/constants/roles";
import { useToast } from "@/shared/providers/ToastProvider";

export function RoleAssignmentsWorkspace({
  initialUserId = "",
  initialActor = "",
  initialRoleId = "",
}: {
  initialUserId?: string;
  initialActor?: string;
  initialRoleId?: string;
}) {
  const queryClient = useQueryClient();
  const { user, roles, refreshSession } = useAuth();
  const { assignedRoles: myAssignedRoleNames, permissions: myLivePermissions } =
    useAuthorization();
  const { notify } = useToast();

  const [actorFilter, setActorFilter] = useState<ActorCategory | "ALL">(
    APPLICATION_ROLES.includes(initialActor as ActorCategory)
      ? (initialActor as ActorCategory)
      : "ALL",
  );
  const [userSearch, setUserSearch] = useState("");
  const [selectedUserId, setSelectedUserId] = useState<string>(
    initialUserId || user?.id || "",
  );
  const [draftRoleNames, setDraftRoleNames] = useState<string[] | null>(null);
  const [previewRole, setPreviewRole] = useState<RoleSummary | null>(null);
  const [savingRoles, setSavingRoles] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const [subjectInput, setSubjectInput] = useState(
    initialUserId || user?.id || "",
  );
  const [activeSubject, setActiveSubject] = useState(
    initialUserId || user?.id || "",
  );
  const [refreshingSession, setRefreshingSession] = useState(false);
  const activityPagination = usePagination(10);

  const usersQuery = useQuery({
    queryKey: ["admin", "keycloak", "users"],
    queryFn: () => fetchKeycloakDirectoryUsers(),
  });

  const rolesCatalogQuery = useQuery({
    queryKey: ["admin", "rbac", "roles", "assignable"],
    queryFn: () => rbacServiceClient.searchRoles({ active: true, size: 100 }),
  });

  const userActivityQuery = useQuery({
    queryKey: [
      "admin",
      "user-role-audit",
      activeSubject,
      activityPagination.page,
      activityPagination.size,
    ],
    queryFn: async () =>
      (
        await reportingServiceClient.getUserAuditActivity(activeSubject, {
          page: activityPagination.page,
          size: activityPagination.size,
        })
      ).data,
    enabled: activeSubject.trim().length > 0,
  });

  const allRoles = useMemo(
    () => rolesCatalogQuery.data?.content ?? [],
    [rolesCatalogQuery.data],
  );
  const roleByName = useMemo(
    () => new Map(allRoles.map((r) => [r.name, r])),
    [allRoles],
  );

  const visibleRoles = useMemo(() => {
    const base =
      actorFilter === "ALL"
        ? allRoles
        : allRoles.filter((r) => r.actorCategory === actorFilter);
    return base;
  }, [actorFilter, allRoles]);

  const users = useMemo(() => usersQuery.data ?? [], [usersQuery.data]);
  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      const matchesActor =
        actorFilter === "ALL" ||
        u.roles.some(
          (rName) =>
            rName === actorFilter ||
            roleByName.get(rName)?.actorCategory === actorFilter,
        );
      if (!matchesActor && userSearch.trim().length === 0) {
        // When filtering strictly by actor, keep matching actors prioritized unless search specifies user
        return false;
      }
      if (!q) return true;
      return (
        u.username.toLowerCase().includes(q) ||
        (u.email ?? "").toLowerCase().includes(q) ||
        `${u.firstName ?? ""} ${u.lastName ?? ""}`.toLowerCase().includes(q)
      );
    });
  }, [actorFilter, roleByName, userSearch, users]);

  const selectedUser = useMemo(() => {
    const pool = filteredUsers.length > 0 ? filteredUsers : users;
    return (
      pool.find((u) => u.id === selectedUserId) ??
      users.find((u) => u.id === selectedUserId) ??
      pool.find((u) => u.id === user?.id) ??
      pool[0] ??
      null
    );
  }, [filteredUsers, selectedUserId, user?.id, users]);

  const effectiveDraftRoles = useMemo<string[]>(() => {
    if (draftRoleNames !== null) {
      return draftRoleNames;
    }
    return selectedUser?.roles ?? [];
  }, [draftRoleNames, selectedUser]);

  const handleSelectUser = (nextId: string) => {
    setSelectedUserId(nextId);
    setDraftRoleNames(null);
    setActionError(null);
    setSubjectInput(nextId);
    setActiveSubject(nextId);
  };

  const toggleRoleName = (role: RoleSummary) => {
    setActionError(null);
    setPreviewRole(role);
    const current = effectiveDraftRoles;
    if (current.includes(role.name)) {
      setDraftRoleNames(current.filter((r) => r !== role.name));
    } else {
      setDraftRoleNames([...current, role.name]);
    }
  };

  const hasChanges = useMemo(() => {
    if (!selectedUser || draftRoleNames === null) return false;
    const before = new Set(selectedUser.roles);
    const after = new Set(draftRoleNames);
    if (before.size !== after.size) return true;
    for (const r of before) {
      if (!after.has(r)) return true;
    }
    return false;
  }, [draftRoleNames, selectedUser]);

  const isRemovingSystemAdmin = Boolean(
    selectedUser?.roles.includes("SYSTEM_ADMIN") &&
      !effectiveDraftRoles.includes("SYSTEM_ADMIN"),
  );

  const selectedPreviewGrants = useMemo(() => {
    const union = new Set<string>();
    for (const roleName of effectiveDraftRoles) {
      const def = roleByName.get(roleName);
      if (def) {
        for (const p of def.permissions) union.add(p);
      } else if (roleName in ROLE_PERMISSIONS) {
        for (const p of ROLE_PERMISSIONS[roleName as ActorCategory]) {
          union.add(p);
        }
      }
    }
    return Array.from(union);
  }, [effectiveDraftRoles, roleByName]);

  const commitRoleChanges = async () => {
    if (!selectedUser) return;
    setActionError(null);
    setSavingRoles(true);
    try {
      const res = await fetch(
        `/api/admin/keycloak/users/${encodeURIComponent(selectedUser.id)}/roles`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ roles: effectiveDraftRoles }),
        },
      );
      const body = (await res.json()) as {
        user?: KeycloakActorUser;
        detail?: string;
      };
      if (!res.ok) {
        throw new Error(body.detail ?? `Role update failed (${res.status})`);
      }

      // Synchronize with asset-service PostgreSQL assignment table cleanly
      const selectedIds = effectiveDraftRoles
        .map((rName) => roleByName.get(rName)?.id)
        .filter((id): id is number => typeof id === "number");
      if (allRoles.length > 0) {
        await rbacServiceClient.assignUserRoles(selectedUser.id, {
          username: selectedUser.username,
          roleIds: selectedIds,
        });
      }

      setDraftRoleNames(null);
      await queryClient.invalidateQueries({
        queryKey: ["admin", "keycloak", "users"],
      });
      await queryClient.invalidateQueries({
        queryKey: ["admin", "rbac"],
      });

      if (selectedUser.id === user?.id) {
        await refreshSession();
      }

      notify({
        tone: "success",
        title: `Updated roles for @${selectedUser.username}`,
        description: `Assigned (${effectiveDraftRoles.length}): ${effectiveDraftRoles.join(", ") || "None"}`,
      });
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setActionError(msg);
      notify({
        tone: "destructive",
        title: "Role assignment update failed",
        description: msg,
      });
    } finally {
      setSavingRoles(false);
    }
  };

  const handleLookup = (e: FormEvent) => {
    e.preventDefault();
    if (!subjectInput.trim()) return;
    activityPagination.resetPage();
    setActiveSubject(subjectInput.trim());
  };

  const handleRefreshSession = async () => {
    setRefreshingSession(true);
    try {
      await refreshSession();
      notify({
        tone: "success",
        title: "Session claims refreshed",
        description:
          "Re-evaluated Keycloak token claims via Auth.js session endpoint.",
      });
    } catch (err) {
      notify({
        tone: "destructive",
        title: "Session refresh failed",
        description: resolveErrorMessage(err),
      });
    } finally {
      setRefreshingSession(false);
    }
  };

  const effectivePermissions = myLivePermissions
    ? Array.from(myLivePermissions)
    : Array.from(new Set(roles.flatMap((role) => ROLE_PERMISSIONS[role])));

  const initialHighlightedRole = initialRoleId
    ? allRoles.find((r) => String(r.id) === initialRoleId) ?? null
    : null;
  const activeInspectRole = previewRole ?? initialHighlightedRole;

  const columns: readonly DataTableColumn<AuditLog>[] = [
    {
      key: "time",
      header: "Timestamp",
      cell: (row) => (
        <span className="font-mono text-xs text-muted-foreground">
          {formatTimestamp(row.eventTimestamp)}
        </span>
      ),
    },
    {
      key: "service",
      header: "Service",
      cell: (row) => (
        <Badge variant="outline" className="font-mono text-[10px]">
          {row.serviceName}
        </Badge>
      ),
    },
    {
      key: "action",
      header: "Action & Target",
      cell: (row) => (
        <span className="font-mono text-xs">
          {row.action} ({row.entityType} #{row.entityId})
        </span>
      ),
    },
    {
      key: "result",
      header: "Outcome",
      cell: (row) => <WorkflowStatusBadge status={row.result} />,
    },
  ];

  const fallbackActorCards = APPLICATION_ROLES.map((actor) => ({
    id: -1,
    name: actor,
    displayName: ROLE_LABELS[actor],
    actorCategory: actor,
    description: null,
    systemRole: true,
    active: true,
    permissions: [...ROLE_PERMISSIONS[actor]],
    permissionDetails: [],
    usersAssignedCount: 0,
    createdAt: "",
    updatedAt: null,
  })) satisfies RoleSummary[];

  const selectableRoles =
    visibleRoles.length > 0
      ? visibleRoles
      : allRoles.length === 0
        ? actorFilter === "ALL"
          ? fallbackActorCards
          : fallbackActorCards.filter((r) => r.actorCategory === actorFilter)
        : [];

  return (
    <div className="space-y-6">
      {actionError ? (
        <FeedbackBanner
          tone="destructive"
          title="Role assignment error"
          description={actionError}
        />
      ) : null}

      <Card>
        <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Users className="size-4 text-primary" aria-hidden="true" />
              <span>Assign Roles Across the Seven Actors (`asset-erp`)</span>
            </CardTitle>
            <CardDescription>
              Filter by actor category, choose a user, inspect permission grants, and save authoritative role mappings without granting permissions outside the selected role.
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void usersQuery.refetch()}
            disabled={usersQuery.isFetching}
          >
            <RefreshCw
              className={`size-3.5 ${usersQuery.isFetching ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            <span>Reload Users</span>
          </Button>
        </CardHeader>
        <CardContent className="space-y-5">
          {usersQuery.isLoading ? (
            <LoadingState label="Loading Keycloak realm users..." />
          ) : usersQuery.isError ? (
            <FeedbackBanner
              tone="warning"
              title="Keycloak Admin directory unavailable"
              description={resolveErrorMessage(usersQuery.error)}
            />
          ) : users.length === 0 ? (
            <EmptyState
              title="No actor users found"
              description="Create a user account under Access & Security -> User Accounts first."
            />
          ) : (
            <>
              <div className="grid gap-4 md:grid-cols-3">
                <FormField
                  htmlFor="ra-actor-filter"
                  label="1. Actor Category"
                >
                  <Select
                    value={actorFilter}
                    onValueChange={(val) => {
                      if (val) setActorFilter(val as ActorCategory | "ALL");
                    }}
                  >
                    <SelectTrigger id="ra-actor-filter">
                      <SelectValue placeholder="All Seven Actors" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL">All 7 Actor Categories</SelectItem>
                      {APPLICATION_ROLES.map((actor) => (
                        <SelectItem key={actor} value={actor}>
                          {ROLE_LABELS[actor]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>

                <FormField htmlFor="ra-user-search" label="Find User">
                  <SearchInput
                    value={userSearch}
                    onChange={setUserSearch}
                    placeholder="Filter by username or email..."
                  />
                </FormField>

                <FormField
                  htmlFor="ra-user-select"
                  label="2. Select Target User"
                >
                  <Select
                    value={selectedUser?.id ?? ""}
                    onValueChange={(val) => val && handleSelectUser(val)}
                  >
                    <SelectTrigger id="ra-user-select">
                      <SelectValue placeholder="Choose user account" />
                    </SelectTrigger>
                    <SelectContent>
                      {(filteredUsers.length > 0 ? filteredUsers : users).map(
                        (u) => (
                          <SelectItem key={u.id} value={u.id}>
                            @{u.username}
                            {u.firstName || u.lastName
                              ? ` — ${[u.firstName, u.lastName].filter(Boolean).join(" ")}`
                              : ""}
                            {u.id === user?.id ? " (You)" : ""}
                          </SelectItem>
                        ),
                      )}
                    </SelectContent>
                  </Select>
                </FormField>
              </div>

              {selectedUser ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/20 p-3 text-xs">
                    <div>
                      <p className="font-semibold">
                        @{selectedUser.username}{" "}
                        {selectedUser.email ? `(${selectedUser.email})` : ""}
                      </p>
                      <p className="font-mono text-[11px] text-muted-foreground">
                        Current roles:{" "}
                        {selectedUser.roles.length > 0
                          ? selectedUser.roles.join(", ")
                          : "None"}
                      </p>
                    </div>
                    <StatusBadge
                      label={selectedUser.enabled ? "ENABLED" : "DISABLED"}
                      tone={selectedUser.enabled ? "success" : "neutral"}
                    />
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      3. Available Roles ({effectiveDraftRoles.length} selected)
                    </p>
                    {selectableRoles.length === 0 ? (
                      <EmptyState
                        title="No roles match the selected actor category"
                        description="Switch actor filter to ALL or create a custom role for this actor category."
                      />
                    ) : (
                      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                        {selectableRoles.map((role) => {
                          const checked = effectiveDraftRoles.includes(
                            role.name,
                          );
                          return (
                            <button
                              key={role.name}
                              type="button"
                              role="checkbox"
                              aria-checked={checked}
                              onClick={() => toggleRoleName(role)}
                              className={`flex items-start gap-2.5 rounded-lg border p-3 text-left transition-colors ${
                                checked
                                  ? "border-primary bg-primary/5"
                                  : "border-border hover:bg-muted/50"
                              }`}
                            >
                              {checked ? (
                                <CheckSquare
                                  className="mt-0.5 size-4 shrink-0 text-primary"
                                  aria-hidden="true"
                                />
                              ) : (
                                <Square
                                  className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                                  aria-hidden="true"
                                />
                              )}
                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex flex-wrap items-center justify-between gap-1">
                                  <p className="text-xs font-semibold">
                                    {role.displayName}
                                  </p>
                                  <Badge
                                    variant="outline"
                                    className="text-[9px]"
                                  >
                                    {ROLE_LABELS[role.actorCategory]}
                                  </Badge>
                                </div>
                                <p className="font-mono text-[11px] text-muted-foreground">
                                  {role.name} · {role.permissions.length} perms
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Step 4: Review effective permission grants before saving */}
                  <div className="space-y-2 rounded-lg border border-border/70 bg-muted/20 p-3 text-xs">
                    <p className="font-semibold text-foreground">
                      4. Effective Permission Grants Preview ({selectedPreviewGrants.length})
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {activeInspectRole
                        ? `Inspecting role ${activeInspectRole.name} (${ROLE_LABELS[activeInspectRole.actorCategory]}). Users receive strictly the permissions below.`
                        : "Only permissions belonging to the selected role(s) will be authorized by backend endpoints."}
                    </p>
                    <PermissionBadgeList
                      permissions={selectedPreviewGrants}
                      initialLimit={12}
                    />
                  </div>

                  {isRemovingSystemAdmin ? (
                    <FeedbackBanner
                      tone="warning"
                      title="Removing SYSTEM_ADMIN Privilege"
                      description="If this is the last active System Administrator in the realm, the server will reject the change to prevent lockout."
                    />
                  ) : null}

                  <div className="flex flex-wrap items-center gap-2">
                    {isRemovingSystemAdmin ? (
                      <ConfirmationDialog
                        title={`Remove SYSTEM_ADMIN from @${selectedUser.username}?`}
                        description="Removing SYSTEM_ADMIN revokes administrative access to Organization, Security, Master Data, and Health modules. Proceed only if another active SYSTEM_ADMIN remains."
                        confirmLabel="Confirm Role Update"
                        destructive
                        onConfirm={() => void commitRoleChanges()}
                        trigger={
                          <Button
                            type="button"
                            disabled={!hasChanges || savingRoles}
                          >
                            <ShieldAlert
                              className="size-4"
                              aria-hidden="true"
                            />
                            <span>
                              {savingRoles
                                ? "Saving Roles..."
                                : "Save Role Assignments"}
                            </span>
                          </Button>
                        }
                      />
                    ) : (
                      <Button
                        type="button"
                        disabled={!hasChanges || savingRoles}
                        onClick={() => void commitRoleChanges()}
                      >
                        <Save className="size-4" aria-hidden="true" />
                        <span>
                          {savingRoles
                            ? "Saving Roles..."
                            : "Save Role Assignments"}
                        </span>
                      </Button>
                    )}
                    {hasChanges ? (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setDraftRoleNames(null)}
                      >
                        Discard Changes
                      </Button>
                    ) : null}
                  </div>
                </>
              ) : null}
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-3 sm:flex-row">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <KeyRound className="size-4 text-primary" aria-hidden="true" />
              <span>Your Effective Authorization Claims</span>
            </CardTitle>
            <CardDescription>
              Authoritative roles decoded from your Keycloak token (`realm_access.roles`) and backend permission store.
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={refreshingSession}
            onClick={() => void handleRefreshSession()}
          >
            <RefreshCw
              className={`size-3.5 ${refreshingSession ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            <span>Refresh Session Claims</span>
          </Button>
        </CardHeader>
        <CardContent className="space-y-4 text-xs">
          <div>
            <p className="mb-1.5 font-medium text-foreground">
              Assigned Asset-ERP Roles ({myAssignedRoleNames.length})
            </p>
            <div className="flex flex-wrap gap-1.5">
              {myAssignedRoleNames.map((r) => (
                <Badge
                  key={r}
                  variant="default"
                  className="font-mono text-[10px]"
                >
                  {r}
                  {r in ROLE_LABELS
                    ? ` · ${ROLE_LABELS[r as ActorCategory]}`
                    : ""}
                </Badge>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-1.5 font-medium text-foreground">
              Authorized UI &amp; API Permissions ({effectivePermissions.length})
            </p>
            <PermissionBadgeList
              permissions={effectivePermissions}
              initialLimit={14}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Inspect User Observed Activity
          </CardTitle>
          <CardDescription>
            View backend audit actions performed by the selected actor account (`GET /api/v1/audit/users/&#123;userId&#125;`).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form
            onSubmit={handleLookup}
            className="flex flex-wrap items-end gap-3"
          >
            <FormField
              htmlFor="ra-user-sub"
              label="User Account"
              className="w-full min-w-0 flex-1 sm:min-w-64"
            >
              {users.length > 0 ? (
                <Select
                  value={subjectInput}
                  onValueChange={(val) => {
                    if (val) {
                      setSubjectInput(val);
                      activityPagination.resetPage();
                      setActiveSubject(val);
                    }
                  }}
                >
                  <SelectTrigger id="ra-user-sub">
                    <SelectValue placeholder="Select user account" />
                  </SelectTrigger>
                  <SelectContent>
                    {users.map((u) => {
                      const fullName = [u.firstName, u.lastName]
                        .filter(Boolean)
                        .join(" ");
                      return (
                        <SelectItem key={u.id} value={u.id}>
                          @{u.username}
                          {fullName ? ` — ${fullName}` : ""}
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              ) : (
                <Input
                  id="ra-user-sub"
                  value={subjectInput}
                  onChange={(e) => setSubjectInput(e.target.value)}
                  placeholder="Filter by user reference (optional)"
                  className="text-xs"
                />
              )}
            </FormField>
            <Button type="submit">
              <Search className="size-4" aria-hidden="true" />
              <span>Refresh Activity</span>
            </Button>
          </form>

          {activeSubject ? (
            <div className="space-y-3">
              <DataTable
                columns={columns}
                data={userActivityQuery.data?.content ?? []}
                rowKey={(row) => String(row.id)}
                loading={userActivityQuery.isLoading}
                error={
                  userActivityQuery.isError
                    ? resolveErrorMessage(userActivityQuery.error)
                    : null
                }
                onRetry={() => void userActivityQuery.refetch()}
                emptyTitle="No recorded actions for subject"
                emptyDescription={`No audit trail entries matched subject ${activeSubject}.`}
              />
              <Pagination
                page={activityPagination.page}
                pageSize={activityPagination.size}
                totalPages={userActivityQuery.data?.totalPages ?? 0}
                totalElements={userActivityQuery.data?.totalElements ?? 0}
                onPageChange={activityPagination.setPage}
                onPageSizeChange={activityPagination.setSize}
                itemLabel="activity events"
                isLoading={userActivityQuery.isFetching}
              />
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
