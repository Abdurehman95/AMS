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

function SidebarBrand({ collapsed }: { collapsed: boolean }) {
  return (
    <Link
      href="/"
      className={cn(
        "flex h-15 items-center gap-2.5 px-3 font-semibold tracking-tight text-sidebar-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        collapsed && "justify-center px-2",
      )}
    >
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground shadow-xs">
        <Building2 className="size-4" aria-hidden="true" />
      </span>
      {!collapsed ? (
        <span className="truncate text-sm font-semibold">ITAM System</span>
      ) : null}
    </Link>
  );
}

export function AppSidebar({
  groups,
  pathname,
  collapsed,
  mobileOpen,
  onMobileOpenChange,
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
        <SidebarBrand collapsed={collapsed} />
        <Separator />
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

