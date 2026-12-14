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
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
        <Building2 className="size-4" aria-hidden="true" />
      </span>
      {!collapsed ? (
        <div className="flex flex-col leading-tight">
          <span className="text-sm font-semibold">Asset-ERP</span>
          <span className="text-[11px] font-normal text-muted-foreground">
            Enterprise Platform
          </span>
        </div>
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
          "hidden shrink-0 border-r border-sidebar-border bg-sidebar transition-[width] duration-200 md:flex md:flex-col",
          collapsed
            ? "w-(--sidebar-collapsed-width)"
            : "w-(--sidebar-width)",
        )}
      >
        <SidebarBrand collapsed={collapsed} />
        <Separator />
        <ScrollArea className="flex-1">
          <SidebarNavigation
            groups={groups}
            pathname={pathname}
            collapsed={collapsed}
          />
        </ScrollArea>
      </aside>

      {/* Mobile Drawer Navigation */}
      <Sheet open={mobileOpen} onOpenChange={onMobileOpenChange}>
        <SheetContent side="left" className="w-72 p-0">
          <SheetHeader className="border-b px-4 py-3 text-left">
            <SheetTitle className="flex items-center gap-2.5 text-base">
              <span className="flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
                <Building2 className="size-4" aria-hidden="true" />
              </span>
              <span>Asset-ERP</span>
            </SheetTitle>
          </SheetHeader>
          <ScrollArea className="flex-1">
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

