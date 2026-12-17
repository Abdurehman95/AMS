"use client";

import Link from "next/link";
import { ArrowRight, Lock, ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useAuth } from "@/features/authentication/hooks/use-auth";
import {
  resolveVisibleWorkspaceModules,
  type ResolvedWorkspaceModule,
} from "@/features/workspace-launcher/workspace-modules";
import { EmptyState } from "@/shared/components/feedback/empty-state";
import { FeedbackBanner } from "@/shared/components/feedback/feedback-banner";
import { LoadingState } from "@/shared/components/feedback/loading-state";
import { ROLE_LABELS, type ApplicationRole } from "@/shared/constants/roles";
import { cn } from "cn";

interface ModuleLauncherProps {
  initialRoles?: readonly ApplicationRole[];
  displayName?: string;
}

function AccessBadge({ mod }: { mod: ResolvedWorkspaceModule }) {
  if (mod.accessLevel === "FULL") {
    return (
      <Badge variant="default" className="font-mono text-[10px]">
        {mod.role}
      </Badge>
    );
  }
  if (mod.accessLevel === "OVERSIGHT") {
    return (
      <Badge variant="secondary" className="font-mono text-[10px]">
        Read Oversight
      </Badge>
    );
  }
  return (
    <Badge
      variant="outline"
      className="gap-1 border-brand-orange/50 bg-brand-orange/12 text-[10px] text-brand-orange-text"
    >
      <Lock className="size-3" aria-hidden="true" />
      <span>Requires {mod.role}</span>
    </Badge>
  );
}

export function ModuleLauncher({
  initialRoles,
  displayName,
}: ModuleLauncherProps) {
  const { user, isLoading } = useAuth();
  const effectiveRoles =
    user?.roles && user.roles.length > 0
      ? user.roles
      : (initialRoles ?? []);

  if (isLoading && effectiveRoles.length === 0) {
    return <LoadingState label="Resolving authorized Asset-ERP modules..." />;
  }

  const modules = resolveVisibleWorkspaceModules(effectiveRoles);

  if (modules.length === 0) {
    return (
      <EmptyState
        icon={<ShieldAlert className="size-5" aria-hidden="true" />}
        title="No Authorized Workspaces"
        description="Your account does not currently hold any recognized Asset-ERP realm role. Contact a Keycloak administrator to assign an Asset-ERP role."
      />
    );
  }

  const isSystemAdmin = effectiveRoles.includes("SYSTEM_ADMIN");
  const hasOversightOrRestricted = modules.some(
    (mod) => mod.accessLevel !== "FULL",
  );

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-border/90 bg-card p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span
                className="h-2.5 w-2.5 rounded-full bg-brand-orange"
                aria-hidden="true"
              />
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                Asset-ERP Integrated Workspaces
              </p>
            </div>
            <h2 className="mt-1 text-xl font-bold tracking-tight text-foreground">
              Welcome to Asset-ERP. Select a workspace to continue.
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {displayName ? `Signed in as ${displayName}. ` : ""}
              {isSystemAdmin
                ? "All seven Asset-ERP operational modules are shown below. Actions inside any workspace strictly follow the roles and backend permissions assigned to your account."
                : "Your active Keycloak realm roles grant access to the Asset-ERP workspaces below."}
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5" aria-label="Active assigned roles">
            {effectiveRoles.map((role) => (
              <Badge key={role} variant="outline" className="text-xs">
                {ROLE_LABELS[role]}
              </Badge>
            ))}
          </div>
        </div>
      </div>

      {hasOversightOrRestricted ? (
        <FeedbackBanner
          tone="info"
          title="Role-Enforced Workspace Directory"
          description="Directory visibility does not grant or impersonate actor permissions. Workspaces without an assigned write role remain read-only or require an account holding that specific role."
        />
      ) : null}

      <div
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
        data-testid="module-launcher-grid"
      >
        {modules.map((mod) => {
          const Icon = mod.icon;
          const restricted = mod.accessLevel === "ROLE_REQUIRED";

          return (
            <Link
              key={mod.id}
              href={mod.href}
              data-testid={`module-card-${mod.id}`}
              className="group block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              <Card
                className={cn(
                  "flex h-full flex-col justify-between transition-all duration-150 group-hover:border-primary/60 group-hover:shadow-md",
                  restricted && "border-dashed bg-muted/20",
                )}
              >
                <div>
                  <CardHeader className="gap-3 pb-3">
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={cn(
                          "flex size-10 shrink-0 items-center justify-center rounded-lg",
                          restricted
                            ? "bg-muted text-muted-foreground"
                            : "bg-primary/10 text-primary",
                        )}
                      >
                        <Icon className="size-5" aria-hidden="true" />
                      </span>
                      <AccessBadge mod={mod} />
                    </div>
                    <CardTitle className="text-base font-semibold leading-snug text-foreground group-hover:text-primary">
                      {mod.title}
                    </CardTitle>
                    <CardDescription className="text-xs leading-relaxed">
                      {mod.description}
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="pt-0 pb-3">
                    <ul className="space-y-1 text-xs text-muted-foreground">
                      {mod.keyResponsibilities.map((item) => (
                        <li key={item} className="flex items-start gap-1.5">
                          <span className="mt-1.5 size-1 shrink-0 rounded-full bg-primary/60" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </div>

                <CardFooter className="border-t pt-3 text-xs font-medium">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5",
                      restricted
                        ? "text-muted-foreground"
                        : "text-primary group-hover:translate-x-0.5 transition-transform",
                    )}
                  >
                    <span>
                      {mod.accessLevel === "FULL"
                        ? "Enter workspace"
                        : mod.accessLevel === "OVERSIGHT"
                          ? "Open read oversight"
                          : "Verify access / role policy"}
                    </span>
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </span>
                </CardFooter>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}