"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, Lock, Pencil, Plus, Shield, Trash2, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type {
  ActorCategory,
  CreateRolePayload,
  RoleSummary,
  UpdateRolePayload,
} from "@/entities/rbac/model/rbac.types";
import { PermissionBadgeList } from "@/features/admin-reference/components/permission-badge";
import { RoleDetailDialog } from "@/features/admin-reference/components/role-detail-dialog";
import { RoleFormDialog } from "@/features/admin-reference/components/role-form-dialog";
import { useAuth } from "@/features/authentication/hooks/use-auth";
import { resolveErrorMessage } from "@/features/dashboards/shared/format-error";
import {
  fetchKeycloakDirectoryUsers,
  rbacServiceClient,
  syncCreateKeycloakRole,
  syncDeleteKeycloakRole,
} from "@/services/rbac-service";
import {
  DataTable,
  type DataTableColumn,
} from "@/shared/components/data-display/data-table";
import { StatusBadge } from "@/shared/components/data-display/status-badge";
import { FeedbackBanner } from "@/shared/components/feedback/feedback-banner";
import { SearchInput } from "@/shared/components/forms/search-input";
import { ConfirmationDialog } from "@/shared/components/overlays/confirmation-dialog";
import {
  Pagination,
  usePagination,
} from "@/shared/components/pagination";
import { APPLICATION_ROLES, ROLE_LABELS } from "@/shared/constants/roles";
import { useToast } from "@/shared/providers/ToastProvider";

