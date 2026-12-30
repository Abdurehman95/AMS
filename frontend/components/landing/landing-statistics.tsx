"use client";

import { useEffect, useState } from "react";
import { ScrollReveal, useScrollReveal } from "@/components/landing/scroll-reveal";

interface PlatformStatistics {
  totalRegisteredAssets: number;
  completedMaintenanceCases: number;
  pendingRequests: number;
}

type StatsState =
  | { status: "loading" }
  | { status: "ready"; data: PlatformStatistics }
  | { status: "error" };

const REFRESH_INTERVAL_MS = 60_000;
const COUNT_UP_DURATION_MS = 1800;
const COUNT_UP_START_DELAY_MS = 180;
const NUMBER_FORMATTER = new Intl.NumberFormat("en-US");

const GEOMETRIC_PATTERN_SVG = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='512' height='360' viewBox='0 0 512 360'>
    <rect width='512' height='360' fill='#CFE5FF'/>
    <g fill='#BDD9FB'>
      <circle cx='64' cy='24' r='44'/>
      <circle cx='192' cy='24' r='44'/>
      <circle cx='320' cy='24' r='44'/>
      <circle cx='448' cy='24' r='44'/>
    </g>
    <g fill='#B5D4FA'>
      <path d='M20 136h44a44 44 0 0 1 44 44v0a44 44 0 0 1-44 44H20v-88z'/>
      <path d='M148 136h44a44 44 0 0 1 44 44v0a44 44 0 0 1-44 44h-44v-88z'/>
      <path d='M276 136h44a44 44 0 0 1 44 44v0a44 44 0 0 1-44 44h-44v-88z'/>
      <path d='M404 136h44a44 44 0 0 1 44 44v0a44 44 0 0 1-44 44h-44v-88z'/>
    </g>
    <g fill='#B1D1F9'>
      <path d='M20 360v-44a44 44 0 0 1 44-44h0a44 44 0 0 1 44 44v44H20z'/>
      <path d='M148 360v-44a44 44 0 0 1 44-44h0a44 44 0 0 1 44 44v44h-88z'/>
      <path d='M276 360v-44a44 44 0 0 1 44-44h0a44 44 0 0 1 44 44v44h-88z'/>
      <path d='M404 360v-44a44 44 0 0 1 44-44h0a44 44 0 0 1 44 44v44h-88z'/>
    </g>
  </svg>`,
)}")`;

function isValidCount(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function AnimatedStatNumber({
  target,
  active,
}: {
  target: number;
  active: boolean;
}) {
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    if (!active) {
      return;
    }

    const prefersReduced =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (target <= 0 || prefersReduced || typeof requestAnimationFrame === "undefined") {
      const frame = requestAnimationFrame(() => setDisplayValue(target));
      return () => cancelAnimationFrame(frame);
    }

    let rafId = 0;
    let startTime: number | null = null;
    let delayTimer: number | null = null;

    const resetFrame = requestAnimationFrame(() => {
      setDisplayValue(0);

      delayTimer = window.setTimeout(() => {
        const step = (now: number) => {
          if (startTime === null) {
            startTime = now;
          }
          const progress = Math.max(
            0,
            Math.min((now - startTime) / COUNT_UP_DURATION_MS, 1),
          );
          // Smooth gentle ease so 0 -> 1 -> 2 -> ... -> target ticks clearly
          const eased = 1 - Math.pow(1 - progress, 1.8);
          setDisplayValue(Math.round(target * eased));
          if (progress < 1) {
            rafId = requestAnimationFrame(step);
          }
        };

        rafId = requestAnimationFrame(step);
      }, COUNT_UP_START_DELAY_MS);
    });

    return () => {
      cancelAnimationFrame(resetFrame);
      if (delayTimer !== null) {
        window.clearTimeout(delayTimer);
      }
      cancelAnimationFrame(rafId);
    };
  }, [target, active]);

  return <>{NUMBER_FORMATTER.format(displayValue)}+</>;
}

