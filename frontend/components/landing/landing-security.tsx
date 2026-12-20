import { FileCheck2, KeyRound, Lock, ShieldCheck } from "lucide-react";
import { LandingSignInButton } from "@/components/landing/landing-sign-in-button";

const SECURITY_PILLARS = [
  {
    title: "Role-Based Access Control (RBAC)",
    description:
      "Users access strictly the operational workspaces and workflow actions authorized for their organizational role.",
    icon: ShieldCheck,
  },
  {
    title: "Enterprise Single Sign-On",
    description:
      "Centralized authentication integrated with enterprise identity services enforces verified access before entering any workspace.",
    icon: KeyRound,
  },
  {
    title: "Operational Auditability",
    description:
      "Key asset events, custody confirmations, renewals, and modifications are recorded to support internal audit trails.",
    icon: FileCheck2,
  },
] as const;

export function LandingSecurity() {
  return (
    <section
      aria-labelledby="security-heading"
      className="border-t border-[#DCE2EA] bg-[#F3F5F8] py-14 sm:py-20 lg:py-24"
    >
      <div className="mx-auto max-w-[1280px] px-4 sm:px-8 lg:px-12">
        <div className="rounded-[18px] border border-[#DCE2EA] bg-white p-6 shadow-xs sm:p-10 lg:p-12">
          <div className="flex flex-col justify-between gap-6 border-b border-[#DCE2EA] pb-8 lg:flex-row lg:items-end">
            <div className="max-w-2xl space-y-3">
              <p className="inline-flex items-center gap-2 text-xs font-semibold tracking-wider text-[#0756A5] uppercase">
                <Lock className="size-3.5 text-[#F58220]" aria-hidden="true" />
                <span>Security and Authorized Access</span>
              </p>
              <h2
                id="security-heading"
                className="text-[28px] leading-tight font-bold tracking-tight text-[#252B35] sm:text-[36px]"
              >
                Controlled Access Across Every Workspace
              </h2>
              <p className="text-base leading-relaxed text-[#525C6B]">
                Protected application routes, role-scoped operations, and
                accountability controls ensure IT hardware and software records
                remain restricted to authorized personnel.
              </p>
            </div>

            <div className="shrink-0">
              <LandingSignInButton
                label="Access Your Workspace"
                className="px-6 py-3 text-[15px]"
              />
            </div>
          </div>

          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {SECURITY_PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <div
                  key={pillar.title}
                  className="rounded-xl border border-[#DCE2EA] bg-[#F3F5F8]/55 p-5"
                >
                  <span className="flex size-10 items-center justify-center rounded-lg bg-[#0756A5]/10 text-[#0756A5]">
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 text-lg font-semibold text-[#252B35]">
                    {pillar.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#525C6B]">
                    {pillar.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

