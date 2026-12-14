"use client";

import Link from "next/link";
import { ShieldAlert, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { useAuth } from "@/features/authentication/hooks/use-auth";
import { ROLE_LABELS } from "@/shared/constants/roles";

export function AuthenticationStatus() {
  const { user, isAuthenticated, isLoading, isSessionExpired } = useAuth();

  if (isLoading) {
    return (
      <Badge variant="outline" className="text-xs">
        Checking session...
      </Badge>
    );
  }

  if (isSessionExpired) {
    return (
      <div className="flex items-center gap-2">
        <Badge variant="destructive" className="gap-1 text-xs">
          <ShieldAlert className="size-3" aria-hidden="true" />
          <span>Session Expired</span>
        </Badge>
        <Link href="/login?error=SessionExpired" className={buttonVariants({ size: "xs" })}>
          Re-authenticate
        </Link>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return (
      <Badge variant="outline" className="text-xs">
        Not Signed In
      </Badge>
    );
  }

  const primaryRole = user.roles[0];

  return (
    <div className="inline-flex items-center gap-2 text-xs">
      <Badge variant="secondary" className="gap-1 font-medium">
        <ShieldCheck className="size-3 text-emerald-600" aria-hidden="true" />
        <span>{user.username ?? user.name ?? user.id}</span>
      </Badge>
      {primaryRole ? (
        <span className="hidden text-muted-foreground sm:inline">
          {ROLE_LABELS[primaryRole]}
        </span>
      ) : null}
    </div>
  );
}

