"use client";

import { useState, type KeyboardEvent } from "react";
import { AppWindow, Monitor } from "lucide-react";
import { ScrollReveal, useScrollReveal } from "@/components/landing/scroll-reveal";
import { cn } from "@/lib/utils";

type LifecycleTrack = "hardware" | "software";

interface LifecycleStage {
  step: number;
  title: string;
  actor: string;
  detail: string;
  outcome: string;
}

const HARDWARE_STAGES: readonly LifecycleStage[] = [
  {
    step: 1,
    title: "Acquisition & Receiving",
    actor: "IT Receiving",
    detail:
      "Store officers log purchase or donation shipments with hardware manufacturer, model, serial number, and intake condition, then verify physical arrival.",
    outcome: "Verified intake enters Asset Officer qualification.",
  },
  {
    step: 2,
    title: "Registration & Tagging",
    actor: "IT Asset Management",
    detail:
      "Asset officers qualify items as fixed assets, assign unique asset tags, and record technical specs including CPU, RAM, storage, OS, network identity, and warranty.",
    outcome: "Asset enters inventory as AVAILABLE with initial condition history.",
  },
  {
    step: 3,
    title: "Assignment & Deployment",
    actor: "Asset Officer & Custodian",
    detail:
      "Equipment is issued to an eligible department custodian, who inspects and confirms physical custody receipt in their workspace.",
    outcome: "Custody becomes ACTIVE with accountable department tracking.",
  },
  {
    step: 4,
    title: "Maintenance & Support",
    actor: "IT Support & Manager",
    detail:
      "Custodians submit maintenance issues; IT support technicians diagnose faults, record repairs and parts used, escalate major repairs if needed, and complete service.",
    outcome: "Condition updated and asset returned safely to operation.",
  },
  {
    step: 5,
    title: "Transfer & Reassignment",
    actor: "Custodian, Manager & Officer",
    detail:
      "Custodians or asset officers submit transfers or asset return requests; managers authorize transfers and destination custodians confirm handover.",
    outcome: "Custody chain updates cleanly with historical continuity.",
  },
  {
    step: 6,
    title: "Retirement & Disposal",
    actor: "Asset Officer, Manager & Auditor",
    detail:
      "End-of-life hardware undergoes formal disposal request, managerial authorization, final execution, and immutable audit logging.",
    outcome: "Hardware transitions to DISPOSED with full compliance trace.",
  },
];

const SOFTWARE_STAGES: readonly LifecycleStage[] = [
  {
    step: 1,
    title: "License Acquisition",
    actor: "IT Receiving",
    detail:
      "Receiving records capture software purchase agreements, publisher details, license model, seat count, and initial intake verification.",
    outcome: "Verified software intake passes to licensing qualification.",
  },
  {
    step: 2,
    title: "Verification & Entitlement Registration",
    actor: "IT Asset Management",
    detail:
      "Asset officers qualify verified intake as SOFTWARE_LICENSE, catalog the product, and register purchased seat quantities, validity dates, and masked keys.",
    outcome: "Active or perpetual license pool is ready for allocation.",
  },
  {
    step: 3,
    title: "Seat Allocation & Deployment",
    actor: "Asset Officer & IT Support",
    detail:
      "Licenses are allocated to employees or hardware devices within available seat capacity while technicians log deployments on target machines.",
    outcome: "Allocated count updates automatically with device trace.",
  },
  {
    step: 4,
    title: "Usage & Compliance Tracking",
    actor: "IT Support & Auditor",
    detail:
      "Allocations and installations remain continuously visible. Unlinked installations requiring verification are flagged REVIEW_REQUIRED without false claims.",
    outcome: "Audit-ready seat utilization and compliance reporting.",
  },
  {
    step: 5,
    title: "Expiration & Renewal Monitoring",
    actor: "Asset Officer & Authorized Manager",
    detail:
      "Subscription entitlements approaching expiration surface proactive alerts so asset officers submit renewal requests with seat and cost justification.",
    outcome: "Managerial approval workflow gates renewal execution.",
  },
  {
    step: 6,
    title: "Renewal or Deprovisioning",
    actor: "IT Asset Management",
    detail:
      "Approved renewals extend dates and seat quantities while preserving prior history; unneeded seats are cleanly deallocated back to the pool.",
    outcome: "Continuous entitlement hygiene across fiscal cycles.",
  },
];

