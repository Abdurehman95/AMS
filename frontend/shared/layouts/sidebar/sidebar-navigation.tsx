"use client";

import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { useRef, useState } from "react";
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

  const groupRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const toggleGroup = (id: string) => {
    setOpenGroups((prev) => {
      const nextOpen = !(prev[id] ?? true);
      if (nextOpen) {
        window.requestAnimationFrame(() => {
          groupRefs.current[id]?.scrollIntoView({
            behavior: "smooth",
            block: "nearest",
          });
        });
      }
      return {
        ...prev,
        [id]: nextOpen,
      };
    });
  };

  // Resolve a single active item by longest matching href so a workspace
  // dashboard item (e.g. "/assets") does not stay highlighted on deeper
  // pages (e.g. "/assets/register") that have their own nav entry.
  let activeItemId: string | null = null;
  let activeGroupId: string | null = null;
  let activeHrefLength = -1;
  for (const group of groups) {
    for (const item of group.items) {
      const matches =
        pathname === item.href || pathname.startsWith(`${item.href}/`);
      if (matches && item.href.length > activeHrefLength) {
        activeHrefLength = item.href.length;
        activeItemId = item.id;
        activeGroupId = group.id;
      }
    }
  }

  return (
    <nav
      aria-label="Primary navigation"
      className={cn(
        "py-3.5",
        collapsed ? "flex flex-col items-center gap-2 px-2" : "space-y-3 px-3",
      )}
    >
      {groups.map((group) => {
        const isOpen = openGroups[group.id] ?? true;
        const hasActiveItem = group.id === activeGroupId;

        return (
          <div
            key={group.id}
            ref={(node) => {
              groupRefs.current[group.id] = node;
            }}
            className="w-full"
          >
            {!collapsed ? (
              <button
                type="button"
                onClick={() => toggleGroup(group.id)}
                aria-expanded={isOpen}
                className={cn(
                  "flex h-9 w-full items-center justify-between gap-2 rounded-[50px] px-3 text-left text-[10.5px] font-semibold uppercase tracking-[0.09em] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isOpen && hasActiveItem
                    ? "text-[#04264A] hover:bg-[#EEF5FC] dark:text-primary dark:hover:bg-sidebar-accent"
                    : isOpen
                      ? "text-sidebar-foreground/85 hover:bg-[#EEF5FC] hover:text-[#04264A] dark:hover:bg-sidebar-accent"
                      : "text-muted-foreground/80 hover:bg-[#EEF5FC] hover:text-[#04264A] dark:hover:bg-sidebar-accent dark:hover:text-foreground",
                )}
              >
                <span className="truncate whitespace-nowrap">{group.label}</span>
                <ChevronDown
                  className={cn(
                    "size-3.5 shrink-0 opacity-75 transition-transform duration-200 motion-reduce:transition-none",
                    !isOpen && "-rotate-90",
                  )}
                  aria-hidden="true"
                />
              </button>
            ) : null}

            {collapsed ? (
              <ul className="space-y-1.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = item.id === activeItemId;

                  const linkNode = (
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={isActive ? "page" : undefined}
                      className={cn(
                        "mx-auto flex size-10 items-center justify-center rounded-full text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        isActive
                          ? "bg-sidebar-primary font-semibold text-sidebar-primary-foreground shadow-xs"
                          : "font-medium text-sidebar-foreground/85 hover:bg-[#EEF5FC] hover:text-[#04264A] dark:hover:bg-sidebar-accent dark:hover:text-sidebar-accent-foreground",
                      )}
                    >
                      <Icon
                        className={cn(
                          "size-4 shrink-0 transition-opacity",
                          isActive ? "opacity-100" : "opacity-75",
                        )}
                        aria-hidden="true"
                      />
                      <span className="sr-only">{item.label}</span>
                    </Link>
                  );

                  return (
                    <li key={item.id}>
                      <Tooltip>
                        <TooltipTrigger render={linkNode} />
                        <TooltipContent side="right">
                          {item.label}
                        </TooltipContent>
                      </Tooltip>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div
                aria-hidden={!isOpen}
                className={cn(
                  "grid transition-[grid-template-rows,opacity,margin] duration-200 ease-out motion-reduce:transition-none",
                  isOpen
                    ? "mx-2.5 mt-2.5 mb-2 grid-rows-[1fr] opacity-100"
                    : "mx-2.5 my-0 grid-rows-[0fr] opacity-0",
                )}
              >
                <div className="overflow-hidden">
                  <div className="p-0.5">
                    <ul className="space-y-1">
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        const isActive = item.id === activeItemId;

                        return (
                          <li key={item.id}>
                            <Link
                              href={item.href}
                              onClick={onNavigate}
                              tabIndex={isOpen ? undefined : -1}
                              aria-current={isActive ? "page" : undefined}
                              className={cn(
                                "flex h-9 items-center gap-2.5 rounded-[50px] px-2.5 text-[13px] leading-none tracking-[-0.01em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                isActive
                                  ? "bg-sidebar-primary font-semibold text-sidebar-primary-foreground shadow-xs"
                                  : "font-medium text-sidebar-foreground/85 hover:bg-[#EEF5FC] hover:text-[#04264A] dark:hover:bg-sidebar-accent dark:hover:text-sidebar-accent-foreground",
                              )}
                            >
                              <Icon
                                className={cn(
                                  "size-4 shrink-0 transition-opacity",
                                  isActive ? "opacity-100" : "opacity-75",
                                )}
                                aria-hidden="true"
                              />
                              <span className="truncate">{item.label}</span>
                            </Link>

                            {isActive &&
                            item.children &&
                            item.children.length > 0 ? (
                              <ul className="mt-1.5 mr-1 ml-3 space-y-0.5 p-0.5">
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
                                        tabIndex={isOpen ? undefined : -1}
                                        aria-current={
                                          childActive ? "page" : undefined
                                        }
                                        className={cn(
                                          "flex h-8 items-center rounded-[50px] px-2.5 text-[12px] leading-none tracking-[-0.005em] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                          childActive
                                            ? "bg-[#EEF5FC] font-semibold text-[#04264A] dark:bg-sidebar-accent dark:text-sidebar-accent-foreground"
                                            : "text-muted-foreground hover:bg-[#EEF5FC]/70 hover:text-[#04264A] dark:hover:bg-sidebar-accent dark:hover:text-sidebar-accent-foreground",
                                        )}
                                      >
                                        <span className="truncate">
                                          {sub.label}
                                        </span>
                                      </Link>
                                    </li>
                                  );
                                })}
                              </ul>
                            ) : null}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
}
