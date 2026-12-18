"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  LayoutGrid,
  Lock,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  UserCircle,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { LogoutButton } from "@/features/authentication/components/logout-button";
import type { AuthenticatedUser } from "@/features/authentication/types/auth.types";
import { getDefaultDashboardRoute } from "@/features/authentication/utils/roles";
import { ChangePasswordDialog } from "@/features/profile/components/change-password-dialog";
import { profileServiceClient } from "@/services/profile-service/client";
import {
  AppBreadcrumbs,
  type BreadcrumbEntry,
} from "@/shared/components/navigation/app-breadcrumbs";
import { ThemeToggle } from "@/shared/components/ui/theme-toggle";
import {
  getRouteBreadcrumbLabel,
  getWorkspaceForPath,
} from "@/shared/constants/navigation";
import {
  ROLE_DASHBOARD_ROUTES,
  ROLE_LABELS,
  type ApplicationRole,
} from "@/shared/constants/roles";

interface AppHeaderProps {
  pathname: string;
  sidebarCollapsed: boolean;
  onToggleSidebar: () => void;
  onOpenMobileNav: () => void;
  user?: AuthenticatedUser | null;
  roles: readonly ApplicationRole[];
}

function resolveUserInitials(user: AuthenticatedUser | null | undefined): string {
  const source = user?.name ?? user?.username ?? user?.email;
  if (!source) {
    return "AE";
  }
  const parts = source.trim().split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function AppHeader({
  pathname,
  sidebarCollapsed,
  onToggleSidebar,
  onOpenMobileNav,
  user,
  roles,
}: AppHeaderProps) {
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);

  const selfProfileQuery = useQuery({
    queryKey: ["user", "self-profile"],
    queryFn: () => profileServiceClient.getMyProfile(),
    enabled: Boolean(user?.id),
    staleTime: 60_000,
    retry: false,
  });

  const pageLabel = getRouteBreadcrumbLabel(pathname);
  const breadcrumbs: BreadcrumbEntry[] = [
    { label: "Asset-ERP", href: "/" },
    { label: pageLabel },
  ];

  const displayName =
    selfProfileQuery.data?.fullName ??
    user?.name ??
    user?.username ??
    "Authenticated User";
  const displaySub =
    selfProfileQuery.data?.email ??
    user?.email ??
    (roles.length > 0 ? ROLE_LABELS[roles[0]] : "No role assigned");
  const avatarSrc = selfProfileQuery.data?.picture ?? null;
  const primaryWorkspace = getDefaultDashboardRoute(roles);
  const currentWorkspace = getWorkspaceForPath(pathname);
  const profileHref = currentWorkspace
    ? `${currentWorkspace.href}/profile`
    : primaryWorkspace && primaryWorkspace !== "/workspaces"
      ? `${primaryWorkspace}/profile`
      : "/profile";

  return (
    <header className="sticky top-0 z-30 flex min-h-(--header-height) shrink-0 items-center justify-between gap-2 border-b border-border bg-surface px-3 py-1.5 shadow-[0_1px_2px_rgba(37,43,53,0.04)] sm:gap-3 sm:px-6">
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        {/* Mobile Drawer Trigger */}
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          className="size-9 shrink-0 md:hidden"
          aria-label="Open navigation menu"
          onClick={onOpenMobileNav}
        >
          <Menu className="size-4" aria-hidden="true" />
        </Button>

        {/* Desktop Sidebar Collapse Toggle */}
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="hidden md:inline-flex"
          aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          onClick={onToggleSidebar}
        >
          {sidebarCollapsed ? (
            <PanelLeftOpen className="size-4" aria-hidden="true" />
          ) : (
            <PanelLeftClose className="size-4" aria-hidden="true" />
          )}
        </Button>

        <div className="min-w-0">
          <AppBreadcrumbs items={breadcrumbs} />
        </div>
      </div>

      <div className="flex items-center gap-2">
        {roles.includes("SYSTEM_ADMIN") || roles.length > 1 ? (
          <Link
            href="/workspaces"
            className="hidden items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-muted/70 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:inline-flex"
          >
            <LayoutGrid className="size-3.5 text-primary" aria-hidden="true" />
            <span>Workspaces</span>
          </Link>
        ) : null}

        <ThemeToggle />

        {/* Authenticated User Identity & Logout Menu */}
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label="Account menu"
                className="gap-2 px-1.5"
              />
            }
          >
            <Avatar className="size-7">
              {avatarSrc ? (
                <AvatarImage src={avatarSrc} alt={displayName} />
              ) : null}
              <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
                {resolveUserInitials(user)}
              </AvatarFallback>
            </Avatar>
            <span className="hidden text-left text-xs sm:inline">
              <span className="block max-w-36 truncate font-medium leading-none">
                {displayName}
              </span>
              <span className="block max-w-36 truncate text-[11px] text-muted-foreground">
                {displaySub}
              </span>
            </span>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="w-[min(18rem,calc(100vw-1rem))] sm:w-72"
          >
            <DropdownMenuGroup>
              <DropdownMenuLabel className="space-y-1 font-normal">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-semibold text-foreground">
                    {displayName}
                  </span>
                  <Badge variant="outline" className="shrink-0 gap-1 text-[10px]">
                    <ShieldCheck className="size-3 text-success" aria-hidden="true" />
                    <span>Keycloak SSO</span>
                  </Badge>
                </div>
                {user?.username ? (
                  <p className="truncate font-mono text-[11px] text-muted-foreground">
                    @{user.username}
                  </p>
                ) : null}
                {user?.email ? (
                  <p className="truncate text-[11px] text-muted-foreground">
                    {user.email}
                  </p>
                ) : null}
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <div className="px-2 py-1.5">
                <p className="mb-1.5 text-[11px] font-medium text-muted-foreground">
                  Assigned Roles
                </p>
                {roles.length > 0 ? (
                  <div className="flex flex-wrap gap-1">
                    {roles.map((role) => (
                      <Badge
                        key={role}
                        variant="secondary"
                        className="text-[10px]"
                      >
                        {ROLE_LABELS[role]}
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    No application role assigned
                  </p>
                )}
              </div>

              {roles.length > 0 ? (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel className="text-[11px] font-medium text-muted-foreground">
                    Authorized Workspaces
                  </DropdownMenuLabel>
                  {roles.map((role) => (
                    <DropdownMenuItem
                      key={role}
                      render={<Link href={ROLE_DASHBOARD_ROUTES[role]} />}
                    >
                      {ROLE_LABELS[role]}
                    </DropdownMenuItem>
                  ))}
                </>
              ) : null}

              {primaryWorkspace ? (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    render={<Link href={primaryWorkspace} />}
                  >
                    Primary Dashboard
                  </DropdownMenuItem>
                </>
              ) : null}

              {roles.includes("SYSTEM_ADMIN") || roles.length > 1 ? (
                <DropdownMenuItem
                  render={<Link href="/workspaces" />}
                  className="sm:hidden"
                >
                  All Workspaces
                </DropdownMenuItem>
              ) : null}

              <DropdownMenuSeparator />
              <DropdownMenuItem render={<Link href={profileHref} />}>
                <UserCircle className="size-4 text-primary" aria-hidden="true" />
                <span>My Profile</span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setChangePasswordOpen(true)}>
                <Lock className="size-4 text-muted-foreground" aria-hidden="true" />
                <span>Change Password</span>
              </DropdownMenuItem>
              <div className="p-1">
                <LogoutButton variant="menu" />
              </div>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <ChangePasswordDialog
        open={changePasswordOpen}
        onOpenChange={setChangePasswordOpen}
      />
    </header>
  );
}
