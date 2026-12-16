"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Shield, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useAuth } from "@/features/authentication/hooks/use-auth";
import type { KeycloakActorUser } from "@/services/keycloak-admin/client";
import { FeedbackBanner } from "@/shared/components/feedback/feedback-banner";
import { ROLE_PERMISSIONS } from "@/shared/constants/permissions";
import {
  APPLICATION_ROLES,
  ROLE_DASHBOARD_ROUTES,
  ROLE_LABELS,
  type ApplicationRole,
} from "@/shared/constants/roles";

const ROLE_DESCRIPTIONS: Record<ApplicationRole, string> = {
  SYSTEM_ADMIN:
    "System administrator responsible for departments, employees, users, roles, asset classifications, master data, audit oversight, and service health monitoring.",
  STORE_OFFICER:
    "Store officer responsible for recording purchase and donation intake, verifying received items, and registering spare parts stock.",
  ASSET_OFFICER:
    "Fixed asset officer responsible for qualifying store items, registering fixed assets, issuing custody assignments, processing transfers, and finalizing disposals.",
  DEPARTMENT_CUSTODIAN:
    "Department or asset custodian responsible for confirming assigned asset receipts, inspecting custody items, requesting transfers, and reporting maintenance defects.",
  WORKSHOP_TECHNICIAN:
    "Internal workshop technician responsible for inspecting defective assets, recording diagnoses, logging repair work and parts usage, and completing maintenance orders.",
  AUTHORIZED_MANAGER:
    "Authorized manager responsible for approving or rejecting asset transfers, disposal requests, and major workshop maintenance repairs.",
  AUDITOR:
    "Auditor responsible for read-only accountability oversight across the asset register, lifecycle histories, operational reports, and immutable audit logs.",
};

async function fetchKeycloakUsers(): Promise<KeycloakActorUser[]> {
  const res = await fetch("/api/admin/keycloak/users", { cache: "no-store" });
  if (!res.ok) return [];
  const body = (await res.json()) as { users?: KeycloakActorUser[] };
  return body.users ?? [];
}

export function RoleManagementWorkspace() {
  const { roles: currentUserRoles } = useAuth();
  const usersQuery = useQuery({
    queryKey: ["admin", "keycloak", "users"],
    queryFn: fetchKeycloakUsers,
  });

  const users = usersQuery.data ?? [];

  return (
    <div className="space-y-6">
      <FeedbackBanner
        tone="info"
        title="Keycloak Authoritative Realm Roles (`asset-erp`)"
        description="These seven roles match `asset-erp-realm.json` and Spring Security `@PreAuthorize` rules verbatim. Use User Role Assignments to assign or remove these roles for any actor account."
      />

      <div className="grid gap-4 md:grid-cols-2">
        {APPLICATION_ROLES.map((role) => {
          const holdsRole = currentUserRoles.includes(role);
          const permissions = ROLE_PERMISSIONS[role];
          const members = users.filter((u) => u.roles.includes(role));

          return (
            <Card
              key={role}
              className={holdsRole ? "border-primary/50" : undefined}
            >
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Shield className="size-4 text-primary" aria-hidden="true" />
                    <span>{ROLE_LABELS[role]}</span>
                  </CardTitle>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge variant="outline" className="font-mono text-[10px]">
                      {role}
                    </Badge>
                    {holdsRole ? (
                      <Badge variant="default" className="text-[10px]">
                        Assigned to You
                      </Badge>
                    ) : null}
                  </div>
                </div>
                <CardDescription className="text-xs leading-relaxed">
                  {ROLE_DESCRIPTIONS[role]}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-muted-foreground">
                    <span className="font-medium text-foreground">
                      Default Workspace Route:
                    </span>{" "}
                    <span className="font-mono">{ROLE_DASHBOARD_ROUTES[role]}</span>
                  </p>
                  <Link
                    href="/admin/role-assignments"
                    className="font-medium text-primary hover:underline"
                  >
                    Assign / Remove Users →
                  </Link>
                </div>

                <div>
                  <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                    <Users className="size-3" aria-hidden="true" />
                    <span>Assigned Users ({members.length})</span>
                  </p>
                  {members.length === 0 ? (
                    <p className="text-muted-foreground">
                      No users currently assigned to this role.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-1">
                      {members.map((m) => (
                        <Link
                          key={m.id}
                          href={`/admin/role-assignments?userId=${encodeURIComponent(m.id)}`}
                        >
                          <Badge variant="outline" className="font-mono text-[10px]">
                            @{m.username}
                          </Badge>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                    Permitted Capabilities ({permissions.length})
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {permissions.map((perm) => (
                      <Badge
                        key={perm}
                        variant="secondary"
                        className="font-mono text-[10px]"
                      >
                        {perm}
                      </Badge>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
