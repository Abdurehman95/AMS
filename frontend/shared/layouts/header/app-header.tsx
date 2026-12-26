"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  ChevronDown,
  Lock,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  ShieldCheck,
  UserCircle,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { LogoutButton } from "@/features/authentication/components/logout-button";
import type { AuthenticatedUser } from "@/features/authentication/types/auth.types";
import { getDefaultDashboardRoute } from "@/features/authentication/utils/roles";
import { ChangePasswordDialog } from "@/features/profile/components/change-password-dialog";
import { profileServiceClient } from "@/services/profile-service/client";
import { ThemeToggle } from "@/shared/components/ui/theme-toggle";
import {
  getNavigationForPath,
  getWorkspaceForPath,
} from "@/shared/constants/navigation";
import {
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
  const router = useRouter();
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const searchableItems = useMemo(() => {
    const groups = getNavigationForPath(pathname, roles);
    const items = groups.flatMap((group) =>
      group.items.map((item) => ({
        id: item.id,
        label: item.label,
        href: item.href,
        groupLabel: group.label,
      })),
    );
    const q = searchQuery.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.groupLabel.toLowerCase().includes(q) ||
        item.href.toLowerCase().includes(q),
    );
  }, [pathname, roles, searchQuery]);

  const selfProfileQuery = useQuery({
    queryKey: ["user", "self-profile"],
    queryFn: () => profileServiceClient.getMyProfile(),
    enabled: Boolean(user?.id),
    staleTime: 60_000,
    retry: false,
  });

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
    <header className="sticky top-3 z-30 mx-2 my-3 flex min-h-(--header-height) shrink-0 items-center justify-between gap-2 rounded-[50px] border border-[#e5e7eb] bg-surface px-4 py-1.5 shadow-[0_2px_12px_rgba(0,0,0,0.04)] sm:mx-4 sm:gap-3 sm:px-6 dark:border-border dark:shadow-[0_4px_16px_rgba(0,0,0,0.3)]">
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

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            setSearchQuery("");
            setSearchOpen(true);
          }}
          aria-label="Search workspace"
          className="h-9 gap-2 rounded-[20px] border-border bg-muted/40 px-3 text-xs font-normal text-muted-foreground hover:bg-muted hover:text-foreground sm:w-56 sm:justify-between md:w-64"
        >
          <span className="flex items-center gap-2">
            <Search className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
            <span className="hidden sm:inline">Search...</span>
          </span>
          <kbd className="hidden rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground sm:inline">
            Ctrl K
          </kbd>
        </Button>
      </div>

      <div className="flex items-center gap-2">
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
            <ChevronDown
              className="hidden size-3.5 shrink-0 text-muted-foreground sm:block"
              aria-hidden="true"
            />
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

      <Dialog
        open={searchOpen}
        onOpenChange={(open) => {
          setSearchOpen(open);
          if (!open) setSearchQuery("");
        }}
      >
        <DialogContent className="max-w-md gap-3 p-4">
          <DialogHeader>
            <DialogTitle className="text-base">Search</DialogTitle>
          </DialogHeader>
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search pages in this workspace..."
              aria-label="Search pages in this workspace"
              className="pl-9"
              onKeyDown={(e) => {
                if (e.key === "Enter" && searchableItems.length > 0) {
                  e.preventDefault();
                  router.push(searchableItems[0].href);
                  setSearchOpen(false);
                  setSearchQuery("");
                }
              }}
            />
          </div>
          <div className="max-h-72 space-y-1 overflow-y-auto">
            {searchableItems.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                No matching pages found.
              </p>
            ) : (
              searchableItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    router.push(item.href);
                    setSearchOpen(false);
                    setSearchQuery("");
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-foreground">
                      {item.label}
                    </p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {item.groupLabel}
                    </p>
                  </div>
                  <ArrowRight
                    className="size-3.5 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                </button>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>
    </header>
  );
}
