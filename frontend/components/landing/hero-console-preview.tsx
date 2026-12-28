"use client";

import { useState } from "react";
import {
  BarChart3,
  Bell,
  KeyRound,
  LayoutGrid,
  Monitor,
  Search,
  Users,
  Wrench,
} from "lucide-react";
import { AssetraLogo } from "@/shared/components/branding/assetra-logo";
import { cn } from "@/lib/utils";

type PreviewTab = "overview" | "hardware" | "licenses" | "maintenance";

const PREVIEW_ASSETS = [
  { tag: "AST-2044", name: "Dell Latitude 7440", owner: "L. Mendes", status: "Assigned", tone: "blue" },
  { tag: "AST-2018", name: "Lenovo ThinkPad T14", owner: "R. Okafor", status: "Maintenance", tone: "orange" },
  { tag: "AST-1997", name: "HP EliteBook 850", owner: "S. Haddad", status: "Assigned", tone: "blue" },
  { tag: "AST-1963", name: "Dell OptiPlex 7010", owner: "IT Store", status: "Transfer", tone: "blue" },
  { tag: "AST-1951", name: "Apple MacBook Pro 14", owner: "M. Lindqvist", status: "Assigned", tone: "blue" },
] as const;

const PREVIEW_LICENSES = [
  { name: "Microsoft 365 E3", used: 412, total: 450, color: "bg-[#0756A5]" },
  { name: "Adobe Creative Cloud", used: 68, total: 80, color: "bg-[#F58220]" },
  { name: "Atlassian Jira", used: 120, total: 150, color: "bg-[#0756A5]" },
] as const;

const PREVIEW_TICKETS = [
  { ref: "TKT-1182", state: "In workshop", detail: "AST-2018 · A. Bello" },
  { ref: "TKT-1176", state: "Awaiting parts", detail: "AST-1963 · J. Novak" },
  { ref: "TKT-1171", state: "Scheduled", detail: "AST-1929 · A. Bello" },
] as const;

const SIDEBAR_ITEMS: ReadonlyArray<{ id: PreviewTab; label: string; icon: typeof LayoutGrid }> = [
  { id: "overview", label: "Overview", icon: LayoutGrid },
  { id: "hardware", label: "Hardware", icon: Monitor },
  { id: "licenses", label: "Licenses", icon: KeyRound },
  { id: "maintenance", label: "Maintenance", icon: Wrench },
];

