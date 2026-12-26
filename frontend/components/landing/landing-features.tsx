"use client";

import { useState } from "react";
import { AppWindow, Monitor, Pause, Play, Users, Wrench } from "lucide-react";
import { ScrollReveal } from "@/components/landing/scroll-reveal";
import { cn } from "@/lib/utils";

const FEATURES = [
  {
    index: "01",
    shortLabel: "Hardware",
    title: "Hardware Asset Management",
    icon: Monitor,
    summary:
      "Maintain complete visibility across enterprise laptops, workstations, servers, and networking hardware.",
    points: [
      "Hardware registration and asset identification",
      "Technical specs and warranty tracking",
      "Lifecycle status control and searchable register",
    ],
  },
  {
    index: "02",
    shortLabel: "Licenses",
    title: "Software License Management",
    icon: AppWindow,
    summary:
      "Control software product catalogs, license entitlements, seat capacity, and upcoming renewal cycles.",
    points: [
      "Software catalog and license registration",
      "User and device seat allocation tracking",
      "Expiration monitoring and approval-backed renewals",
    ],
  },
  {
    index: "03",
    shortLabel: "Tracking",
    title: "Asset Assignment and Tracking",
    icon: Users,
    summary:
      "Enforce accountable department and employee custody with verified handovers and asset returns.",
    points: [
      "Department-scoped custodian assignments",
      "Physical receipt confirmations and hardware returns",
      "Controlled inter-department transfers and audit history",
    ],
  },
  {
    index: "04",
    shortLabel: "Maintenance",
    title: "IT Support and Maintenance",
    icon: Wrench,
    summary:
      "Coordinate internal technical diagnostics, repair work orders, spare parts, and installation checks.",
    points: [
      "Custodian issue reporting and triage",
      "Work order inspections, diagnoses, and repairs",
      "Complete hardware and software service records",
    ],
  },
] as const;

type FeatureItem = (typeof FEATURES)[number];

function FeatureCard({ feature }: { feature: FeatureItem }) {
  const Icon = feature.icon;
  return (
    <article className="group relative flex w-[310px] shrink-0 flex-col overflow-hidden rounded-[16px] border border-[#DCE2EA] bg-white p-6 shadow-[0_4px_16px_rgba(37,43,53,0.03)] transition-all duration-300 hover:-translate-y-1 hover:border-[#0756A5]/45 hover:shadow-[0_18px_38px_rgba(7,86,165,0.10)] sm:w-[400px] sm:p-7 lg:w-[440px] motion-reduce:transition-none motion-reduce:hover:translate-y-0">
      <span
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#0756A5] via-[#0756A5] to-[#F58220] opacity-0 transition-opacity duration-300 group-hover:opacity-100"
      />

      <div className="flex items-start justify-between gap-4">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-[12px] bg-[#0756A5] text-white transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none">
          <Icon className="size-5" aria-hidden="true" />
        </span>

        <div className="flex items-center gap-2">
          <span className="rounded-full bg-[#F58220]/12 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-[#B85704] uppercase">
            {feature.shortLabel}
          </span>
          <span className="font-mono text-sm font-bold text-[#0756A5]">
            {feature.index}
          </span>
        </div>
      </div>

      <div className="mt-5 flex-1 space-y-2">
        <h3 className="text-[19px] font-semibold text-[#252B35] sm:text-[21px]">
          {feature.title}
        </h3>
        <p className="text-sm leading-relaxed text-[#525C6B] sm:text-[15px]">
          {feature.summary}
        </p>
      </div>

      <ul className="mt-6 space-y-2.5 border-t border-[#F3F5F8] pt-5 text-sm text-[#252B35]">
        {feature.points.map((point) => (
          <li key={point} className="flex items-start gap-2.5">
            <span
              aria-hidden="true"
              className="mt-2 size-1.5 shrink-0 rounded-full bg-[#F58220]"
            />
            <span>{point}</span>
          </li>
        ))}
      </ul>
    </article>
  );
}

export function LandingFeatures() {
  const [paused, setPaused] = useState(false);

  return (
    <section
      id="features"
      className="relative overflow-x-clip bg-white py-14 sm:py-20 lg:py-24"
    >
      <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-8 lg:px-12">
        <ScrollReveal variant="up">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl space-y-3">
              <p className="inline-flex items-center gap-2 text-xs font-semibold tracking-wider text-[#0756A5] uppercase">
                <span
                  aria-hidden="true"
                  className="size-1.5 rounded-full bg-[#F58220]"
                />
                <span>Platform Capabilities</span>
              </p>
              <h2 className="text-[28px] leading-tight font-bold tracking-tight text-[#252B35] sm:text-[36px] lg:text-[42px]">
                Everything You Need to Manage Your IT Assets
              </h2>
              <p className="text-base leading-relaxed text-[#525C6B]">
                Manage hardware, software licenses, assignments, and technical
                maintenance through centralized records and structured workflows.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setPaused((prev) => !prev)}
              aria-pressed={paused}
              aria-label={
                paused ? "Resume feature scrolling" : "Pause feature scrolling"
              }
              className="inline-flex w-fit shrink-0 items-center gap-2 rounded-[20px] border border-[#DCE2EA] bg-[#F3F5F8] px-4 py-2 text-xs font-semibold text-[#252B35] transition-colors hover:border-[#0756A5] hover:bg-white hover:text-[#0756A5] motion-reduce:hidden"
            >
              {paused ? (
                <>
                  <Play
                    className="size-3.5 text-[#0756A5]"
                    aria-hidden="true"
                  />
                  <span>Play</span>
                </>
              ) : (
                <>
                  <Pause
                    className="size-3.5 text-[#0756A5]"
                    aria-hidden="true"
                  />
                  <span>Pause</span>
                </>
              )}
            </button>
          </div>
        </ScrollReveal>
      </div>

      {/* Endless seamless autoscroll marquee */}
      <div
        className="features-marquee-viewport relative mt-10 w-full overflow-hidden py-3"
        aria-label="Assetra platform features showcase"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 z-10 w-10 bg-gradient-to-r from-white to-transparent sm:w-24 motion-reduce:hidden"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 z-10 w-10 bg-gradient-to-l from-white to-transparent sm:w-24 motion-reduce:hidden"
        />

        <div
          style={{ animationPlayState: paused ? "paused" : undefined }}
          className={cn(
            "animate-features-marquee flex w-max will-change-transform motion-reduce:w-full motion-reduce:transform-none",
          )}
        >
          {/* Primary track */}
          <div className="flex shrink-0 items-stretch gap-6 pr-6 motion-reduce:grid motion-reduce:w-full motion-reduce:grid-cols-1 motion-reduce:px-4 motion-reduce:pr-4 md:motion-reduce:grid-cols-2 lg:motion-reduce:mx-auto lg:motion-reduce:max-w-[1280px] lg:motion-reduce:px-12">
            {FEATURES.map((feature) => (
              <FeatureCard key={feature.title} feature={feature} />
            ))}
          </div>

          {/* Seamless duplicate track for endless loop */}
          <div
            aria-hidden="true"
            className="flex shrink-0 items-stretch gap-6 pr-6 motion-reduce:hidden"
          >
            {FEATURES.map((feature) => (
              <FeatureCard key={`clone-${feature.title}`} feature={feature} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
