"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, Menu } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  MobileRolesAccordion,
  RolesMegaMenuPanel,
} from "@/components/landing/landing-roles-mega-menu";
import { LandingSignInButton } from "@/components/landing/landing-sign-in-button";
import { AssetraLogo } from "@/shared/components/branding/assetra-logo";
import { ThemeToggle } from "@/shared/components/ui/theme-toggle";
import { cn } from "@/lib/utils";

export const LANDING_NAV_LINKS = [
  { id: "home", label: "Home", href: "/" },
  { id: "features", label: "Features", href: "/features" },
  { id: "lifecycle", label: "Asset Lifecycle", href: "/lifecycle" },
  { id: "about", label: "About", href: "/about" },
] as const;

function isNavItemActive(pathname: string, href: string): boolean {
  if (href === "/") {
    return pathname === "/";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

function AssetraLogoMark({ size = "md" }: { size?: "sm" | "md" }) {
  return (
    <AssetraLogo
      size={size === "sm" ? 30 : 34}
      className={size === "sm" ? "size-[30px]" : "size-[34px]"}
    />
  );
}

export function LandingNavbar() {
  const pathname = usePathname() || "/";
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [rolesOpen, setRolesOpen] = useState(false);
  const navContainerRef = useRef<HTMLDivElement | null>(null);
  const rolesTriggerRef = useRef<HTMLButtonElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const clearCloseTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const openRolesMenu = () => {
    clearCloseTimer();
    setRolesOpen(true);
  };

  const scheduleCloseRolesMenu = () => {
    clearCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      setRolesOpen(false);
    }, 140);
  };

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    return () => clearCloseTimer();
  }, []);

  useEffect(() => {
    if (!rolesOpen) {
      return;
    }

    const onPointerDown = (event: MouseEvent | TouchEvent) => {
      const container = navContainerRef.current;
      if (container && !container.contains(event.target as Node)) {
        setRolesOpen(false);
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setRolesOpen(false);
        rolesTriggerRef.current?.focus();
      }
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [rolesOpen]);

  const renderDesktopLink = (item: (typeof LANDING_NAV_LINKS)[number]) => {
    const isActive = isNavItemActive(pathname, item.href);
    return (
      <Link
        key={item.id}
        href={item.href}
        aria-current={isActive ? "page" : undefined}
        onClick={() => setRolesOpen(false)}
        className={cn(
          "relative rounded-full px-4.5 py-2 text-[14px] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#04264A]",
          isActive && !rolesOpen
            ? "bg-[#04264A] font-semibold text-white shadow-[0_8px_20px_-10px_rgba(4,38,74,0.55)] dark:bg-sky-500 dark:text-slate-950"
            : "font-medium text-[#1E293B] hover:bg-[#F3F5F8] hover:text-[#04264A] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white",
        )}
      >
        <span>{item.label}</span>
        {isActive && !rolesOpen ? (
          <span
            aria-hidden="true"
            className="absolute -bottom-[3px] left-1/2 size-1.5 -translate-x-1/2 rounded-full bg-[#F58220] ring-2 ring-white dark:ring-slate-900"
          />
        ) : null}
      </Link>
    );
  };

  return (
    <header className="sticky top-0 z-40 w-full px-3 pt-3 sm:px-6 sm:pt-4">
      <div ref={navContainerRef} className="relative mx-auto max-w-[1200px]">
        <div
          className={cn(
            "flex h-16 items-center justify-between gap-4 rounded-full border border-white/90 bg-white/95 px-4 backdrop-blur-xl transition-all duration-200 sm:px-6 motion-reduce:transition-none dark:border-slate-700/80 dark:bg-slate-900/90",
            scrolled || rolesOpen
              ? "bg-white shadow-[0_14px_34px_-14px_rgba(4,38,74,0.34)] ring-1 ring-[#DCE2EA]/80 dark:bg-slate-900/95 dark:ring-slate-700/80"
              : "shadow-[0_12px_30px_-14px_rgba(4,38,74,0.28)] ring-1 ring-[#DCE2EA]/70 dark:ring-slate-700/70",
          )}
        >
          <Link
            href="/"
            onClick={(event) => {
              setRolesOpen(false);
              if (pathname === "/") {
                event.preventDefault();
                window.location.reload();
              }
            }}
            className="flex min-w-0 items-center gap-2.5 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0756A5]"
          >
            <AssetraLogoMark />
            <span className="truncate text-[17px] font-bold tracking-[-0.025em] text-[#0F172A] dark:text-white">
              Assetra
            </span>
          </Link>

          <nav
            aria-label="Landing navigation"
            className="hidden items-center gap-1 md:flex"
          >
            {renderDesktopLink(LANDING_NAV_LINKS[0])}
            {renderDesktopLink(LANDING_NAV_LINKS[1])}
            {renderDesktopLink(LANDING_NAV_LINKS[2])}

            <div
              onMouseEnter={openRolesMenu}
              onMouseLeave={scheduleCloseRolesMenu}
              className="relative"
            >
              <button
                ref={rolesTriggerRef}
                type="button"
                aria-expanded={rolesOpen}
                aria-controls="roles-mega-menu"
                onClick={() => {
                  clearCloseTimer();
                  setRolesOpen((prev) => !prev);
                }}
                onKeyDown={(event) => {
                  if (event.key === "ArrowDown" && !rolesOpen) {
                    event.preventDefault();
                    setRolesOpen(true);
                  }
                }}
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-4 py-2 text-[14px] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0756A5]",
                  rolesOpen
                    ? "bg-[#04264A] font-semibold text-white shadow-xs dark:bg-sky-500 dark:text-slate-950"
                    : "font-medium text-[#1E293B] hover:bg-[#F3F5F8] hover:text-[#04264A] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white",
                )}
              >
                <span>Roles</span>
                <ChevronDown
                  className={cn(
                    "size-3.5 transition-transform duration-200 motion-reduce:transition-none",
                    rolesOpen && "rotate-180",
                  )}
                  aria-hidden="true"
                />
              </button>
            </div>

            {renderDesktopLink(LANDING_NAV_LINKS[3])}
          </nav>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <div className="hidden sm:block">
              <LandingSignInButton
                label="Login"
                onNavigate={() => setRolesOpen(false)}
                className="rounded-full px-5 py-2 text-[14px] shadow-[0_8px_20px_-10px_rgba(4,38,74,0.55)] dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
              />
            </div>

            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger
                type="button"
                aria-label="Open navigation menu"
                className="inline-flex size-10 items-center justify-center rounded-full border border-[#DCE2EA] bg-white text-[#252B35] hover:bg-[#F3F5F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0756A5] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 md:hidden"
              >
                <Menu className="size-5" aria-hidden="true" />
              </SheetTrigger>
              <SheetContent
                side="right"
                className="w-[300px] overflow-y-auto bg-white text-[#252B35] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
              >
                <SheetHeader className="border-b border-[#DCE2EA] pb-4 text-left dark:border-slate-800">
                  <SheetTitle className="flex items-center gap-2.5 text-[#252B35] dark:text-white">
                    <AssetraLogoMark size="sm" />
                    <span>Assetra</span>
                  </SheetTitle>
                </SheetHeader>
                <nav
                  aria-label="Mobile landing navigation"
                  className="mt-4 flex flex-col gap-1.5 px-4 pb-6"
                >
                  {LANDING_NAV_LINKS.slice(0, 3).map((item) => {
                    const isActive = isNavItemActive(pathname, item.href);
                    return (
                      <Link
                        key={item.id}
                        href={item.href}
                        aria-current={isActive ? "page" : undefined}
                        onClick={() => setMobileOpen(false)}
                        className={cn(
                          "flex items-center justify-between rounded-[50px] px-4 py-2.5 text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0756A5]",
                          isActive
                            ? "bg-[#EEF5FC] font-semibold text-[#04264A] dark:bg-slate-800 dark:text-white"
                            : "font-medium text-[#252B35] hover:bg-[#F3F5F8] dark:text-slate-200 dark:hover:bg-slate-800/70 dark:hover:text-white",
                        )}
                      >
                        <span>{item.label}</span>
                        {isActive ? (
                          <span
                            aria-hidden="true"
                            className="size-2 rounded-full bg-[#F58220]"
                          />
                        ) : null}
                      </Link>
                    );
                  })}

                  <MobileRolesAccordion onNavigate={() => setMobileOpen(false)} />

                  {(() => {
                    const aboutItem = LANDING_NAV_LINKS[3];
                    const isActive = isNavItemActive(pathname, aboutItem.href);
                    return (
                      <Link
                        key={aboutItem.id}
                        href={aboutItem.href}
                        aria-current={isActive ? "page" : undefined}
                        onClick={() => setMobileOpen(false)}
                        className={cn(
                          "flex items-center justify-between rounded-[50px] px-4 py-2.5 text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0756A5]",
                          isActive
                            ? "bg-[#EEF5FC] font-semibold text-[#04264A] dark:bg-slate-800 dark:text-white"
                            : "font-medium text-[#252B35] hover:bg-[#F3F5F8] dark:text-slate-200 dark:hover:bg-slate-800/70 dark:hover:text-white",
                        )}
                      >
                        <span>{aboutItem.label}</span>
                        {isActive ? (
                          <span
                            aria-hidden="true"
                            className="size-2 rounded-full bg-[#F58220]"
                          />
                        ) : null}
                      </Link>
                    );
                  })()}

                  <div className="mt-4 border-t border-[#DCE2EA] pt-4 dark:border-slate-800">
                    <LandingSignInButton
                      label="Login"
                      className="w-full rounded-[50px] dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
                      onNavigate={() => setMobileOpen(false)}
                    />
                  </div>
                </nav>
              </SheetContent>
            </Sheet>
          </div>
        </div>

        {/* Desktop & tablet floating Roles Mega Menu panel */}
        {rolesOpen ? (
          <div
            id="roles-mega-menu"
            onMouseEnter={openRolesMenu}
            onMouseLeave={scheduleCloseRolesMenu}
            className="absolute top-full right-0 left-0 z-50 hidden pt-3 md:block"
          >
            <div className="w-full rounded-3xl border border-[#DCE2EA] bg-white p-6 shadow-[0_24px_60px_-20px_rgba(4,38,74,0.22)] transition-all duration-200 dark:border-slate-700 dark:bg-slate-900 dark:shadow-[0_24px_60px_-20px_rgba(2,6,23,0.75)] lg:p-8">
              <RolesMegaMenuPanel onNavigate={() => setRolesOpen(false)} />
            </div>
          </div>
        ) : null}
      </div>
    </header>
  );
}
