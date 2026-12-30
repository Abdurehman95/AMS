import type { ReactNode } from "react";
import { ScrollReveal } from "@/components/landing/scroll-reveal";
import { cn } from "@/lib/utils";

interface FeatureItem {
  title: string;
  description: string;
  icon: ReactNode;
}

const FEATURES: readonly FeatureItem[] = [
  {
    title: "Hardware Asset Management",
    description:
      "Register, assign, transfer, return, and retire physical IT equipment with unique tags and full history.",
    icon: (
      <svg viewBox="0 0 64 64" className="size-16" aria-hidden="true">
        <rect x="10" y="14" width="44" height="30" rx="5" fill="#1D74C8" />
        <rect x="14" y="18" width="36" height="22" rx="2" fill="#DCEBF8" />
        <path d="M22 48h20l3 4H19l3-4z" fill="#0756A5" />
        <rect x="28" y="44" width="8" height="4" fill="#04396E" />
        <circle cx="44" cy="24" r="9" fill="#F58220" />
        <path
          d="M40.5 24l2.5 2.5 4.8-5"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    title: "Control over asset lifecycles",
    description:
      "Govern every stage of hardware and software licenses, from receiving and allocation to compliant disposal.",
    icon: (
      <svg viewBox="0 0 64 64" className="size-16" aria-hidden="true">
        <circle
          cx="32"
          cy="32"
          r="21"
          fill="none"
          stroke="#F58220"
          strokeWidth="2.5"
          strokeDasharray="10 6"
        />
        <rect x="22" y="22" width="20" height="20" rx="3" fill="#1D74C8" />
        <path d="M22 28h20" stroke="#DCEBF8" strokeWidth="2.5" />
        <path d="M29 22h6v10l-3-2-3 2V22z" fill="#FFA048" />
        <circle cx="32" cy="11" r="3" fill="#0756A5" />
        <circle cx="53" cy="32" r="3" fill="#0756A5" />
        <circle cx="32" cy="53" r="3" fill="#0756A5" />
        <circle cx="11" cy="32" r="3" fill="#0756A5" />
      </svg>
    ),
  },
  {
    title: "Software License Management",
    description:
      "Track software products, entitlements, seat allocations, upcoming renewals, and expiration dates.",
    icon: (
      <svg viewBox="0 0 64 64" className="size-16" aria-hidden="true">
        <circle cx="24" cy="24" r="13" fill="#DCEBF8" stroke="#1D74C8" strokeWidth="3.5" />
        <circle cx="24" cy="24" r="5" fill="#F58220" />
        <path
          d="M34 34l16 16"
          stroke="#0756A5"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <path
          d="M44 44l5-5M48 48l5-5"
          stroke="#F58220"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </svg>
    ),
  },
  {
    title: "IT Support & Maintenance",
    description:
      "Coordinate support requests, technician assignments, workshop diagnostics, approvals, and repair logs.",
    icon: (
      <svg viewBox="0 0 64 64" className="size-16" aria-hidden="true">
        <path
          d="M42.5 14a11 11 0 0 0-9.7 16.2L15 48l5 5 17.8-17.8A11 11 0 0 0 51 21l-6 6-5-5 6-6a11 11 0 0 0-3.5-2z"
          fill="#1D74C8"
        />
        <circle cx="19" cy="49" r="3" fill="#DCEBF8" />
        <circle cx="21" cy="21" r="9" fill="#F58220" />
        <path
          d="M21 16v5l3 2"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    title: "Audit & compliance",
    description:
      "Stay audit-ready with immutable activity trails, role-based access control, and read-only oversight views.",
    icon: (
      <svg viewBox="0 0 64 64" className="size-16" aria-hidden="true">
        <rect x="16" y="10" width="30" height="42" rx="4" fill="#3B93E6" />
        <rect x="22" y="19" width="16" height="3" rx="1.5" fill="#DCEBF8" />
        <rect x="22" y="26" width="18" height="3" rx="1.5" fill="#DCEBF8" />
        <rect x="22" y="33" width="11" height="3" rx="1.5" fill="#DCEBF8" />
        <circle cx="44" cy="42" r="10" fill="#F58220" />
        <path
          d="M39.5 42l3 3 6-6"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    title: "Strategic decision-making",
    description:
      "Use live inventory counts, maintenance metrics, and executive reports to guide IT resource planning.",
    icon: (
      <svg viewBox="0 0 64 64" className="size-16" aria-hidden="true">
        <rect x="13" y="34" width="9" height="18" rx="2" fill="#8BC0F5" />
        <rect x="26" y="24" width="9" height="28" rx="2" fill="#1D74C8" />
        <rect x="39" y="14" width="9" height="38" rx="2" fill="#0756A5" />
        <path
          d="M15 26l14-9 14-6"
          fill="none"
          stroke="#F58220"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="15" cy="26" r="3.5" fill="#F58220" />
        <circle cx="29" cy="17" r="3.5" fill="#F58220" />
        <circle cx="43" cy="11" r="4.5" fill="#FFA048" />
      </svg>
    ),
  },
];

export function LandingFeatures() {
  return (
    <section
      id="features"
      className="bg-[#F4F8FD] py-16 transition-colors duration-200 dark:bg-[#0F172A] sm:py-20 lg:py-24"
    >
      <div className="mx-auto max-w-[1200px] px-5 sm:px-6 lg:px-8">
        <ScrollReveal className="mx-auto max-w-2xl text-center">
          <h2 className="text-[28px] leading-[1.18] font-bold tracking-[-0.025em] text-[#04264A] dark:text-white sm:text-[36px] lg:text-[42px]">
            Everything You Need to Manage Your IT Assets
          </h2>
        </ScrollReveal>

        <div className="relative mt-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature, index) => {
            const isTopRowDesktop = index < 3;
            const isLeftColDesktop = index % 3 === 0;
            const isTopRowTablet = index < 4;

            return (
              <ScrollReveal
                key={feature.title}
                delayMs={(index % 3) * 80}
                className={cn(
                  "group relative flex cursor-default flex-col items-center px-7 py-10 text-center transition-all duration-300 ease-out hover:z-10 hover:bg-white hover:shadow-[0_18px_40px_-20px_rgba(7,86,165,0.24)] motion-reduce:transition-none dark:hover:bg-slate-800/80 dark:hover:shadow-[0_18px_40px_-20px_rgba(2,6,23,0.65)] sm:px-10 sm:py-12",
                  // Mobile divider
                  index < FEATURES.length - 1 && "border-b border-[#D8E3F0] dark:border-slate-800",
                  // Tablet 2-col dividers
                  isTopRowTablet
                    ? "md:border-b md:border-[#D8E3F0] dark:md:border-slate-800"
                    : "md:border-b-0",
                  index % 2 === 0 && "md:border-r md:border-[#D8E3F0] dark:md:border-slate-800",
                  index % 2 === 1 && "md:border-r-0",
                  // Desktop 3-col dividers (matching ManageEngine AssetExplorer cross-hair grid)
                  isTopRowDesktop
                    ? "lg:border-b lg:border-[#D8E3F0] dark:lg:border-slate-800"
                    : "lg:border-b-0",
                  !isLeftColDesktop
                    ? "lg:border-l lg:border-[#D8E3F0] dark:lg:border-slate-800"
                    : "lg:border-l-0",
                  "lg:border-r-0",
                )}
              >
                {/* Subtle intersection dot at top-left of inner cells (desktop) */}
                {!isTopRowDesktop && !isLeftColDesktop ? (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-[4px] -left-[4px] hidden size-2 rounded-full bg-[#DCE6F5] dark:bg-slate-700 lg:block"
                  />
                ) : null}

                {/* Subtle end dots along the horizontal center divider (desktop) */}
                {!isTopRowDesktop && isLeftColDesktop ? (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-[4px] left-0 hidden size-2 rounded-full bg-[#DCE6F5] dark:bg-slate-700 lg:block"
                  />
                ) : null}
                {!isTopRowDesktop && index === 5 ? (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-[4px] right-0 hidden size-2 rounded-full bg-[#DCE6F5] dark:bg-slate-700 lg:block"
                  />
                ) : null}

                {/* Subtle top edge dots on vertical dividers (desktop) */}
                {isTopRowDesktop && !isLeftColDesktop ? (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-0 -left-[4px] hidden size-2 rounded-full bg-[#DCE6F5] dark:bg-slate-700 lg:block"
                  />
                ) : null}

                {/* Bottom accent bar revealed smoothly on hover */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute right-0 bottom-0 left-0 h-[3px] origin-center scale-x-0 bg-gradient-to-r from-[#0756A5] via-[#1D74C8] to-[#F58220] transition-transform duration-300 ease-out group-hover:scale-x-100 motion-reduce:transition-none"
                />

                <div className="mb-5 flex size-16 items-center justify-center transition-transform duration-300 ease-out group-hover:-translate-y-1.5 group-hover:scale-105 motion-reduce:transform-none motion-reduce:transition-none">
                  {feature.icon}
                </div>

                <h3 className="text-[18px] leading-snug font-bold tracking-[-0.015em] text-[#04264A] transition-colors duration-200 group-hover:text-[#0756A5] dark:text-white dark:group-hover:text-sky-400">
                  {feature.title}
                </h3>

                <p className="mt-2.5 max-w-[30ch] text-[14.5px] leading-relaxed text-[#4E5867] transition-colors duration-200 group-hover:text-[#252B35] dark:text-slate-300 dark:group-hover:text-slate-100">
                  {feature.description}
                </p>
              </ScrollReveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
