import Image from "next/image";
import { ScrollReveal } from "@/components/landing/scroll-reveal";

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

export function LandingAbout() {
  return (
    <section
      id="about"
      className="relative overflow-x-clip border-b-[10px] border-[#FFA048] bg-[#D1E7FE] py-16 sm:py-20 lg:py-24"
    >
      <div className="mx-auto grid max-w-[1200px] items-center gap-10 px-5 sm:px-6 lg:grid-cols-12 lg:gap-14 lg:px-8">
        {/* Left composite team cutout matching background seamlessly */}
        <ScrollReveal variant="left" className="lg:col-span-6">
          <div className="relative mx-auto aspect-square w-full max-w-[520px]">
            <Image
              src="/images/about-team-composite.jpg"
              alt="Assetra IT asset managers and technicians collaborating across connected workflows"
              fill
              sizes="(max-width: 1024px) 100vw, 520px"
              className="object-contain object-center"
            />
          </div>
        </ScrollReveal>

        {/* Right editorial content */}
        <ScrollReveal variant="right" delayMs={100} className="space-y-4 lg:col-span-6">
          <h2 className="text-[30px] leading-[1.12] font-bold tracking-[-0.025em] text-[#04264A] sm:text-[38px] lg:text-[42px]">
            A Centralized Approach to Organizational IT Asset Management
          </h2>

          <p className="text-[15.5px] leading-relaxed font-semibold text-[#04264A]">
            One unified platform connecting hardware, software, maintenance, and
            accountability.
          </p>

          <p className="text-[15px] leading-relaxed text-[#252B35]">
            Assetra brings together seven role-specific workspaces so store
            officers, asset officers, custodians, technicians, managers, and
            auditors work from one verified source of truth.
          </p>

          <p className="text-[15px] leading-relaxed text-[#252B35]">
            With{" "}
            <strong className="font-semibold text-[#04264A]">
              role-based access control
            </strong>{" "}
            and the built-in{" "}
            <strong className="font-semibold text-[#04264A]">
              AI IT Support Assistant
            </strong>
            , teams resolve issues faster, track every transfer and repair, and
            maintain accurate audit records without spreadsheets.
          </p>

          <div className="space-y-2 pt-1 text-[14.5px] text-[#252B35]">
            <p className="font-medium text-[#04264A]">
              What teams rely on every day:
            </p>
            <ul className="list-disc space-y-1.5 pl-5 marker:text-[#04264A]">
              {ABOUT_POINTS.map((point) => (
                <li key={point.label} className="leading-relaxed">
                  <strong className="font-semibold text-[#04264A]">
                    {point.label}
                  </strong>{" "}
                  — {point.detail}
                </li>
              ))}
            </ul>
          </div>

          <p className="pt-1 text-[14.5px] leading-relaxed text-[#252B35]">
            Replace disconnected records with structured, auditable IT asset
            operations.
          </p>
        </ScrollReveal>
      </div>
    </section>
  );
}