export function HeroConsolePreview() {
  const [activeTab, setActiveTab] = useState<PreviewTab>("overview");

  return (
    <div
      className="relative overflow-hidden rounded-2xl border border-[#DCE2EA] bg-white shadow-[0_28px_60px_-24px_rgba(7,86,165,0.22),0_8px_24px_-12px_rgba(37,43,53,0.08)]"
      aria-label="Interactive Assetra console preview"
    >
      {/* Top chrome inside preview */}
      <div className="flex items-center justify-between gap-3 border-b border-[#EEF1F5] bg-[#FAFBFD] px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <AssetraLogo size={22} className="size-[22px]" />
          <span className="truncate text-[11.5px] font-semibold text-[#252B35]">
            Assetra
          </span>
          <span className="hidden text-[11px] text-[#7B8794] sm:inline">
            / Asset Management Console
          </span>
        </div>

        <div className="hidden items-center gap-1.5 rounded-full border border-[#DCE2EA] bg-white px-2.5 py-1 text-[10.5px] text-[#6B7785] sm:flex">
          <Search className="size-3" aria-hidden="true" />
          <span>Search assets, licenses…</span>
        </div>

        <div className="flex items-center gap-2">
          <span className="flex size-6 items-center justify-center rounded-full border border-[#DCE2EA] bg-white text-[#4E5867]">
            <Bell className="size-3" aria-hidden="true" />
          </span>
          <span className="flex size-6 items-center justify-center rounded-full bg-[#EEF5FC] text-[10px] font-semibold text-[#0756A5] ring-1 ring-[#DCE9F7]">
            IT
          </span>
        </div>
      </div>

      {/* Main body: mini icon sidebar + dynamic preview content */}
      <div className="flex min-h-[370px]">
        <div className="flex w-11 shrink-0 flex-col items-center gap-1.5 border-r border-[#EEF1F5] bg-[#FAFBFD] py-3">
          {SIDEBAR_ITEMS.map((item) => {
            const Icon = item.icon;
            const selected = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                title={item.label}
                aria-label={`Preview ${item.label}`}
                aria-pressed={selected}
                className={cn(
                  "flex size-7 items-center justify-center rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0756A5]",
                  selected
                    ? "bg-[#0756A5] text-white shadow-xs"
                    : "text-[#6B7785] hover:bg-[#EEF5FC] hover:text-[#0756A5]",
                )}
              >
                <Icon className="size-3.5" aria-hidden="true" />
              </button>
            );
          })}
          <span className="mt-auto flex size-7 items-center justify-center rounded-lg text-[#9AA5B1]">
            <Users className="size-3.5" aria-hidden="true" />
          </span>
          <span className="flex size-7 items-center justify-center rounded-lg text-[#9AA5B1]">
            <BarChart3 className="size-3.5" aria-hidden="true" />
          </span>
        </div>

        <div className="min-w-0 flex-1 space-y-3 p-3.5 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[12.5px] font-semibold text-[#252B35]">
                {activeTab === "overview" && "Asset overview"}
                {activeTab === "hardware" && "Hardware register"}
                {activeTab === "licenses" && "License allocation"}
                {activeTab === "maintenance" && "Workshop tickets"}
              </p>
              <p className="text-[10.5px] text-[#6B7785]">
                Organization-wide inventory status
              </p>
            </div>
            <span className="rounded-full border border-[#DCE2EA] bg-[#F8FAFC] px-2.5 py-0.5 text-[10px] font-medium text-[#4E5867]">
              This quarter
            </span>
          </div>

          {/* 4 non-truncated KPI cards */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              { label: "TOTAL ASSETS", value: "1,284", note: "+3.4%", tone: "text-[#0756A5]" },
              { label: "ASSIGNED", value: "1,042", note: "81%", tone: "text-[#0756A5]" },
              { label: "MAINTENANCE", value: "36", note: "12 open", tone: "text-[#B85704]" },
              { label: "LICENSES", value: "96", note: "4 renewing", tone: "text-[#B85704]" },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="rounded-xl border border-[#EAEEF4] bg-[#FCFDFE] px-2.5 py-2"
              >
                <p className="truncate text-[8.5px] font-semibold tracking-[0.06em] text-[#6B7785]">
                  {kpi.label}
                </p>
                <div className="mt-0.5 flex items-baseline justify-between gap-1">
                  <span className="text-[14px] font-bold tabular-nums text-[#252B35]">
                    {kpi.value}
                  </span>
                  <span className={cn("text-[9.5px] font-semibold", kpi.tone)}>
                    {kpi.note}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {(activeTab === "overview" || activeTab === "licenses") && (
            <div className="grid gap-2.5 sm:grid-cols-12">
              {activeTab === "overview" ? (
                <div className="rounded-xl border border-[#EAEEF4] bg-white p-2.5 sm:col-span-7">
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="text-[10.5px] font-semibold text-[#252B35]">
                      Asset utilization
                    </span>
                    <div className="flex items-center gap-2 text-[9px] text-[#6B7785]">
                      <span className="inline-flex items-center gap-1">
                        <span className="size-1.5 rounded-full bg-[#0756A5]" />
                        In use
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="size-1.5 rounded-full bg-[#F58220]" />
                        Idle
                      </span>
                    </div>
                  </div>
                  <svg
                    viewBox="0 0 240 72"
                    className="h-[68px] w-full"
                    role="img"
                    aria-label="Asset utilization trend chart"
                  >
                    <defs>
                      <linearGradient id="assetraArea" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#0756A5" stopOpacity="0.22" />
                        <stop offset="100%" stopColor="#0756A5" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M0 54 C30 50, 50 42, 80 44 C110 46, 130 30, 165 26 C195 22, 215 16, 240 12 L240 72 L0 72 Z"
                      fill="url(#assetraArea)"
                    />
                    <path
                      d="M0 54 C30 50, 50 42, 80 44 C110 46, 130 30, 165 26 C195 22, 215 16, 240 12"
                      fill="none"
                      stroke="#0756A5"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                    <path
                      d="M0 62 C40 60, 80 58, 120 60 C160 62, 200 56, 240 54"
                      fill="none"
                      stroke="#F58220"
                      strokeWidth="1.5"
                      strokeDasharray="3 3"
                    />
                  </svg>
                  <div className="mt-1 flex justify-between text-[8.5px] text-[#7B8794]">
                    <span>Jan</span>
                    <span>Mar</span>
                    <span>May</span>
                    <span>Jul</span>
                    <span>Sep</span>
                    <span>Nov</span>
                  </div>
                </div>
              ) : null}

              <div
                className={cn(
                  "rounded-xl border border-[#EAEEF4] bg-white p-2.5",
                  activeTab === "overview" ? "sm:col-span-5" : "sm:col-span-12",
                )}
              >
                <p className="mb-2 text-[10.5px] font-semibold text-[#252B35]">
                  License allocation
                </p>
                <div className="space-y-2">
                  {PREVIEW_LICENSES.map((lic) => {
                    const pct = Math.round((lic.used / lic.total) * 100);
                    return (
                      <div key={lic.name} className="space-y-0.5">
                        <div className="flex items-center justify-between text-[9.5px]">
                          <span className="truncate font-medium text-[#252B35]">
                            {lic.name}
                          </span>
                          <span className="tabular-nums text-[#6B7785]">
                            {lic.used}/{lic.total}
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EEF1F5]">
                          <div
                            className={cn("h-full rounded-full", lic.color)}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="mt-2.5 flex items-center gap-1.5 rounded-lg bg-[#FFF4E8] px-2 py-1 text-[9px] font-medium text-[#9A4802]">
                  <span className="size-1.5 shrink-0 rounded-full bg-[#F58220]" />
                  <span>4 licenses expiring within 30 days</span>
                </div>
              </div>
            </div>
          )}

          {(activeTab === "overview" || activeTab === "hardware") && (
            <div className="overflow-hidden rounded-xl border border-[#EAEEF4] bg-white">
              <div className="flex items-center justify-between border-b border-[#F1F4F8] px-2.5 py-1.5">
                <span className="text-[10.5px] font-semibold text-[#252B35]">
                  Recently updated assets
                </span>
                <span className="text-[9.5px] font-medium text-[#0756A5]">
                  View all
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[9.5px]">
                  <thead className="bg-[#FAFBFD] text-[8.5px] font-semibold tracking-[0.06em] text-[#6B7785] uppercase">
                    <tr>
                      <th className="px-2.5 py-1.5">Asset</th>
                      <th className="px-2.5 py-1.5">Name</th>
                      <th className="px-2.5 py-1.5">Assigned To</th>
                      <th className="px-2.5 py-1.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F4F8]">
                    {PREVIEW_ASSETS.slice(0, activeTab === "hardware" ? 5 : 4).map((row) => (
                      <tr key={row.tag}>
                        <td className="px-2.5 py-1.5 font-mono text-[9px] text-[#0756A5]">
                          {row.tag}
                        </td>
                        <td className="px-2.5 py-1.5 font-medium text-[#252B35]">
                          {row.name}
                        </td>
                        <td className="px-2.5 py-1.5 text-[#525C6B]">
                          {row.owner}
                        </td>
                        <td className="px-2.5 py-1.5">
                          <span
                            className={cn(
                              "inline-flex rounded-full px-2 py-0.5 text-[8.5px] font-semibold",
                              row.tone === "orange"
                                ? "bg-[#FFF4E8] text-[#9A4802]"
                                : "bg-[#EEF5FC] text-[#0756A5]",
                            )}
                          >
                            {row.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {(activeTab === "overview" || activeTab === "maintenance") && (
            <div className="grid gap-1.5 sm:grid-cols-3">
              {PREVIEW_TICKETS.map((t) => (
                <div
                  key={t.ref}
                  className="rounded-lg border border-[#EAEEF4] bg-[#FAFBFD] px-2 py-1.5"
                >
                  <p className="truncate text-[9px] font-semibold text-[#252B35]">
                    {t.ref} · {t.state}
                  </p>
                  <p className="truncate text-[8.5px] text-[#6B7785]">
                    {t.detail}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