export function LandingLifecycle() {
  const [track, setTrack] = useState<LifecycleTrack>("hardware");
  const [selectedStep, setSelectedStep] = useState<number>(1);
  const { ref: timelineRef, isVisible: timelineVisible } =
    useScrollReveal<HTMLDivElement>({ threshold: 0.15 });

  const stages = track === "hardware" ? HARDWARE_STAGES : SOFTWARE_STAGES;
  const activeStage =
    stages.find((s) => s.step === selectedStep) ?? stages[0];

  const handleTrackChange = (next: LifecycleTrack) => {
    setTrack(next);
    setSelectedStep(1);
  };

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      handleTrackChange(track === "hardware" ? "software" : "hardware");
    }
  };

  return (
    <section id="lifecycle" className="overflow-x-clip bg-[#F3F5F8] py-14 sm:py-20 lg:py-24">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-8 lg:px-12">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <ScrollReveal variant="up" className="max-w-2xl space-y-3">
            <p className="inline-flex items-center gap-2 text-xs font-semibold tracking-wider text-[#0756A5] uppercase">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-[#F58220]" />
              <span>End-to-End Governance</span>
            </p>
            <h2 className="text-[28px] leading-tight font-bold tracking-tight text-[#252B35] sm:text-[36px] lg:text-[42px]">
              Interactive IT Asset Lifecycle
            </h2>
            <p className="text-base leading-relaxed text-[#525C6B]">
              Select a lifecycle track and click any stage to review how
              accountable records progress across roles.
            </p>
          </ScrollReveal>

          <ScrollReveal variant="up" delayMs={120}>
            <div
              role="tablist"
              aria-label="IT Asset Lifecycle type selector"
              className="inline-flex w-full rounded-[24px] border border-[#DCE2EA] bg-white p-1 sm:w-auto"
            >
              <button
                type="button"
                role="tab"
                id="tab-hardware-lifecycle"
                aria-selected={track === "hardware"}
                aria-controls="panel-lifecycle-detail"
                onClick={() => handleTrackChange("hardware")}
                onKeyDown={handleTabKeyDown}
                className={cn(
                  "flex flex-1 items-center justify-center gap-2 rounded-[20px] px-4 py-2 text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0756A5] motion-reduce:transition-none sm:flex-initial",
                  track === "hardware"
                    ? "bg-[#0756A5] text-white shadow-2xs"
                    : "text-[#252B35] hover:bg-[#F3F5F8]",
                )}
              >
                <Monitor className="size-4" aria-hidden="true" />
                <span>Hardware Asset Lifecycle</span>
              </button>
              <button
                type="button"
                role="tab"
                id="tab-software-lifecycle"
                aria-selected={track === "software"}
                aria-controls="panel-lifecycle-detail"
                onClick={() => handleTrackChange("software")}
                onKeyDown={handleTabKeyDown}
                className={cn(
                  "flex flex-1 items-center justify-center gap-2 rounded-[20px] px-4 py-2 text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0756A5] motion-reduce:transition-none sm:flex-initial",
                  track === "software"
                    ? "bg-[#0756A5] text-white shadow-2xs"
                    : "text-[#252B35] hover:bg-[#F3F5F8]",
                )}
              >
                <AppWindow className="size-4" aria-hidden="true" />
                <span>Software License Lifecycle</span>
              </button>
            </div>
          </ScrollReveal>
        </div>

        <div
          ref={timelineRef}
          id="panel-lifecycle-detail"
          role="tabpanel"
          aria-labelledby={
            track === "hardware"
              ? "tab-hardware-lifecycle"
              : "tab-software-lifecycle"
          }
          className={cn(
            "mt-10 rounded-[16px] border border-[#DCE2EA] bg-white p-5 shadow-xs transition-all duration-700 ease-out motion-reduce:translate-y-0 motion-reduce:opacity-100 motion-reduce:transition-none sm:p-8",
            timelineVisible
              ? "translate-y-0 opacity-100"
              : "translate-y-7 opacity-0",
          )}
        >
          {/* Desktop horizontal connected timeline */}
          <div className="relative hidden lg:block">
            <div
              aria-hidden="true"
              className="absolute top-5 right-10 left-10 h-0.5 origin-left bg-[#0756A5]/20 transition-transform duration-1000 ease-out motion-reduce:scale-x-100 motion-reduce:transition-none"
              style={{
                transform: timelineVisible ? "scaleX(1)" : "scaleX(0)",
                transitionDelay: "180ms",
              }}
            />
            <div className="relative grid grid-cols-6 gap-4">
              {stages.map((stage, idx) => {
                const isSelected = stage.step === activeStage.step;
                return (
                  <button
                    key={stage.step}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setSelectedStep(stage.step)}
                    style={{
                      transitionDelay: timelineVisible
                        ? `${120 + idx * 85}ms`
                        : "0ms",
                    }}
                    className={cn(
                      "group flex flex-col items-center rounded-xl p-1 text-center transition-all duration-500 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0756A5] motion-reduce:translate-y-0 motion-reduce:opacity-100 motion-reduce:transition-none",
                      timelineVisible
                        ? "translate-y-0 opacity-100"
                        : "translate-y-4 opacity-0",
                    )}
                  >
                    <span
                      className={cn(
                        "relative flex size-10 items-center justify-center rounded-full border-2 text-sm font-bold transition-all duration-200 motion-reduce:transition-none",
                        isSelected
                          ? "scale-105 border-[#0756A5] bg-[#0756A5] text-white shadow-sm"
                          : "border-[#0756A5]/35 bg-white text-[#0756A5] group-hover:scale-105 group-hover:border-[#0756A5]",
                      )}
                    >
                      {stage.step}
                      {isSelected ? (
                        <span
                          aria-hidden="true"
                          className="absolute -top-0.5 -right-0.5 size-3 rounded-full border-2 border-white bg-[#F58220]"
                        />
                      ) : null}
                    </span>
                    <span
                      className={cn(
                        "mt-3 text-sm leading-snug font-semibold",
                        isSelected ? "text-[#0756A5]" : "text-[#252B35]",
                      )}
                    >
                      {stage.title}
                    </span>
                    <span className="mt-1 text-xs text-[#525C6B]">
                      {stage.actor}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Mobile/tablet vertical connected timeline */}
          <div className="relative space-y-3 pl-6 lg:hidden">
            <div
              aria-hidden="true"
              className="absolute top-4 bottom-4 left-3 w-0.5 origin-top bg-[#0756A5]/25 transition-transform duration-1000 ease-out motion-reduce:scale-y-100 motion-reduce:transition-none"
              style={{
                transform: timelineVisible ? "scaleY(1)" : "scaleY(0)",
                transitionDelay: "150ms",
              }}
            />
            {stages.map((stage, idx) => {
              const isSelected = stage.step === activeStage.step;
              return (
                <button
                  key={stage.step}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelectedStep(stage.step)}
                  style={{
                    transitionDelay: timelineVisible
                      ? `${100 + idx * 75}ms`
                      : "0ms",
                  }}
                  className={cn(
                    "relative flex w-full items-start gap-3 rounded-xl border p-3 text-left transition-all duration-500 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0756A5] motion-reduce:translate-x-0 motion-reduce:opacity-100 motion-reduce:transition-none",
                    timelineVisible
                      ? "translate-x-0 opacity-100"
                      : "-translate-x-3 opacity-0",
                    isSelected
                      ? "border-[#0756A5] bg-[#F3F5F8]"
                      : "border-[#DCE2EA] bg-white",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                      isSelected
                        ? "bg-[#0756A5] text-white"
                        : "bg-[#0756A5]/10 text-[#0756A5]",
                    )}
                  >
                    {stage.step}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#252B35]">
                      {stage.title}
                    </p>
                    <p className="text-xs text-[#525C6B]">{stage.actor}</p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Stage Contextual Detail Panel */}
          <div
            key={`${track}-${activeStage.step}`}
            className="animate-stage-fade-in mt-6 rounded-xl border border-[#DCE2EA] bg-[#F3F5F8]/70 p-5 sm:mt-8 sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex items-center rounded-md bg-[#0756A5] px-2.5 py-0.5 text-xs font-semibold text-white">
                  Stage 0{activeStage.step}
                </span>
                <h3 className="text-lg font-semibold text-[#252B35] sm:text-xl">
                  {activeStage.title}
                </h3>
              </div>
              <span className="text-xs font-semibold text-[#525C6B]">
                Primary Workspace: {activeStage.actor}
              </span>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-[#252B35] sm:text-base">
              {activeStage.detail}
            </p>
            <p className="mt-3 flex items-center gap-2 text-xs font-semibold text-[#0756A5] sm:text-sm">
              <span aria-hidden="true" className="size-2 rounded-full bg-[#F58220]" />
              <span>Stage Outcome: {activeStage.outcome}</span>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

