import { FileCheck2, KeyRound, Lock, ShieldCheck } from "lucide-react";
import { ScrollReveal } from "@/components/landing/scroll-reveal";

const SECURITY_PILLARS = [
  {
    title: "Role-Based Access Control",
    description:
      "Users receive access according to their assigned responsibilities and permissions.",
    icon: ShieldCheck,
  },
  {
    title: "Enterprise Authentication",
    description:
      "Application access is controlled through the platform's existing Keycloak-based authentication architecture.",
    icon: KeyRound,
  },
  {
    title: "Operational Auditability",
    description:
      "Accountability is supported by recorded business operations and relevant historical records.",
    icon: FileCheck2,
  },
] as const;

export function LandingSecurity() {
  return (
    <section
      id="security"
      aria-labelledby="security-heading"
      className="border-t border-[#E3E8EF] bg-[#F3F5F8] py-16 sm:py-20 lg:py-24"
    >
      <div className="mx-auto max-w-[1200px] px-5 sm:px-6 lg:px-8">
        <ScrollReveal className="mx-auto max-w-2xl space-y-3 text-center">
          <h2
            id="security-heading"
            className="text-[28px] leading-tight font-bold tracking-[-0.025em] text-[#252B35] sm:text-[36px]"
          >
            Controlled Access. Responsible Operations.
          </h2>
          <p className="text-[15.5px] leading-relaxed text-[#4E5867]">
            Assetra uses role-based access and controlled operational workflows
            to support secure and accountable asset management.
          </p>
        </ScrollReveal>

        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {SECURITY_PILLARS.map((pillar, index) => {
            const Icon = pillar.icon;
            return (
              <ScrollReveal key={pillar.title} delayMs={index * 90}>
                <div className="h-full rounded-2xl border border-[#DCE2EA] bg-white p-6 shadow-[0_6px_18px_-14px_rgba(37,43,53,0.12)]">
                  <span className="flex size-12 items-center justify-center rounded-[14px] bg-[#EEF5FC] text-[#0756A5] ring-1 ring-inset ring-[#DCE9F7]">
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-5 text-[18px] font-semibold text-[#252B35]">
                    {pillar.title}
                  </h3>
                  <p className="mt-2 text-[14px] leading-relaxed text-[#4E5867]">
                    {pillar.description}
                  </p>
                </div>
              </ScrollReveal>
            );
          })}
        </div>

        <ScrollReveal delayMs={150}>
          <div className="mt-8 flex items-start gap-3.5 rounded-2xl border border-[#D4E2F2] bg-[#EEF5FC]/70 p-4 sm:items-center sm:px-6 sm:py-4">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#0756A5] ring-1 ring-[#DCE9F7]">
              <Lock className="size-4" aria-hidden="true" />
            </span>
            <p className="text-[13px] leading-relaxed text-[#334155]">
              Access control is enforced in the application itself — every
              user&apos;s view and actions are scoped to the responsibilities
              assigned to them. No certification, compliance standard, or automated
              threat detection is implied.
            </p>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
