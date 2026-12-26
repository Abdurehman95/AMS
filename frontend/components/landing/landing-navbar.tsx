"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Monitor } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { LandingSignInButton } from "@/components/landing/landing-sign-in-button";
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

export function LandingNavbar() {
  const pathname = usePathname() || "/";
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 8);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={cn(
        "sticky top-0 z-40 w-full border-b border-[#DCE2EA] bg-white transition-shadow duration-200 motion-reduce:transition-none",
        scrolled && "shadow-[0_4px_16px_rgba(37,43,53,0.06)]",
      )}
    >
      <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-4 px-4 sm:px-8 md:h-[78px] lg:px-12">
        <Link
          href="/"
          className="flex min-w-0 items-center gap-3 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0756A5]"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-[#0756A5] text-white">
            <Monitor className="size-5" aria-hidden="true" />
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="text-base font-bold tracking-tight text-[#252B35]">
              Assetra
            </span>
            <span className="hidden truncate text-[12px] font-medium text-[#525C6B] sm:block">
              IT Asset Management System
            </span>
          </span>
        </Link>

        <nav
          aria-label="Landing navigation"
          className="hidden items-center gap-1 md:flex"
        >
          {LANDING_NAV_LINKS.map((item) => {
            const isActive = isNavItemActive(pathname, item.href);
            return (
              <Link
                key={item.id}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "relative rounded-md px-3.5 py-2 text-[15px] font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0756A5] motion-reduce:transition-none",
                  isActive
                    ? "font-semibold text-[#0756A5]"
                    : "text-[#252B35]/80 hover:text-[#0756A5]",
                )}
              >
                <span>{item.label}</span>
                {isActive ? (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-3.5 -bottom-0.5 flex items-center gap-1"
                  >
                    <span className="h-0.5 flex-1 rounded-full bg-[#0756A5]" />
                    <span className="size-1 rounded-full bg-[#F58220]" />
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <div className="hidden sm:block">
            <LandingSignInButton label="Sign In" className="px-4 py-2 text-[15px]" />
          </div>

          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger
              type="button"
              aria-label="Open navigation menu"
              className="inline-flex size-10 items-center justify-center rounded-[20px] border border-[#DCE2EA] bg-white text-[#252B35] hover:bg-[#F3F5F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0756A5] md:hidden"
            >
              <Menu className="size-5" aria-hidden="true" />
            </SheetTrigger>
            <SheetContent side="right" className="w-72 bg-white text-[#252B35]">
              <SheetHeader className="border-b border-[#DCE2EA] pb-4 text-left">
                <SheetTitle className="flex items-center gap-2.5 text-[#252B35]">
                  <span className="flex size-8 items-center justify-center rounded-lg bg-[#0756A5] text-white">
                    <Monitor className="size-4" aria-hidden="true" />
                  </span>
                  <span>Assetra Navigation</span>
                </SheetTitle>
              </SheetHeader>
              <nav
                aria-label="Mobile landing navigation"
                className="mt-4 flex flex-col gap-1 px-4"
              >
                {LANDING_NAV_LINKS.map((item) => {
                  const isActive = isNavItemActive(pathname, item.href);
                  return (
                    <Link
                      key={item.id}
                      href={item.href}
                      aria-current={isActive ? "page" : undefined}
                      onClick={() => setMobileOpen(false)}
                      className={cn(
                        "flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0756A5]",
                        isActive
                          ? "bg-[#F3F5F8] font-semibold text-[#0756A5]"
                          : "text-[#252B35] hover:bg-[#F3F5F8]",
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
                <div className="mt-4 border-t border-[#DCE2EA] pt-4">
                  <LandingSignInButton
                    label="Sign In"
                    className="w-full"
                    onNavigate={() => setMobileOpen(false)}
                  />
                </div>
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
