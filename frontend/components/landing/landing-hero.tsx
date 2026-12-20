import Link from "next/link";
import {
  ArrowRight,
  AppWindow,
  Boxes,
  KeyRound,
  Lock,
  Monitor,
  ShieldCheck,
  Users,
  Wrench,
} from "lucide-react";
import { LandingSignInButton } from "@/components/landing/landing-sign-in-button";

const PREVIEW_ROWS = [
  {
    item: "Enterprise Workstation Series",
    category: "IT Hardware",
    custodian: "Engineering Unit",
    status: "Assigned",
    tone: "blue",
  },
  {
    item: "Core Productivity Suite",
    category: "Software License",
    custodian: "Operations Pool",
    status: "Active",
    tone: "blue",
  },
  {
    item: "Rack Network Switch Module",
    category: "Infrastructure",
    custodian: "IT Support Desk",
    status: "In Service",
    tone: "orange",
  },
] as const;

export function LandingHero() {
  return (
    <section
      id="home"
      className="bg-white py-12 sm:py-16 lg:py-24"
    >
      <div className="mx-auto grid max-w-[1280px] items-center gap-10 px-4 sm:px-8 lg:grid-cols-12 lg:gap-12 lg:px-12">
        {/* Left column (~45%) */}
        <div className="space-y-6 lg:col-span-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#DCE2EA] bg-[#F3F5F8] px-3 py-1">
            <span
              aria-hidden="true"
              className="size-2 rounded-full bg-[#F58220]"
            />
            <span className="text-[12px] font-semibold tracking-wider text-[#252B35] uppercase">
              IT Asset Management Platform
            </span>
          </div>

          <h1 className="text-[36px] leading-[1.1] font-bold tracking-tight sm:text-[44px] lg:text-[56px]">
            <span className="block text-[#252B35]">Manage Your IT Assets.</span>
            <span className="mt-1 block text-[#0756A5]">
              Simplify Your Operations.
            </span>
          </h1>

          <p className="max-w-xl text-base leading-relaxed text-[#525C6B] sm:text-lg lg:text-[19px]">
            Centralize your hardware inventory, software licenses, asset
            assignments, and maintenance activities in one organized platform,
            from acquisition to retirement.
          </p>

          <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center">
            <LandingSignInButton
              label="Sign In to ITAM"
              className="px-6 py-3 text-[15px]"
            />
            <Link
              href="/features"
              className="inline-flex items-center justify-center gap-2 rounded-[9px] border border-[#DCE2EA] bg-white px-5 py-3 text-[15px] font-semibold text-[#252B35] transition-colors duration-200 hover:border-[#0756A5]/40 hover:bg-[#F3F5F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0756A5] motion-reduce:transition-none"
            >
              <span>Explore Features</span>
              <ArrowRight className="size-4 text-[#0756A5]" aria-hidden="true" />
            </Link>
          </div>

          <p className="flex items-center gap-2 text-xs font-medium text-[#525C6B]">
            <Lock className="size-3.5 text-[#0756A5]" aria-hidden="true" />
            <span>Secure access for authorized personnel.</span>
          </p>
        </div>

        {/* Right column (~55%): High-fidelity illustrative workspace mockup */}
        <div className="lg:col-span-7">
          <div
            aria-label="Illustrative ITAM desktop interface mockup"
            className="overflow-hidden rounded-[16px] border border-[#DCE2EA] bg-white shadow-[0_18px_48px_rgba(37,43,53,0.08)]"
          >
            {/* Top window bar */}
            <div className="flex items-center justify-between border-b border-[#DCE2EA] bg-[#F3F5F8] px-4 py-2.5">
              <div className="flex items-center gap-2">
                <span className="size-2.5 rounded-full bg-[#CBD3DF]" />
                <span className="size-2.5 rounded-full bg-[#CBD3DF]" />
                <span className="size-2.5 rounded-full bg-[#CBD3DF]" />
                <span className="ml-2 text-xs font-semibold text-[#252B35]">
                  ITAM Workspace Console
                </span>
              </div>
              <span className="rounded-md border border-[#DCE2EA] bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#525C6B]">
                Illustrative dashboard preview
              </span>
            </div>

            <div className="grid sm:grid-cols-12">
              {/* Mock left sidebar */}
              <div className="hidden border-r border-[#DCE2EA] bg-[#F3F5F8]/70 p-3 sm:col-span-4 sm:block">
                <div className="mb-3 flex items-center gap-2 rounded-lg bg-white px-2.5 py-2 shadow-2xs">
                  <span className="flex size-6 items-center justify-center rounded-md bg-[#0756A5] text-white">
                    <Monitor className="size-3.5" aria-hidden="true" />
                  </span>
                  <span className="text-xs font-bold text-[#252B35]">
                    IT Asset Portal
                  </span>
                </div>
                <div className="space-y-1 text-xs">
                  <div className="flex items-center gap-2 rounded-md bg-[#0756A5] px-2.5 py-1.5 font-semibold text-white">
                    <Boxes className="size-3.5" aria-hidden="true" />
                    <span>Overview</span>
                  </div>
                  <div className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-[#525C6B]">
                    <Monitor className="size-3.5 text-[#0756A5]" aria-hidden="true" />
                    <span>Hardware Register</span>
                  </div>
                  <div className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-[#525C6B]">
                    <KeyRound className="size-3.5 text-[#0756A5]" aria-hidden="true" />
                    <span>Software Licenses</span>
                  </div>
                  <div className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-[#525C6B]">
                    <Users className="size-3.5 text-[#0756A5]" aria-hidden="true" />
                    <span>Custody & Returns</span>
                  </div>
                  <div className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-[#525C6B]">
                    <Wrench className="size-3.5 text-[#0756A5]" aria-hidden="true" />
                    <span>IT Support Orders</span>
                  </div>
                  <div className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-[#525C6B]">
                    <ShieldCheck className="size-3.5 text-[#0756A5]" aria-hidden="true" />
                    <span>Audit & Reports</span>
                  </div>
                </div>
              </div>

              {/* Mock main content area */}
              <div className="space-y-4 bg-white p-4 sm:col-span-8">
                {/* Mock KPI row */}
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="rounded-xl border border-[#DCE2EA] bg-[#F3F5F8]/60 p-2.5">
                    <div className="flex items-center justify-between text-[11px] font-medium text-[#525C6B]">
                      <span>Hardware</span>
                      <Monitor className="size-3.5 text-[#0756A5]" aria-hidden="true" />
                    </div>
                    <div className="mt-1.5 h-2 w-16 rounded-full bg-[#0756A5]/85" />
                    <p className="mt-1.5 text-[11px] font-semibold text-[#252B35]">
                      Tagged & Tracked
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#DCE2EA] bg-[#F3F5F8]/60 p-2.5">
                    <div className="flex items-center justify-between text-[11px] font-medium text-[#525C6B]">
                      <span>Licenses</span>
                      <AppWindow className="size-3.5 text-[#0756A5]" aria-hidden="true" />
                    </div>
                    <div className="mt-1.5 h-2 w-14 rounded-full bg-[#0756A5]/70" />
                    <p className="mt-1.5 text-[11px] font-semibold text-[#252B35]">
                      Seat Entitlements
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#DCE2EA] bg-[#F3F5F8]/60 p-2.5">
                    <div className="flex items-center justify-between text-[11px] font-medium text-[#525C6B]">
                      <span>Maintenance</span>
                      <Wrench className="size-3.5 text-[#F58220]" aria-hidden="true" />
                    </div>
                    <div className="mt-1.5 h-2 w-12 rounded-full bg-[#F58220]/85" />
                    <p className="mt-1.5 text-[11px] font-semibold text-[#252B35]">
                      Work Orders
                    </p>
                  </div>
                </div>

                {/* Mock structured data table */}
                <div className="overflow-hidden rounded-xl border border-[#DCE2EA]">
                  <div className="grid grid-cols-12 border-b border-[#DCE2EA] bg-[#F3F5F8] px-3 py-2 text-[11px] font-semibold text-[#252B35]">
                    <span className="col-span-5">Resource Class</span>
                    <span className="col-span-4">Unit</span>
                    <span className="col-span-3 text-right">State</span>
                  </div>
                  <div className="divide-y divide-[#DCE2EA]">
                    {PREVIEW_ROWS.map((row) => (
                      <div
                        key={row.item}
                        className="grid grid-cols-12 items-center px-3 py-2 text-xs"
                      >
                        <div className="col-span-5 min-w-0 pr-2">
                          <p className="truncate font-medium text-[#252B35]">
                            {row.item}
                          </p>
                          <p className="truncate text-[10px] text-[#525C6B]">
                            {row.category}
                          </p>
                        </div>
                        <span className="col-span-4 truncate text-[11px] text-[#525C6B]">
                          {row.custodian}
                        </span>
                        <div className="col-span-3 flex justify-end">
                          <span
                            className={
                              row.tone === "orange"
                                ? "inline-flex items-center gap-1 rounded-full bg-[#F58220]/15 px-2 py-0.5 text-[10px] font-semibold text-[#9A4802]"
                                : "inline-flex items-center gap-1 rounded-full bg-[#0756A5]/10 px-2 py-0.5 text-[10px] font-semibold text-[#0756A5]"
                            }
                          >
                            {row.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Mock lifecycle progress indicators */}
                <div className="space-y-2 rounded-xl border border-[#DCE2EA] bg-[#F3F5F8]/50 p-3">
                  <div className="flex items-center justify-between text-[11px] font-medium text-[#252B35]">
                    <span>Hardware Custody Verification</span>
                    <span className="text-[#0756A5]">Controlled</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#DCE2EA]">
                    <div className="h-full w-4/5 rounded-full bg-[#0756A5]" />
                  </div>
                  <div className="flex items-center justify-between pt-1 text-[11px] font-medium text-[#252B35]">
                    <span>License Renewal Readiness</span>
                    <span className="text-[#9A4802]">Monitored</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#DCE2EA]">
                    <div className="h-full w-2/3 rounded-full bg-[#F58220]" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

