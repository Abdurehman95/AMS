import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { LogoutButton } from "@/features/authentication/components/logout-button";
import { RetryAccessButton } from "@/features/authentication/components/retry-access-button";
import { sanitizeRedirectPath } from "@/features/authentication/utils/redirect";
import {
  getDefaultDashboardRoute,
  getRequiredRolesForPath,
} from "@/features/authentication/utils/roles";
import { getServerSession } from "@/services/auth-service/session";
import { ROLE_LABELS } from "@/shared/constants/roles";

interface UnauthorizedPageProps {
  searchParams: Promise<{
    reason?: string;
    from?: string;
  }>;
}

async function UnauthorizedContent({ searchParams }: UnauthorizedPageProps) {
  await connection();
  const params = await searchParams;
  const session = await getServerSession();
  const homeRoute = session ? getDefaultDashboardRoute(session.user.roles) : null;
  const fromPath = sanitizeRedirectPath(params.from, "");
  const requiredRoles = fromPath ? getRequiredRolesForPath(fromPath) : null;
  const noRoleAssigned =
    params.reason === "no_role" ||
    (session !== null && session.user.roles.length === 0);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <Card className="w-full max-w-lg border-destructive/30">
        <CardHeader className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <Badge variant="destructive" className="gap-1">
              <ShieldAlert className="size-3.5" aria-hidden="true" />
              <span>403 • Access Restricted</span>
            </Badge>
            <span className="font-mono text-xs text-muted-foreground">
              RBAC Policy
            </span>
          </div>
          <CardTitle className="text-2xl">
            <h1 className="text-2xl font-semibold tracking-tight">
              {noRoleAssigned
                ? "No Asset-ERP Role Assigned"
                : "Access Denied for Requested Workspace"}
            </h1>
          </CardTitle>
          <CardDescription>
            {noRoleAssigned
              ? "Your Keycloak identity was verified, but no Asset-ERP realm role is currently assigned to your account."
              : "Your current role permissions do not authorize access to this route."}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-3 text-sm">
          {session ? (
            <div className="space-y-1.5 rounded-lg border bg-muted/40 p-3.5 text-xs">
              <div>
                <span className="font-medium text-muted-foreground">
                  Signed in as:{" "}
                </span>
                <span className="font-medium">
                  {session.user.name ??
                    session.user.username ??
                    session.user.id}
                </span>
              </div>
              <div>
                <span className="font-medium text-muted-foreground">
                  Assigned roles:{" "}
                </span>
                {session.user.roles.length > 0 ? (
                  <span>
                    {session.user.roles
                      .map((role) => ROLE_LABELS[role])
                      .join(", ")}
                  </span>
                ) : (
                  <span>None</span>
                )}
              </div>
              {requiredRoles && requiredRoles.length > 0 ? (
                <div className="pt-1 text-muted-foreground">
                  <span className="font-medium">Required role: </span>
                  <span className="font-mono">
                    {requiredRoles.join(" or ")}
                  </span>
                  {session.user.roles.includes("SYSTEM_ADMIN") ? (
                    <span>
                      {" "}
                      — assign it under{" "}
                      <Link
                        href="/admin/role-assignments"
                        className="font-medium text-primary hover:underline"
                      >
                        User Role Assignments
                      </Link>{" "}
                      and click Refresh Session &amp; Retry.
                    </span>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              Sign in with an authorized Asset-ERP account to continue.
            </p>
          )}
        </CardContent>

        <CardFooter className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {homeRoute ? (
              <Link href={homeRoute} className={buttonVariants({ size: "sm" })}>
                Go to My Workspace
              </Link>
            ) : (
              <Link href="/login" className={buttonVariants({ size: "sm" })}>
                Return to Sign In
              </Link>
            )}
            {session && fromPath ? (
              <RetryAccessButton targetPath={fromPath} />
            ) : null}
          </div>
          <LogoutButton variant="button" />
        </CardFooter>
      </Card>
    </div>
  );
}

export default function UnauthorizedPage({
  searchParams,
}: UnauthorizedPageProps) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center p-6 text-sm text-muted-foreground">
          Checking permissions...
        </div>
      }
    >
      <UnauthorizedContent searchParams={searchParams} />
    </Suspense>
  );
}

