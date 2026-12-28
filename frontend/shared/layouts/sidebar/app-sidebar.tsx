"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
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
import { AssetraLogo } from "@/shared/components/branding/assetra-logo";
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
        "flex h-[68px] shrink-0 items-center gap-3 font-semibold tracking-tight text-sidebar-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        collapsed ? "justify-center px-0" : "px-6",
      )}
    >
      <AssetraLogo size={32} className="size-8 shrink-0" />
      {!collapsed ? (
        <span className="truncate text-[16px] font-bold tracking-[-0.025em]">
          Assetra
        </span>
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
        collapsed ? "mx-auto size-10 justify-center p-0" : "px-3 py-2",
      )}
    >
      <Avatar className="size-8 shrink-0 ring-1 ring-sidebar-border">
        {avatarSrc ? <AvatarImage src={avatarSrc} alt={displayName} /> : null}
        <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
          {resolveUserInitials(user)}
        </AvatarFallback>
      </Avatar>
      {!collapsed ? (
        <div className="min-w-0 flex-1 space-y-0.5 leading-tight">
          <p className="truncate text-[12.5px] font-semibold tracking-[-0.01em] text-sidebar-foreground">
            {displayName}
          </p>
          <p className="truncate text-[11px] font-normal text-muted-foreground/85">
            {displaySub}
          </p>
        </div>
      ) : null}
    </Link>
  );

  return (
    <div
      className={cn(
        "shrink-0 border-t border-sidebar-border/80 bg-sidebar pt-3 pb-5",
        collapsed ? "px-2" : "px-3",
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
          "sticky top-3 my-3 ml-3 hidden h-[calc(100vh-24px)] shrink-0 overflow-hidden rounded-[50px] border border-[#e5e7eb] bg-sidebar shadow-[0_4px_16px_rgba(0,0,0,0.05)] transition-[width] duration-200 md:flex md:flex-col dark:border-sidebar-border dark:shadow-[0_4px_20px_rgba(0,0,0,0.35)]",
          collapsed
            ? "w-(--sidebar-collapsed-width)"
            : "w-(--sidebar-width)",
        )}
      >
        <SidebarBrand collapsed={collapsed} />
        <Separator
          className={cn(
            "mx-auto shrink-0",
            collapsed ? "w-8" : "w-[calc(100%-3rem)]",
          )}
        />
        <ScrollArea className="min-h-0 flex-1 pr-1">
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
              <AssetraLogo size={28} className="size-7" />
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
