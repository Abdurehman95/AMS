"use client";

import { Fragment } from "react";
import Image from "next/image";
import { ScrollReveal, useScrollReveal } from "@/components/landing/scroll-reveal";
import { cn } from "@/lib/utils";

const HEADLINE_LINES = [
  "A Centralized Approach to",
  "Organizational IT Asset",
  "Management",
] as const;

const ABOUT_POINTS = [
  {
    label: "Centralized Management",
    detail: "hardware assets and software licenses in one organized platform.",
  },
  {
    label: "Operational Accountability",
    detail: "clear employee assignments, ownership, and approval workflows.",
  },
  {
    label: "Lifecycle Visibility",
    detail: "structured history from receiving and maintenance to disposal.",
  },
] as const;

const REVEAL_BASE =
  "transition-[transform,opacity] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-[transform,opacity] motion-reduce:translate-x-0 motion-reduce:translate-y-0 motion-reduce:opacity-100 motion-reduce:transition-none";

export function LandingAbout() {
  const { ref: copyRef, isVisible: copyVisible } = useScrollReveal<HTMLDivElement>({
    threshold: 0.14,
    rootMargin: "0px 0px -32px 0px",
  });

  const blockReveal = (
    delayMs: number,
    extraClass: string,
    hiddenClass = "translate-y-5 opacity-0",
  ) => ({
    style: { transitionDelay: `${copyVisible ? delayMs : 0}ms` },
    className: cn(
      REVEAL_BASE,
      copyVisible ? "translate-x-0 translate-y-0 opacity-100" : hiddenClass,
      extraClass,
    ),
  });

  return (
    <section
      id="about"
      className="relative overflow-x-clip border-b-[10px] border-[#FFA048] bg-[#D1E7FE] py-16 transition-colors duration-200 dark:bg-[#0F1D32] sm:py-20 lg:py-24"
    >
      <div className="mx-auto grid max-w-[1200px] items-center gap-10 px-5 sm:px-6 lg:grid-cols-12 lg:gap-14 lg:px-8">
        {/* Left composite team cutout matching background seamlessly */}
        <ScrollReveal
          variant="scale"
          threshold={0.14}
          rootMargin="0px 0px -32px 0px"
          className="lg:col-span-6"
        >
          <div className="relative mx-auto aspect-square w-full max-w-[520px] overflow-hidden rounded-3xl dark:ring-1 dark:ring-white/15 dark:shadow-[0_24px_56px_-22px_rgba(2,6,23,0.75)]">
            <Image
              src="/images/about-team-composite.jpg"
              alt="Assetra IT asset managers and technicians collaborating across connected workflows"
              fill
              sizes="(max-width: 1024px) 100vw, 520px"
              className="object-contain object-center"
            />
          </div>
        </ScrollReveal>

        {/* Right editorial content with choreographed masked-line + staggered reveal */}
        <div ref={copyRef} className="space-y-4 lg:col-span-6">
          <h2 className="text-[30px] leading-[1.14] font-bold tracking-[-0.025em] text-[#04264A] dark:text-white sm:text-[38px] lg:text-[42px]">
            {HEADLINE_LINES.map((line, index) => (
              <Fragment key={line}>
                <span className="block overflow-hidden pb-[0.06em]">
                  <span
                    style={{
                      transitionDelay: `${copyVisible ? index * 85 : 0}ms`,
                    }}
                    className={cn(
                      "block",
                      REVEAL_BASE,
                      "duration-[800ms]",
                      copyVisible
                        ? "translate-y-0 opacity-100"
                        : "translate-y-[105%] opacity-0",
                    )}
                  >
                    {line}
                  </span>
                </span>
                {index < HEADLINE_LINES.length - 1 ? " " : null}
              </Fragment>
            ))}
          </h2>

          <p
            {...blockReveal(
              230,
              "text-[15.5px] leading-relaxed font-semibold text-[#04264A] dark:text-sky-200",
            )}
          >
            One unified platform connecting hardware, software, maintenance, and
            accountability.
          </p>

          <p
            {...blockReveal(
              310,
              "text-[15px] leading-relaxed text-[#252B35] dark:text-slate-300",
            )}
          >
            Assetra brings together seven role-specific workspaces so store
            officers, asset officers, custodians, technicians, managers, and
            auditors work from one verified source of truth.
          </p>

          <p
            {...blockReveal(
              385,
              "text-[15px] leading-relaxed text-[#252B35] dark:text-slate-300",
            )}
          >
            With{" "}
            <strong className="font-semibold text-[#04264A] dark:text-white">
              role-based access control
            </strong>{" "}
            and the built-in{" "}
            <strong className="font-semibold text-[#04264A] dark:text-white">
              AI IT Support Assistant
            </strong>
            , teams resolve issues faster, track every transfer and repair, and
            maintain accurate audit records without spreadsheets.
          </p>

          <div className="space-y-2 pt-1 text-[14.5px] text-[#252B35] dark:text-slate-300">
            <p
              {...blockReveal(
                455,
                "font-medium text-[#04264A] dark:text-sky-200",
              )}
            >
              What teams rely on every day:
            </p>
            <ul className="list-disc space-y-1.5 pl-5 marker:text-[#04264A] dark:marker:text-sky-400">
              {ABOUT_POINTS.map((point, index) => (
                <li
                  key={point.label}
                  {...blockReveal(
                    515 + index * 80,
                    "leading-relaxed",
                    "translate-x-4 opacity-0",
                  )}
                >
                  <strong className="font-semibold text-[#04264A] dark:text-white">
                    {point.label}
                  </strong>{" "}
                  — {point.detail}
                </li>
              ))}
            </ul>
          </div>

          <p
            {...blockReveal(
              760,
              "pt-1 text-[14.5px] leading-relaxed text-[#252B35] dark:text-slate-300",
            )}
          >
            Replace disconnected records with structured, auditable IT asset
            operations.
          </p>
        </div>
      </div>
    </section>
  );
}
