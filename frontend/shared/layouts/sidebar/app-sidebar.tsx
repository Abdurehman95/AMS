"use client";

import Link from "next/link";
import { Building2 } from "lucide-react";
import { cn } from "cn";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { NavGroupConfig } from "@/shared/constants/navigation";
import { SidebarNavigation } from "@/shared/layouts/sidebar/sidebar-navigation";

interface AppSidebarProps {
  groups: readonly NavGroupConfig[];
  pathname: string;
  collapsed: boolean;
  mobileOpen: boolean;
  onMobileOpenChange: (open: boolean) => void;
  workspaceTitle?: string;
  workspaceDescription?: string;
}

function SidebarBrand({
  collapsed,
  workspaceTitle,
}: {
  collapsed: boolean;
  workspaceTitle?: string;
}) {
  return (
    <Link
      href={workspaceTitle ? "/workspaces" : "/"}
      className={cn(
        "flex h-15 items-center gap-2.5 px-3 font-semibold tracking-tight text-sidebar-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        collapsed && "justify-center px-2",
      )}
    >
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground shadow-xs">
        <Building2 className="size-4" aria-hidden="true" />
      </span>
      {!collapsed ? (
        <div className="flex min-w-0 flex-col leading-tight">
          <span className="truncate text-sm font-semibold">ITAM System</span>
          <span className="truncate text-[11px] font-normal text-muted-foreground">
            {workspaceTitle ?? "Enterprise Platform"}
          </span>
        </div>
      ) : null}
    </Link>
  );
}

function SidebarWorkspaceHeader({
  title,
  description,
  collapsed,
}: {
  title: string;
  description?: string;
  collapsed: boolean;
}) {
  if (collapsed) {
    return (
      <div className="px-2 py-2 text-center">
        <span className="mx-auto block h-px w-6 bg-sidebar-border" aria-hidden="true" />
        <span className="sr-only">{title}</span>
      </div>
    );
  }
  return (
    <div className="border-b border-sidebar-border bg-muted/60 px-4 py-3">
      <div className="flex items-center gap-1.5">
        <span
          className="size-2 shrink-0 rounded-full bg-brand-orange"
          aria-hidden="true"
        />
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Current Workspace
        </p>
      </div>
      <p className="mt-0.5 truncate text-sm font-semibold text-sidebar-foreground">
        {title}
      </p>
      {description ? (
        <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-muted-foreground">
          {description}
        </p>
      ) : null}
    </div>
  );
}

export function AppSidebar({
  groups,
  pathname,
  collapsed,
  mobileOpen,
  onMobileOpenChange,
  workspaceTitle,
  workspaceDescription,
}: AppSidebarProps) {
  return (
    <>
      {/* Desktop & Laptop Persistent / Collapsible Sidebar */}
      <aside
        aria-label="Application sidebar"
        className={cn(
          "sticky top-0 hidden h-screen shrink-0 border-r border-sidebar-border bg-sidebar transition-[width] duration-200 md:flex md:flex-col",
          collapsed
            ? "w-(--sidebar-collapsed-width)"
            : "w-60 lg:w-(--sidebar-width)",
        )}
      >
        <SidebarBrand collapsed={collapsed} workspaceTitle={workspaceTitle} />
        {workspaceTitle ? (
          <SidebarWorkspaceHeader
            title={workspaceTitle}
            description={workspaceDescription}
            collapsed={collapsed}
          />
        ) : (
          <Separator />
        )}
        <ScrollArea className="min-h-0 flex-1">
          <SidebarNavigation
            groups={groups}
            pathname={pathname}
            collapsed={collapsed}
          />
        </ScrollArea>
      </aside>

      {/* Mobile Drawer Navigation */}
      <Sheet open={mobileOpen} onOpenChange={onMobileOpenChange}>
        <SheetContent side="left" className="w-72 max-w-[85vw] p-0">
          <SheetHeader className="border-b px-4 py-3 text-left">
            <SheetTitle className="flex items-center gap-2.5 text-base">
              <span className="flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
                <Building2 className="size-4" aria-hidden="true" />
              </span>
              <span>ITAM System</span>
            </SheetTitle>
          </SheetHeader>
          {workspaceTitle ? (
            <SidebarWorkspaceHeader
              title={workspaceTitle}
              description={workspaceDescription}
              collapsed={false}
            />
          ) : null}
          <ScrollArea className="min-h-0 flex-1">
            <SidebarNavigation
              groups={groups}
              pathname={pathname}
              collapsed={false}
              onNavigate={() => onMobileOpenChange(false)}
            />
          </ScrollArea>
        </SheetContent>
      </Sheet>
    </>
  );
}

