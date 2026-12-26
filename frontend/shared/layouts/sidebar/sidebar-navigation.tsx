"use client";

import Link from "next/link";
import { ChevronDown, ChevronRight } from "lucide-react";
import { useState } from "react";
import { cn } from "cn";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { NavGroupConfig } from "@/shared/constants/navigation";

interface SidebarNavigationProps {
  groups: readonly NavGroupConfig[];
  pathname: string;
  collapsed?: boolean;
  onNavigate?: () => void;
}

export function SidebarNavigation({
  groups,
  pathname,
  collapsed = false,
  onNavigate,
}: SidebarNavigationProps) {
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const group of groups) {
      initial[group.id] = group.defaultOpen ?? true;
    }
    return initial;
  });

  const toggleGroup = (id: string) => {
    setOpenGroups((prev) => ({
      ...prev,
      [id]: !(prev[id] ?? true),
    }));
  };

  // Resolve a single active item by longest matching href so a workspace
  // dashboard item (e.g. "/assets") does not stay highlighted on deeper
  // pages (e.g. "/assets/register") that have their own nav entry.
  let activeItemId: string | null = null;
  let activeHrefLength = -1;
  for (const group of groups) {
    for (const item of group.items) {
      const matches =
        pathname === item.href || pathname.startsWith(`${item.href}/`);
      if (matches && item.href.length > activeHrefLength) {
        activeHrefLength = item.href.length;
        activeItemId = item.id;
      }
    }
  }

  return (
    <nav
      aria-label="Primary navigation"
      className={cn("space-y-4 py-3", collapsed ? "px-2" : "px-3.5")}
    >
      {groups.map((group) => {
        const isOpen = openGroups[group.id] ?? true;

        return (
          <div key={group.id} className="space-y-1">
            {!collapsed ? (
              <button
                type="button"
                onClick={() => toggleGroup(group.id)}
                aria-expanded={isOpen}
                className="flex w-full items-center justify-between rounded-md px-2 py-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span>{group.label}</span>
                {isOpen ? (
                  <ChevronDown className="size-3.5" aria-hidden="true" />
                ) : (
                  <ChevronRight className="size-3.5" aria-hidden="true" />
                )}
              </button>
            ) : null}

            {(collapsed || isOpen) && (
              <ul className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = item.id === activeItemId;

                  const linkNode = (
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={isActive ? "page" : undefined}
                      className={cn(
                        "flex items-center gap-3 rounded-xl px-3 py-2 text-[14.5px] leading-[1.4] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        collapsed && "mx-auto size-10 justify-center rounded-full p-0",
                        isActive
                          ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-xs"
                          : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                      )}
                    >
                      <Icon className="size-4 shrink-0" aria-hidden="true" />
                      {!collapsed ? (
                        <span className="truncate">{item.label}</span>
                      ) : (
                        <span className="sr-only">{item.label}</span>
                      )}
                    </Link>
                  );

                  return (
                    <li key={item.id}>
                      {collapsed ? (
                        <Tooltip>
                          <TooltipTrigger render={linkNode} />
                          <TooltipContent side="right">
                            {item.label}
                          </TooltipContent>
                        </Tooltip>
                      ) : (
                        <>
                          {linkNode}
                          {isActive &&
                          item.children &&
                          item.children.length > 0 ? (
                            <ul className="mt-1 ml-6 space-y-0.5 border-l border-sidebar-border pl-2.5">
                              {item.children.map((sub) => {
                                const childActive =
                                  sub.href === item.href
                                    ? pathname === sub.href
                                    : pathname === sub.href ||
                                      pathname.startsWith(`${sub.href}/`);
                                return (
                                  <li key={sub.id}>
                                    <Link
                                      href={sub.href}
                                      onClick={onNavigate}
                                      aria-current={childActive ? "page" : undefined}
                                      className={cn(
                                        "block rounded-md px-2 py-1 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                        childActive
                                          ? "bg-sidebar-accent font-semibold text-sidebar-accent-foreground"
                                          : "text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                                      )}
                                    >
                                      {sub.label}
                                    </Link>
                                  </li>
                                );
                              })}
                            </ul>
                          ) : null}
                        </>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        );
      })}
    </nav>
  );
}

