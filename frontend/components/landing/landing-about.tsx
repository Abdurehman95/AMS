import { CheckCircle2, Eye, Layers, Shield } from "lucide-react";

const PRINCIPLES = [
  {
    title: "Centralized Management",
    description:
      "Unified single-pane view of all enterprise IT hardware assets, software licenses, and department allocations.",
    icon: Layers,
  },
  {
    title: "Operational Accountability",
    description:
      "Comprehensive chain of custody, assignment confirmations, hardware returns, and department audit records.",
    icon: CheckCircle2,
  },
  {
    title: "Lifecycle Visibility",
    description:
      "Real-time operational tracking from initial store procurement and intake through servicing and decommissioning.",
    icon: Eye,
  },
] as const;

export function LandingAbout() {
  return (
    <section id="about" className="bg-white py-14 sm:py-20 lg:py-24">
      <div className="mx-auto grid max-w-[1280px] items-start gap-10 px-4 sm:px-8 lg:grid-cols-12 lg:gap-14 lg:px-12">
        {/* Left column */}
        <div className="space-y-5 lg:col-span-6">
          <p className="inline-flex items-center gap-2 text-xs font-semibold tracking-wider text-[#0756A5] uppercase">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-[#F58220]" />
            <span>About Assetra</span>
          </p>
          <h2 className="text-[28px] leading-tight font-bold tracking-tight text-[#252B35] sm:text-[36px] lg:text-[42px]">
            Built for Organizational Transparency and IT Governance
          </h2>
          <p className="text-base leading-relaxed text-[#525C6B]">
            Assetra consolidates organizational IT resource control into seven
            coordinated role workspaces. Instead of disconnected spreadsheets
            and informal handoffs, receiving officers, asset administrators,
            department custodians, IT support technicians, approving managers,
            and auditors collaborate over a single verified record of truth.
          </p>
          <p className="text-base leading-relaxed text-[#525C6B]">
            Every custody change, hardware repair, license seat allocation, and
            contract renewal passes through structured operational checks so
            leadership and oversight teams retain full visibility into active
            technology resources.
          </p>
          <div className="inline-flex items-center gap-2.5 rounded-xl border border-[#DCE2EA] bg-[#F3F5F8] px-4 py-3 text-sm font-medium text-[#252B35]">
            <Shield className="size-4.5 shrink-0 text-[#0756A5]" aria-hidden="true" />
            <span>
              Structured separation of duties across receiving, custody,
              servicing, approval, and read-only audit oversight.
            </span>
          </div>
        </div>

        {/* Right column: 3 Core Principles */}
        <div className="space-y-4 lg:col-span-6">
          {PRINCIPLES.map((principle, idx) => {
            const Icon = principle.icon;
            return (
              <div
                key={principle.title}
                className="flex items-start gap-4 rounded-[14px] border border-[#DCE2EA] bg-[#F3F5F8]/55 p-5 sm:p-6"
              >
                <span className="flex size-11 shrink-0 items-center justify-center rounded-[10px] bg-white text-[#0756A5] ring-1 ring-[#DCE2EA]">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-[#9A4802]">
                      0{idx + 1}
                    </span>
                    <h3 className="text-lg font-semibold text-[#252B35]">
                      {principle.title}
                    </h3>
                  </div>
                  <p className="text-sm leading-relaxed text-[#525C6B]">
                    {principle.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

