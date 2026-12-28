"use client";

import Link from "next/link";
import { Lock, Shield, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { RoleDetail } from "@/entities/rbac/model/rbac.types";
import {
  PermissionActionBadge,
  PermissionBadge,
} from "@/features/admin-reference/components/permission-badge";
import {
  MODULE_LABELS,
  MODULE_ORDER,
} from "@/features/admin-reference/components/permission-selector";
import { LoadingState } from "@/shared/components/feedback/loading-state";
import { StatusBadge } from "@/shared/components/data-display/status-badge";
import { ROLE_LABELS } from "@/shared/constants/roles";

export function RoleDetailDialog({
  open,
  onOpenChange,
  roleDetail,
  loading,
  onEditRequested,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  roleDetail: RoleDetail | null;
  loading: boolean;
  onEditRequested?: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[88vh] flex-col gap-4 overflow-hidden p-0 sm:max-w-2xl">
        <DialogHeader className="border-b border-border/60 px-4 py-3.5 pr-10 sm:px-6 sm:py-4">
          <DialogTitle className="flex items-center gap-2 text-lg">
            <Shield className="size-5 text-primary" aria-hidden="true" />
            <span>{roleDetail?.displayName ?? "Role Details"}</span>
            {roleDetail?.systemRole ? (
              <Badge variant="outline" className="gap-1 text-[10px]">
                <Lock className="size-2.5" aria-hidden="true" />
                System Role
              </Badge>
            ) : null}
          </DialogTitle>
          <DialogDescription>
            {roleDetail
              ? `Role identifier ${roleDetail.name} mapped to ${ROLE_LABELS[roleDetail.actorCategory]}.`
              : "Inspect role metadata, assigned users, and module permission grants."}
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 space-y-5 overflow-y-auto px-4 py-2 text-xs sm:px-6">
          {loading || !roleDetail ? (
            <LoadingState label="Loading role details..." />
          ) : (
            <>
              <div className="grid gap-3 rounded-lg border border-border/60 bg-muted/20 p-3 sm:grid-cols-3">
                <div>
                  <p className="text-[10.5px] font-semibold uppercase tracking-[0.07em] text-muted-foreground/85">
                    Role Name
                  </p>
                  <p className="mt-0.5 font-mono text-xs font-medium text-foreground">
                    {roleDetail.name}
                  </p>
                </div>
                <div>
                  <p className="text-[10.5px] font-semibold uppercase tracking-[0.07em] text-muted-foreground/85">
                    Actor Category
                  </p>
                  <p className="mt-0.5 font-medium text-foreground">
                    {ROLE_LABELS[roleDetail.actorCategory]}
                  </p>
                </div>
                <div>
                  <p className="text-[10.5px] font-semibold uppercase tracking-[0.07em] text-muted-foreground/85">
                    Status
                  </p>
                  <div className="mt-0.5">
                    <StatusBadge
                      label={roleDetail.active ? "ACTIVE" : "INACTIVE"}
                      tone={roleDetail.active ? "success" : "neutral"}
                    />
                  </div>
                </div>
              </div>

              <div>
                <p className="mb-1 font-semibold text-foreground">Description</p>
                <p className="leading-relaxed text-muted-foreground">
                  {roleDetail.description || "No description provided."}
                </p>
              </div>

              <div>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <p className="flex items-center gap-1.5 font-semibold text-foreground">
                    <Users className="size-3.5 text-primary" aria-hidden="true" />
                    <span>Assigned Users ({roleDetail.assignedUsers.length})</span>
                  </p>
                  <Link
                    href={`/admin/role-assignments?roleId=${roleDetail.id}&actor=${roleDetail.actorCategory}`}
                    className="font-medium text-primary hover:underline"
                  >
                    Assign / Manage Users →
                  </Link>
                </div>
                {roleDetail.assignedUsers.length === 0 ? (
                  <p className="text-muted-foreground">
                    No users assigned via Assetra role assignments table.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {roleDetail.assignedUsers.map((u) => (
                      <Link
                        key={u.keycloakUserId}
                        href={`/admin/role-assignments?userId=${encodeURIComponent(u.keycloakUserId)}`}
                      >
                        <Badge variant="outline" className="font-mono text-[11px]">
                          @{u.username || u.keycloakUserId}
                        </Badge>
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-3">
                <p className="font-semibold text-foreground">
                  Permission Grants ({roleDetail.permissions.length})
                </p>
                {MODULE_ORDER.map((mod) => {
                  const modPerms = roleDetail.permissions.filter(
                    (p) => p.module === mod,
                  );
                  if (modPerms.length === 0) return null;
                  return (
                    <div
                      key={mod}
                      className="rounded-lg border border-border/60 p-3"
                    >
                      <p className="mb-2 text-[10.5px] font-semibold uppercase tracking-[0.07em] text-muted-foreground/85">
                        {MODULE_LABELS[mod]} ({modPerms.length})
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {modPerms.map((p) => (
                          <div
                            key={p.code}
                            className="inline-flex items-center gap-1"
                          >
                            <PermissionBadge
                              code={p.code}
                              critical={p.critical}
                              title={p.description ?? p.name}
                            />
                            <PermissionActionBadge actionType={p.actionType} />
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        <DialogFooter className="border-t border-border/60 px-4 py-3 sm:px-6">
          {roleDetail && onEditRequested ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                onOpenChange(false);
                onEditRequested();
              }}
            >
              Edit Permissions
            </Button>
          ) : null}
          <Button type="button" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

