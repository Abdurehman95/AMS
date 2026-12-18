"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Ban,
  CheckCircle2,
  CheckSquare,
  Plus,
  ShieldCheck,
  Square,
  UserCog,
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
import { useAuth } from "@/features/authentication/hooks/use-auth";
import { resolveErrorMessage } from "@/features/dashboards/shared/format-error";
import type { KeycloakActorUser } from "@/services/keycloak-admin/client";
import {
  DataTable,
  type DataTableColumn,
} from "@/shared/components/data-display/data-table";
import { StatusBadge } from "@/shared/components/data-display/status-badge";
import { FeedbackBanner } from "@/shared/components/feedback/feedback-banner";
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

export function UserAccountsWorkspace() {
  const queryClient = useQueryClient();
  const { user, roles } = useAuth();
  const { notify } = useToast();

  const [search, setSearch] = useState("");
  const { page, size: pageSize, setPage, setSize: setPageSize } = usePagination(10);
  const [username, setUsername] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [initialRoles, setInitialRoles] = useState<ApplicationRole[]>([
    "DEPARTMENT_CUSTODIAN",
  ]);
  const [creating, setCreating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const usersQuery = useQuery({
    queryKey: ["admin", "keycloak", "users"],
    queryFn: fetchKeycloakUsers,
  });

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (usersQuery.data ?? []).filter(
      (u) =>
        !q ||
        u.username.toLowerCase().includes(q) ||
        (u.email ?? "").toLowerCase().includes(q) ||
        `${u.firstName ?? ""} ${u.lastName ?? ""}`.toLowerCase().includes(q) ||
        u.id.toLowerCase().includes(q),
    );
  }, [search, usersQuery.data]);

  const paginatedUsers = useMemo(
    () => paginateClientItems(filteredUsers, page, pageSize),
    [filteredUsers, page, pageSize],
  );

  const toggleInitialRole = (role: ApplicationRole) => {
    setInitialRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role],
    );
  };

  const handleCreateUser = async (e: FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setErrorMsg("Username and initial password are required.");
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
          enabled: true,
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

      setUsername("");
      setFirstName("");
      setLastName("");
      setEmail("");
      setPassword("");
      notify({
        tone: "success",
        title: `Actor account @${body.user?.username ?? username.trim()} created`,
        description: `Assigned roles: ${initialRoles.join(", ") || "None"}`,
      });
      await queryClient.invalidateQueries({
        queryKey: ["admin", "keycloak", "users"],
      });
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

  const handleToggleEnabled = async (target: KeycloakActorUser) => {
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/admin/keycloak/users/${encodeURIComponent(target.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ enabled: !target.enabled }),
        },
      );
      const body = (await res.json()) as {
        user?: KeycloakActorUser;
        detail?: string;
      };
      if (!res.ok) {
        throw new Error(body.detail ?? `Account update failed (${res.status})`);
      }

      notify({
        tone: "success",
        title: `@${target.username} ${!target.enabled ? "enabled" : "disabled"}`,
        description: "Keycloak account status updated.",
      });
      await queryClient.invalidateQueries({
        queryKey: ["admin", "keycloak", "users"],
      });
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

  const columns: readonly DataTableColumn<KeycloakActorUser>[] = [
    {
      key: "username",
      header: "Account & Name",
      cell: (row) => (
        <div>
          <p className="font-semibold">
            @{row.username}{" "}
            {row.id === user?.id ? (
              <span className="text-[11px] font-normal text-primary">(You)</span>
            ) : null}
          </p>
          <p className="text-xs text-muted-foreground">
            {[row.firstName, row.lastName].filter(Boolean).join(" ") ||
              row.email ||
              "—"}
          </p>
        </div>
      ),
    },
    {
      key: "sub",
      header: "Keycloak Subject (`sub`)",
      cell: (row) => (
        <span className="font-mono text-[11px] text-muted-foreground">
          {row.id}
        </span>
      ),
    },
    {
      key: "roles",
      header: "Assigned Roles",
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
      header: "Status",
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
          <Link
            href={`/admin/role-assignments?userId=${encodeURIComponent(row.id)}`}
            className="text-xs font-medium text-primary hover:underline"
          >
            Manage Roles
          </Link>
          <ConfirmationDialog
            title={
              row.enabled
                ? `Disable account @${row.username}?`
                : `Enable account @${row.username}?`
            }
            description={
              row.enabled
                ? "Disabling revokes Keycloak sign-in access. The server blocks disabling the last active SYSTEM_ADMIN."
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
          <CardDescription>
            Live identity claims extracted securely via Auth.js OIDC session (passwords and tokens are never exposed).
          </CardDescription>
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
            <p className="text-muted-foreground">Keycloak Subject (`sub`)</p>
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
            <span>Provision Actor Account (`asset-erp` Realm)</span>
          </CardTitle>
          <CardDescription>
            Create a Keycloak user account for any operational actor and assign initial Asset-ERP realm roles securely via server BFF.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreateUser} className="grid gap-3 md:grid-cols-3">
            <FormField htmlFor="ua-username" label="Username" required>
              <Input
                id="ua-username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="custodian.it"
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
            <FormField htmlFor="ua-password" label="Initial Password" required>
              <Input
                id="ua-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min 6 characters"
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
              <Button type="submit" disabled={creating}>
                <Plus className="size-4" aria-hidden="true" />
                <span>{creating ? "Creating Account..." : "Create User Account"}</span>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <UserCog className="size-4 text-primary" aria-hidden="true" />
              <span>Keycloak User Accounts ({filteredUsers.length})</span>
            </CardTitle>
            <CardDescription>
              Human actor accounts in realm `asset-erp` with role mappings and status controls.
            </CardDescription>
          </div>
          <SearchInput
            value={search}
            onChange={(value) => {
              setSearch(value);
              setPage(0);
            }}
            placeholder="Search username, email, name..."
            className="w-full sm:w-64"
          />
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
            emptyDescription="Create an actor user above or adjust your search filter."
          />

          <Pagination
            page={paginatedUsers.page}
            pageSize={paginatedUsers.size}
            totalPages={paginatedUsers.totalPages}
            totalElements={paginatedUsers.totalElements}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            itemLabel="user accounts"
            isLoading={usersQuery.isFetching}
          />
        </CardContent>
      </Card>
    </div>
  );
}