export function RoleManagementWorkspace() {
  const queryClient = useQueryClient();
  const { roles: currentUserRoles } = useAuth();
  const { notify } = useToast();

  const [searchQuery, setSearchQuery] = useState("");
  const [actorFilter, setActorFilter] = useState<ActorCategory | "ALL">("ALL");
  const [permissionFilter, setPermissionFilter] = useState<string>("ALL");
  const { page, size: pageSize, setPage, setSize: setPageSize } = usePagination(10);

  const [createOpen, setCreateOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<RoleSummary | null>(null);
  const [viewingRoleId, setViewingRoleId] = useState<number | null>(null);
  const [deleteCandidate, setDeleteCandidate] = useState<RoleSummary | null>(
    null,
  );
  const [deleting, setDeleting] = useState(false);

  const permissionsQuery = useQuery({
    queryKey: ["admin", "rbac", "permissions"],
    queryFn: () => rbacServiceClient.listPermissions(),
  });

  const rolesQuery = useQuery({
    queryKey: [
      "admin",
      "rbac",
      "roles",
      searchQuery,
      actorFilter,
      permissionFilter,
      page,
      pageSize,
    ],
    queryFn: () =>
      rbacServiceClient.searchRoles({
        query: searchQuery.trim() || undefined,
        actorCategory: actorFilter === "ALL" ? undefined : actorFilter,
        permissionCode:
          permissionFilter === "ALL" ? undefined : permissionFilter,
        page,
        size: pageSize,
      }),
  });

  const roleDetailQuery = useQuery({
    queryKey: ["admin", "rbac", "role-detail", viewingRoleId],
    queryFn: () => rbacServiceClient.getRole(viewingRoleId as number),
    enabled: viewingRoleId !== null,
  });

  const keycloakUsersQuery = useQuery({
    queryKey: ["admin", "keycloak", "users"],
    queryFn: () => fetchKeycloakDirectoryUsers(),
  });

  const keycloakCountByRoleName = useMemo(() => {
    const counts = new Map<string, number>();
    for (const u of keycloakUsersQuery.data ?? []) {
      for (const roleName of u.roles) {
        counts.set(roleName, (counts.get(roleName) ?? 0) + 1);
      }
    }
    return counts;
  }, [keycloakUsersQuery.data]);

  const permissionCatalog = permissionsQuery.data ?? [];
  const rolePage = rolesQuery.data;
  const rows = rolePage?.content ?? [];

  const handleCreateRole = async (payload: CreateRolePayload) => {
    const created = await rbacServiceClient.createRole(payload);
    const kcSync = await syncCreateKeycloakRole(
      created.name,
      created.description,
    );
    await queryClient.invalidateQueries({ queryKey: ["admin", "rbac"] });
    notify({
      tone: kcSync.synced ? "success" : "warning",
      title: `Role ${created.name} created`,
      description: kcSync.synced
        ? `Saved with ${created.permissions.length} permission grants and synced to Keycloak.`
        : `Saved in backend with ${created.permissions.length} permissions. ${kcSync.message ?? ""}`,
    });
  };

  const handleUpdateRole = async (
    roleId: number,
    payload: UpdateRolePayload,
  ) => {
    const updated = await rbacServiceClient.updateRole(roleId, payload);
    await queryClient.invalidateQueries({ queryKey: ["admin", "rbac"] });
    notify({
      tone: "success",
      title: `Updated ${updated.name}`,
      description: `${updated.permissions.length} permission grants persisted to backend authorization.`,
    });
  };

  const handleConfirmDelete = async () => {
    if (!deleteCandidate) return;
    setDeleting(true);
    try {
      await rbacServiceClient.deleteRole(deleteCandidate.id);
      const kcDelete = await syncDeleteKeycloakRole(deleteCandidate.name);
      await queryClient.invalidateQueries({ queryKey: ["admin", "rbac"] });
      notify({
        tone: kcDelete.synced ? "success" : "warning",
        title: `Deleted role ${deleteCandidate.name}`,
        description: kcDelete.synced
          ? "Removed from backend and Keycloak realm."
          : `Removed from backend. ${kcDelete.message ?? ""}`,
      });
      setDeleteCandidate(null);
    } catch (err) {
      notify({
        tone: "destructive",
        title: "Cannot delete role",
        description: resolveErrorMessage(err),
      });
    } finally {
      setDeleting(false);
    }
  };

  const columns: readonly DataTableColumn<RoleSummary>[] = [
    {
      key: "name",
      header: "Role Name",
      className: "sm:min-w-44 align-top",
      cell: (row) => {
        const holdsRole = currentUserRoles.includes(row.actorCategory);
        return (
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-xs font-medium text-foreground">
                {row.name}
              </span>
              {row.systemRole ? (
                <Badge
                  variant="outline"
                  className="gap-0.5 text-[10px] font-medium"
                  title="Protected Assetra system role"
                >
                  <Lock className="size-2.5" aria-hidden="true" />
                  System
                </Badge>
              ) : null}
              {!row.active ? (
                <StatusBadge label="INACTIVE" tone="neutral" />
              ) : null}
            </div>
            <p className="text-xs text-muted-foreground">{row.displayName}</p>
            {holdsRole && row.systemRole ? (
              <Badge variant="secondary" className="text-[10px]">
                Assigned Actor Scope
              </Badge>
            ) : null}
          </div>
        );
      },
    },
    {
      key: "actor",
      header: "Actor Category",
      className: "sm:min-w-40 align-top",
      cell: (row) => (
        <div className="space-y-1">
          <Badge variant="outline" className="text-[11px] font-medium">
            {ROLE_LABELS[row.actorCategory]}
          </Badge>
          <p className="font-mono text-[10px] text-muted-foreground">
            {row.actorCategory}
          </p>
        </div>
      ),
    },
    {
      key: "description",
      header: "Description",
      className: "sm:min-w-52 max-w-xs align-top",
      cell: (row) => (
        <p
          title={row.description || undefined}
          className="line-clamp-2 max-w-xs whitespace-normal text-xs leading-relaxed text-muted-foreground"
        >
          {row.description || "—"}
        </p>
      ),
    },
    {
      key: "permissions",
      header: "Permission Grants",
      className: "sm:min-w-64 max-w-md align-top",
      cell: (row) => (
        <PermissionBadgeList
          permissions={row.permissions}
          permissionDetails={row.permissionDetails}
          initialLimit={3}
        />
      ),
    },
    {
      key: "usersAssigned",
      header: "Users Assigned",
      className: "w-32 align-top",
      cell: (row) => {
        const effectiveCount = Math.max(
          row.usersAssignedCount,
          keycloakCountByRoleName.get(row.name) ?? 0,
        );
        return (
          <Link
            href={`/admin/role-assignments?roleId=${row.id}&actor=${row.actorCategory}`}
            className="inline-flex items-center gap-1.5 rounded-md border border-border/70 bg-muted/30 px-2 py-1 text-xs font-medium text-foreground transition-colors hover:border-primary/50 hover:text-primary"
            title="Manage user assignments for this role"
          >
            <Users className="size-3.5 text-muted-foreground" aria-hidden="true" />
            <span>{effectiveCount}</span>
          </Link>
        );
      },
    },
    {
      key: "actions",
      header: "Actions",
      className: "w-36 text-right align-top",
      cell: (row) => {
        const effectiveCount = Math.max(
          row.usersAssignedCount,
          keycloakCountByRoleName.get(row.name) ?? 0,
        );
        const deleteBlockedReason = row.systemRole
          ? "Protected system roles cannot be deleted."
          : effectiveCount > 0
            ? `Unassign all ${effectiveCount} user(s) before deleting this role.`
            : null;

        return (
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setViewingRoleId(row.id)}
              className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
              aria-label={`View ${row.name}`}
            >
              <Eye className="size-3.5" aria-hidden="true" />
              <span>View</span>
            </button>
            <button
              type="button"
              onClick={() => setEditingRole(row)}
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              aria-label={`Edit ${row.name}`}
            >
              <Pencil className="size-3.5" aria-hidden="true" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              disabled={Boolean(deleteBlockedReason)}
              title={deleteBlockedReason ?? `Delete role ${row.name}`}
              onClick={() => setDeleteCandidate(row)}
              className={`inline-flex items-center gap-1 text-xs font-medium ${
                deleteBlockedReason
                  ? "cursor-not-allowed text-muted-foreground/50"
                  : "text-destructive hover:underline"
              }`}
              aria-label={`Delete ${row.name}`}
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
              <span>Delete</span>
            </button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-5">
      {/* Clean Page Header Banner aligned with global Assetra design tokens */}
      <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Shield className="size-4" aria-hidden="true" />
            </span>
            <h1 className="text-xl font-semibold tracking-[-0.02em] text-foreground sm:text-2xl">
              Roles &amp; Permissions
            </h1>
          </div>
          <p className="text-sm text-muted-foreground">
            Manage system roles, actor access, and permission grants.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link href="/admin/role-assignments">
            <Button type="button" variant="outline">
              <Users className="size-4 text-primary" aria-hidden="true" />
              <span>Assign Roles</span>
            </Button>
          </Link>
          <Button type="button" onClick={() => setCreateOpen(true)}>
            <Plus className="size-4" aria-hidden="true" />
            <span>Create Role</span>
          </Button>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-border/90 bg-card p-3 shadow-xs sm:flex-row sm:items-center">
        <SearchInput
          value={searchQuery}
          onChange={(val) => {
            setSearchQuery(val);
            setPage(0);
          }}
          placeholder="Search by role name or description..."
          className="flex-1"
        />

        <Select
          value={actorFilter}
          onValueChange={(val) => {
            if (val) {
              setActorFilter(val as ActorCategory | "ALL");
              setPage(0);
            }
          }}
        >
          <SelectTrigger
            aria-label="Filter by Actor Category"
            className="w-full sm:w-56"
          >
            <SelectValue placeholder="All Actor Categories" />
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

        <Select
          value={permissionFilter}
          onValueChange={(val) => {
            if (val) {
              setPermissionFilter(val);
              setPage(0);
            }
          }}
        >
          <SelectTrigger
            aria-label="Filter by Permission"
            className="w-full sm:w-64"
          >
            <SelectValue placeholder="All Permissions" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Permission Grants</SelectItem>
            {permissionCatalog.map((perm) => (
              <SelectItem key={perm.code} value={perm.code}>
                {perm.code} — {perm.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {rolesQuery.isError ? (
        <FeedbackBanner
          tone="destructive"
          title="Unable to load Roles & Permissions"
          description={resolveErrorMessage(rolesQuery.error)}
        />
      ) : null}

      <DataTable
        columns={columns}
        data={rows}
        rowKey={(row) => row.id}
        loading={rolesQuery.isLoading}
        error={rolesQuery.isError ? resolveErrorMessage(rolesQuery.error) : null}
        onRetry={() => void rolesQuery.refetch()}
        emptyTitle="No matching roles found"
        emptyDescription="Adjust your role name, actor category, or permission filter, or create a new custom role."
        caption="Assetra Roles and Permission Grants"
      />

      <Pagination
        page={rolePage?.page ?? page}
        pageSize={pageSize}
        totalPages={rolePage?.totalPages ?? 0}
        totalElements={rolePage?.totalElements ?? 0}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
        itemLabel="roles"
        isLoading={rolesQuery.isFetching}
      />

      {/* Create Role Dialog */}
      <RoleFormDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        mode="create"
        initialRole={null}
        permissionCatalog={permissionCatalog}
        onCreate={handleCreateRole}
        onUpdate={handleUpdateRole}
      />

      {/* Edit Role Dialog */}
      <RoleFormDialog
        open={editingRole !== null}
        onOpenChange={(open) => {
          if (!open) setEditingRole(null);
        }}
        mode="edit"
        initialRole={editingRole}
        permissionCatalog={permissionCatalog}
        onCreate={handleCreateRole}
        onUpdate={handleUpdateRole}
      />

      {/* View Role Details Dialog */}
      <RoleDetailDialog
        open={viewingRoleId !== null}
        onOpenChange={(open) => {
          if (!open) setViewingRoleId(null);
        }}
        roleDetail={roleDetailQuery.data ?? null}
        loading={roleDetailQuery.isLoading}
        onEditRequested={() => {
          const found = rows.find((r) => r.id === viewingRoleId);
          if (found) setEditingRole(found);
        }}
      />

      {/* Delete Confirmation Dialog */}
      <ConfirmationDialog
        open={deleteCandidate !== null}
        onOpenChange={(open) => {
          if (!open && !deleting) setDeleteCandidate(null);
        }}
        title={`Delete custom role ${deleteCandidate?.name ?? ""}?`}
        description="This permanently deletes the custom role from Assetra and removes the unassigned Keycloak realm role. Users with this role assigned must be unassigned first."
        confirmLabel={deleting ? "Deleting..." : "Delete Role"}
        destructive
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
