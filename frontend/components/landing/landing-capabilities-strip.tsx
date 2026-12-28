import { KeyRound, Monitor, ShieldCheck, Wrench } from "lucide-react";
import { ScrollReveal } from "@/components/landing/scroll-reveal";

const SOLUTIONS = [
  {
    title: "Hardware Inventory",
    description:
      "Centralize hardware registration, tracking, assignment, transfers, and disposal.",
    icon: Monitor,
  },
  {
    title: "Software Licensing",
    description:
      "Manage software products, license entitlements, allocations, and renewals.",
    icon: KeyRound,
  },
  {
    title: "Asset Accountability",
    description:
      "Track employee assignments, departmental ownership, and asset movement history.",
    icon: ShieldCheck,
  },
  {
    title: "IT Maintenance",
    description:
      "Coordinate internal support requests, workshop repairs, and maintenance history.",
    icon: Wrench,
  },
] as const;

export function LandingCapabilitiesStrip() {
  return (
    <section
      id="solutions"
      aria-label="Core platform capabilities"
      className="border-y border-[#E3E8EF] bg-[#F3F5F8] py-12 sm:py-14"
    >
      <div className="mx-auto grid max-w-[1200px] grid-cols-1 gap-5 px-5 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
        {SOLUTIONS.map((item, index) => {
          const Icon = item.icon;
          return (
            <ScrollReveal key={item.title} delayMs={index * 70}>
              <div className="h-full rounded-2xl border border-[#DCE2EA]/80 bg-white p-5 shadow-[0_6px_18px_-12px_rgba(37,43,53,0.12)] transition-shadow hover:shadow-[0_12px_28px_-14px_rgba(7,86,165,0.2)]">
                <span className="flex size-12 items-center justify-center rounded-[14px] bg-[#EEF5FC] text-[#0756A5] ring-1 ring-inset ring-[#DCE9F7]">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 text-[16px] font-semibold text-[#252B35]">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#4E5867]">
                  {item.description}
                </p>
              </div>
            </ScrollReveal>
          );
        })}
      </div>
    </section>
  );
}
