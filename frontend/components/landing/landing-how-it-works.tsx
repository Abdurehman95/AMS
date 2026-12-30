"use client";

import { useScrollReveal } from "@/components/landing/scroll-reveal";
import { cn } from "@/lib/utils";

const STEPS = [
  {
    step: "1",
    title: "Register and Organize",
    description:
      "Record received hardware, software products, and license entitlements in a centralized system.",
  },
  {
    step: "2",
    title: "Assign and Manage",
    description:
      "Assign assets and software resources to authorized employees and departments.",
  },
  {
    step: "3",
    title: "Maintain and Track",
    description:
      "Manage maintenance requests, repairs, transfers, returns, and lifecycle activities.",
  },
  {
    step: "4",
    title: "Monitor and Report",
    description:
      "Review asset status, operational activities, accountability records, and management reports.",
  },
] as const;

export function LandingHowItWorks() {
  const { ref, isVisible } = useScrollReveal<HTMLElement>({
    threshold: 0.15,
    rootMargin: "0px 0px -20px 0px",
  });

  return (
    <section
      ref={ref}
      id="how-it-works"
      className="bg-white py-16 transition-colors duration-200 dark:bg-[#0B1220] sm:py-20 lg:py-24"
    >
      <div className="mx-auto max-w-[1200px] px-5 sm:px-6 lg:px-8">
        <div
          className={cn(
            "mx-auto max-w-2xl space-y-3 text-center transition-all duration-700 ease-out motion-reduce:translate-y-0 motion-reduce:opacity-100 motion-reduce:transition-none",
            isVisible
              ? "translate-y-0 opacity-100"
              : "translate-y-6 opacity-0",
          )}
        >
          <h2 className="text-[28px] leading-tight font-bold tracking-[-0.025em] text-[#04264A] dark:text-white sm:text-[36px] lg:text-[40px]">
            A Clearer Approach to IT Asset Management
          </h2>
          <p className="text-[15.5px] leading-relaxed text-[#4E5867] dark:text-slate-300">
            From receiving and registration to maintenance and reporting,
            Assetra brings essential asset management operations together.
          </p>
        </div>

        <div className="relative mt-14 sm:mt-16">
          {/* Base track line behind circles on desktop */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-7 right-[12.5%] left-[12.5%] hidden h-[3px] rounded-full bg-[#DCE9F7] dark:bg-slate-800 lg:block"
          />

          {/* Animated left-to-right progress line on desktop */}
          <div
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute top-7 right-[12.5%] left-[12.5%] hidden h-[3px] origin-left rounded-full bg-gradient-to-r from-[#04264A] via-[#1D74C8] to-[#56A8F5] transition-transform duration-[1300ms] ease-out motion-reduce:scale-x-100 motion-reduce:transition-none lg:block",
              isVisible ? "scale-x-100" : "scale-x-0",
            )}
          />

          <div className="grid gap-10 sm:grid-cols-2 sm:gap-x-8 sm:gap-y-12 lg:grid-cols-4 lg:gap-8">
            {STEPS.map((item, index) => {
              const stepDelay = index * 280;
              return (
                <div
                  key={item.step}
                  className="group relative flex flex-col items-center text-center"
                >
                  {/* Double-ringed numbered circle badge */}
                  <div
                    style={{ transitionDelay: `${stepDelay}ms` }}
                    className={cn(
                      "relative z-10 flex size-14 items-center justify-center rounded-full border-[3px] border-white bg-gradient-to-br from-[#2B82DA] to-[#04264A] text-[20px] font-bold text-white shadow-[0_8px_22px_-6px_rgba(4,38,74,0.42)] ring-2 ring-[#2B82DA]/55 transition-all duration-500 ease-out group-hover:scale-110 group-hover:ring-[#F58220]/70 motion-reduce:scale-100 motion-reduce:opacity-100 motion-reduce:transition-none dark:border-[#0B1220]",
                      isVisible
                        ? "scale-100 opacity-100"
                        : "scale-50 opacity-0",
                    )}
                  >
                    {item.step}
                  </div>

                  {/* Open borderless title & description */}
                  <div
                    style={{ transitionDelay: `${stepDelay + 120}ms` }}
                    className={cn(
                      "mt-6 max-w-[26ch] transition-all duration-600 ease-out motion-reduce:translate-y-0 motion-reduce:opacity-100 motion-reduce:transition-none",
                      isVisible
                        ? "translate-y-0 opacity-100"
                        : "translate-y-5 opacity-0",
                    )}
                  >
                    <h3 className="text-[18px] leading-snug font-bold tracking-[-0.015em] text-[#04264A] transition-colors duration-200 group-hover:text-[#1D74C8] dark:text-white dark:group-hover:text-sky-400">
                      {item.title}
                    </h3>
                    <p className="mt-2.5 text-[14.5px] leading-relaxed text-[#4E5867] dark:text-slate-300">
                      {item.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
