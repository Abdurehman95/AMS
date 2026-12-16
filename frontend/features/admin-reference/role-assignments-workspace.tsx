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
import type { AuditLog } from "@/entities/reporting/model/reporting.types";
import { useAuth } from "@/features/authentication/hooks/use-auth";
import {
  formatTimestamp,
  resolveErrorMessage,
} from "@/features/dashboards/shared/format-error";
import { reportingServiceClient } from "@/services/reporting-service";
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
import { ConfirmationDialog } from "@/shared/components/overlays/confirmation-dialog";
import { WorkflowStatusBadge } from "@/shared/components/workflow/status-helpers";
import { ROLE_PERMISSIONS } from "@/shared/constants/permissions";
import {
  APPLICATION_ROLES,
  ROLE_LABELS,
  type ApplicationRole,
} from "@/shared/constants/roles";
import { useToast } from "@/shared/providers/ToastProvider";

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

export function RoleAssignmentsWorkspace({
  initialUserId = "",
}: {
  initialUserId?: string;
}) {
  const queryClient = useQueryClient();
  const { user, roles, refreshSession } = useAuth();
  const { notify } = useToast();

  const [selectedUserId, setSelectedUserId] = useState<string>(
    initialUserId || user?.id || "",
  );
  const [draftRoles, setDraftRoles] = useState<ApplicationRole[] | null>(null);
  const [savingRoles, setSavingRoles] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const [subjectInput, setSubjectInput] = useState(
    initialUserId || user?.id || "",
  );
  const [activeSubject, setActiveSubject] = useState(
    initialUserId || user?.id || "",
  );
  const [refreshingSession, setRefreshingSession] = useState(false);

  const usersQuery = useQuery({
    queryKey: ["admin", "keycloak", "users"],
    queryFn: fetchKeycloakUsers,
  });

  const userActivityQuery = useQuery({
    queryKey: ["admin", "user-role-audit", activeSubject],
    queryFn: async () =>
      (
        await reportingServiceClient.getUserAuditActivity(activeSubject, {
          page: 0,
          size: 20,
        })
      ).data,
    enabled: activeSubject.trim().length > 0,
  });

  const users = useMemo(() => usersQuery.data ?? [], [usersQuery.data]);
  const selectedUser = useMemo(
    () =>
      users.find((u) => u.id === selectedUserId) ??
      users.find((u) => u.id === user?.id) ??
      users[0] ??
      null,
    [selectedUserId, user?.id, users],
  );

  const effectiveDraftRoles = useMemo<ApplicationRole[]>(() => {
    if (draftRoles !== null) {
      return draftRoles;
    }
    return selectedUser?.roles ?? [];
  }, [draftRoles, selectedUser]);

  const handleSelectUser = (nextId: string) => {
    setSelectedUserId(nextId);
    setDraftRoles(null);
    setActionError(null);
    setSubjectInput(nextId);
    setActiveSubject(nextId);
  };

  const toggleRole = (role: ApplicationRole) => {
    setActionError(null);
    const current = effectiveDraftRoles;
    if (current.includes(role)) {
      setDraftRoles(current.filter((r) => r !== role));
    } else {
      setDraftRoles([...current, role]);
    }
  };

  const hasChanges = useMemo(() => {
    if (!selectedUser || draftRoles === null) return false;
    const before = new Set(selectedUser.roles);
    const after = new Set(draftRoles);
    if (before.size !== after.size) return true;
    for (const r of before) {
      if (!after.has(r)) return true;
    }
    return false;
  }, [draftRoles, selectedUser]);

  const isRemovingSystemAdmin = Boolean(
    selectedUser?.roles.includes("SYSTEM_ADMIN") &&
      !effectiveDraftRoles.includes("SYSTEM_ADMIN"),
  );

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

      setDraftRoles(null);
      await queryClient.invalidateQueries({
        queryKey: ["admin", "keycloak", "users"],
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

  const effectivePermissions = Array.from(
    new Set(roles.flatMap((role) => ROLE_PERMISSIONS[role])),
  );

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
              <span>Assign or Remove Actor Roles (`asset-erp` Realm)</span>
            </CardTitle>
            <CardDescription>
              Manage authoritative Keycloak realm role mappings for any user account. Changes take effect immediately and protect the last active `SYSTEM_ADMIN`.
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
          ) : selectedUser ? (
            <>
              <div className="grid gap-4 md:grid-cols-2">
                <FormField
                  htmlFor="ra-user-select"
                  label="Select Target Actor Account"
                >
                  <Select
                    value={selectedUser.id}
                    onValueChange={(val) => val && handleSelectUser(val)}
                  >
                    <SelectTrigger id="ra-user-select">
                      <SelectValue placeholder="Choose user account" />
                    </SelectTrigger>
                    <SelectContent>
                      {users.map((u) => (
                        <SelectItem key={u.id} value={u.id}>
                          @{u.username}
                          {u.firstName || u.lastName
                            ? ` — ${[u.firstName, u.lastName].filter(Boolean).join(" ")}`
                            : ""}
                          {u.id === user?.id ? " (You)" : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-xs">
                  <div>
                    <p className="font-semibold">
                      @{selectedUser.username}{" "}
                      {selectedUser.email ? `(${selectedUser.email})` : ""}
                    </p>
                    <p className="font-mono text-[11px] text-muted-foreground">
                      {selectedUser.id}
                    </p>
                  </div>
                  <StatusBadge
                    label={selectedUser.enabled ? "ENABLED" : "DISABLED"}
                    tone={selectedUser.enabled ? "success" : "neutral"}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Asset-ERP Actor Roles ({effectiveDraftRoles.length} selected)
                </p>
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {APPLICATION_ROLES.map((role) => {
                    const checked = effectiveDraftRoles.includes(role);
                    return (
                      <button
                        key={role}
                        type="button"
                        role="checkbox"
                        aria-checked={checked}
                        onClick={() => toggleRole(role)}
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
                        <div className="min-w-0">
                          <p className="text-xs font-semibold">
                            {ROLE_LABELS[role]}
                          </p>
                          <p className="font-mono text-[11px] text-muted-foreground">
                            {role}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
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
                      <Button type="button" disabled={!hasChanges || savingRoles}>
                        <ShieldAlert className="size-4" aria-hidden="true" />
                        <span>
                          {savingRoles ? "Saving Roles..." : "Save Role Assignments"}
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
                      {savingRoles ? "Saving Roles..." : "Save Role Assignments"}
                    </span>
                  </Button>
                )}
                {hasChanges ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setDraftRoles(null)}
                  >
                    Discard Changes
                  </Button>
                ) : null}
              </div>
            </>
          ) : null}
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
              Authoritative roles decoded from your Keycloak token (`realm_access.roles`).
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
              Assigned Asset-ERP Roles ({roles.length})
            </p>
            <div className="flex flex-wrap gap-1.5">
              {roles.map((r) => (
                <Badge key={r} variant="default" className="font-mono text-[10px]">
                  {r} · {ROLE_LABELS[r]}
                </Badge>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-1.5 font-medium text-foreground">
              Derived UI &amp; API Permissions ({effectivePermissions.length})
            </p>
            <div className="flex flex-wrap gap-1">
              {effectivePermissions.map((p) => (
                <Badge key={p} variant="secondary" className="font-mono text-[10px]">
                  {p}
                </Badge>
              ))}
            </div>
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
          <form onSubmit={handleLookup} className="flex flex-wrap items-end gap-3">
            <FormField
              htmlFor="ra-user-sub"
              label="User Account"
              className="min-w-64 flex-1"
            >
              {users.length > 0 ? (
                <Select
                  value={subjectInput}
                  onValueChange={(val) => {
                    if (val) {
                      setSubjectInput(val);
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
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