export function LandingStatistics() {
  const [state, setState] = useState<StatsState>({ status: "loading" });
  const { ref: sectionRef, isVisible } = useScrollReveal<HTMLElement>({
    threshold: 0.1,
    rootMargin: "0px 0px -10px 0px",
  });

  useEffect(() => {
    let active = true;

    const loadStatistics = async () => {
      if (typeof fetch !== "function") {
        return;
      }
      try {
        const response = await fetch("/api/public/statistics", {
          method: "GET",
          headers: { Accept: "application/json" },
          cache: "no-store",
        });
        if (!response.ok) {
          throw new Error("Statistics unavailable");
        }
        const raw = (await response.json()) as Record<string, unknown>;
        if (
          !isValidCount(raw.totalRegisteredAssets) ||
          !isValidCount(raw.completedMaintenanceCases) ||
          !isValidCount(raw.pendingRequests)
        ) {
          throw new Error("Invalid statistics payload");
        }
        if (active) {
          setState({
            status: "ready",
            data: {
              totalRegisteredAssets: Math.floor(raw.totalRegisteredAssets),
              completedMaintenanceCases: Math.floor(raw.completedMaintenanceCases),
              pendingRequests: Math.floor(raw.pendingRequests),
            },
          });
        }
      } catch {
        if (active) {
          setState((prev) => (prev.status === "ready" ? prev : { status: "error" }));
        }
      }
    };

    void loadStatistics();

    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void loadStatistics();
      }
    }, REFRESH_INTERVAL_MS);

    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, []);

  const items: ReadonlyArray<{ label: string; value: number | null }> = [
    {
      label: "Total Registered Assets",
      value: state.status === "ready" ? state.data.totalRegisteredAssets : null,
    },
    {
      label: "Maintenance Cases",
      value:
        state.status === "ready" ? state.data.completedMaintenanceCases : null,
    },
    {
      label: "Pending Requests",
      value: state.status === "ready" ? state.data.pendingRequests : null,
    },
  ];

  return (
    <section
      ref={sectionRef}
      id="statistics"
      aria-label="Live platform statistics"
      className="relative w-full overflow-hidden bg-[#CFE5FF] py-16 transition-colors duration-200 dark:bg-[#0D1A2D] sm:py-20 lg:py-24"
    >
      {/* Light-mode geometric pattern */}
      <div
        aria-hidden="true"
        style={{
          backgroundImage: GEOMETRIC_PATTERN_SVG,
          backgroundRepeat: "repeat-x",
          backgroundPosition: "center",
          backgroundSize: "auto 100%",
        }}
        className="pointer-events-none absolute inset-0 dark:opacity-15"
      />

      <div className="relative mx-auto max-w-[1160px] px-5 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 text-center md:grid-cols-3 md:gap-8">
          {items.map((item, index) => (
            <ScrollReveal
              key={item.label}
              delayMs={index * 80}
              className="flex flex-col items-center justify-center"
            >
              {state.status === "loading" ? (
                <div
                  aria-label={`Loading ${item.label}`}
                  className="h-[52px] w-28 animate-pulse rounded-xl bg-[#04264A]/12 dark:bg-white/15 sm:h-[60px] lg:h-[66px]"
                />
              ) : item.value !== null ? (
                <p className="text-[48px] leading-none font-bold tracking-[-0.03em] text-[#04264A] tabular-nums dark:text-white sm:text-[56px] lg:text-[64px]">
                  <AnimatedStatNumber target={item.value} active={isVisible} />
                </p>
              ) : (
                <p
                  aria-label={`${item.label} currently unavailable`}
                  className="text-[48px] leading-none font-bold tracking-[-0.03em] text-[#04264A]/65 tabular-nums dark:text-white/65 sm:text-[56px] lg:text-[64px]"
                >
                  —
                </p>
              )}

              <p className="mt-3 text-[16px] leading-snug font-semibold text-[#04264A] dark:text-sky-100 sm:text-[18px]">
                {item.label}
              </p>
            </ScrollReveal>
          ))}
        </div>
      </div>
    </section>
  );
}
