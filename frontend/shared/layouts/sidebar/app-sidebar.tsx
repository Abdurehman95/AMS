"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Building2 } from "lucide-react";
import { cn } from "cn";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { AuthenticatedUser } from "@/features/authentication/types/auth.types";
import { getDefaultDashboardRoute } from "@/features/authentication/utils/roles";
import { profileServiceClient } from "@/services/profile-service/client";
import {
  getWorkspaceForPath,
  type NavGroupConfig,
} from "@/shared/constants/navigation";
import { ROLE_LABELS, type ApplicationRole } from "@/shared/constants/roles";
import { SidebarNavigation } from "@/shared/layouts/sidebar/sidebar-navigation";

interface AppSidebarProps {
  groups: readonly NavGroupConfig[];
  pathname: string;
  collapsed: boolean;
  mobileOpen: boolean;
  onMobileOpenChange: (open: boolean) => void;
  workspaceTitle?: string;
  workspaceDescription?: string;
  user?: AuthenticatedUser | null;
  roles?: readonly ApplicationRole[];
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

function SidebarBrand({ collapsed }: { collapsed: boolean }) {
  return (
    <Link
      href="/"
      className={cn(
        "flex items-center gap-2.5 pt-5 pb-3.5 font-semibold tracking-tight text-sidebar-foreground transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        collapsed ? "justify-center px-2" : "px-6",
      )}
    >
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-sidebar-primary text-sidebar-primary-foreground shadow-xs">
        <Building2 className="size-4" aria-hidden="true" />
      </span>
      {!collapsed ? (
        <span className="truncate text-sm font-semibold">Assetra</span>
      ) : null}
    </Link>
  );
}

function SidebarUserFooter({
  collapsed,
  pathname,
  user,
  roles,
}: {
  collapsed: boolean;
  pathname: string;
  user?: AuthenticatedUser | null;
  roles: readonly ApplicationRole[];
}) {
  const selfProfileQuery = useQuery({
    queryKey: ["user", "self-profile"],
    queryFn: () => profileServiceClient.getMyProfile(),
    enabled: Boolean(user?.id),
    staleTime: 60_000,
    retry: false,
  });

  if (!user) {
    return null;
  }

  const displayName =
    selfProfileQuery.data?.fullName ??
    user.name ??
    user.username ??
    "Authenticated User";
  const displaySub =
    selfProfileQuery.data?.email ??
    user.email ??
    (roles.length > 0 ? ROLE_LABELS[roles[0]] : "Assetra User");
  const avatarSrc = selfProfileQuery.data?.picture ?? null;

  const primaryWorkspace = getDefaultDashboardRoute(roles);
  const currentWorkspace = getWorkspaceForPath(pathname);
  const profileHref = currentWorkspace
    ? `${currentWorkspace.href}/profile`
    : primaryWorkspace
      ? `${primaryWorkspace}/profile`
      : "/profile";

  const footerLink = (
    <Link
      href={profileHref}
      aria-label={`Open profile for ${displayName}`}
      className={cn(
        "flex items-center gap-2.5 rounded-full transition-colors hover:bg-sidebar-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        collapsed ? "mx-auto size-10 justify-center p-0" : "px-2 py-1.5",
      )}
    >
      <Avatar className="size-8 shrink-0 ring-1 ring-sidebar-border">
        {avatarSrc ? <AvatarImage src={avatarSrc} alt={displayName} /> : null}
        <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
          {resolveUserInitials(user)}
        </AvatarFallback>
      </Avatar>
      {!collapsed ? (
        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate text-xs font-semibold text-sidebar-foreground">
            {displayName}
          </p>
          <p className="truncate text-[11px] text-muted-foreground">
            {displaySub}
          </p>
        </div>
      ) : null}
    </Link>
  );

  return (
    <div
      className={cn(
        "shrink-0 border-t border-sidebar-border/80 bg-sidebar pt-2.5 pb-5",
        collapsed ? "px-2" : "px-4",
      )}
    >
      {collapsed ? (
        <Tooltip>
          <TooltipTrigger render={footerLink} />
          <TooltipContent side="right">{displayName}</TooltipContent>
        </Tooltip>
      ) : (
        footerLink
      )}
    </div>
  );
}

export function AppSidebar({
  groups,
  pathname,
  collapsed,
  mobileOpen,
  onMobileOpenChange,
  user,
  roles = [],
}: AppSidebarProps) {
  return (
    <>
      {/* Desktop & Laptop Floating 50px Pill-Cornered Collapsible Sidebar */}
      <aside
        aria-label="Application sidebar"
        className={cn(
          "sticky top-3 m-3 hidden h-[calc(100vh-24px)] shrink-0 overflow-hidden rounded-[50px] border border-[#e5e7eb] bg-sidebar shadow-[0_4px_16px_rgba(0,0,0,0.05)] transition-[width] duration-200 md:flex md:flex-col dark:border-sidebar-border dark:shadow-[0_4px_20px_rgba(0,0,0,0.35)]",
          collapsed
            ? "w-(--sidebar-collapsed-width)"
            : "w-60 lg:w-(--sidebar-width)",
        )}
      >
        <SidebarBrand collapsed={collapsed} />
        <Separator className={cn("mx-auto", collapsed ? "w-8" : "w-[calc(100%-2.5rem)]")} />
        <ScrollArea className="min-h-0 flex-1">
          <SidebarNavigation
            groups={groups}
            pathname={pathname}
            collapsed={collapsed}
          />
        </ScrollArea>
        <SidebarUserFooter
          collapsed={collapsed}
          pathname={pathname}
          user={user}
          roles={roles}
        />
      </aside>

      {/* Mobile Drawer Navigation (preserved responsive behavior) */}
      <Sheet open={mobileOpen} onOpenChange={onMobileOpenChange}>
        <SheetContent side="left" className="w-72 max-w-[85vw] p-0">
          <SheetHeader className="border-b px-4 py-3 text-left">
            <SheetTitle className="flex items-center gap-2.5 text-base">
              <span className="flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
                <Building2 className="size-4" aria-hidden="true" />
              </span>
              <span>Assetra</span>
            </SheetTitle>
          </SheetHeader>
          <ScrollArea className="min-h-0 flex-1">
            <SidebarNavigation
              groups={groups}
              pathname={pathname}
              collapsed={false}
              onNavigate={() => onMobileOpenChange(false)}
            />
          </ScrollArea>
          <SidebarUserFooter
            collapsed={false}
            pathname={pathname}
            user={user}
            roles={roles}
          />
        </SheetContent>
      </Sheet>
    </>
  );
}
