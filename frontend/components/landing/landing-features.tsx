import { AppWindow, Monitor, Users, Wrench } from "lucide-react";

const FEATURES = [
  {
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

export function LandingFeatures() {
  return (
    <section id="features" className="bg-white py-14 sm:py-20 lg:py-24">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-8 lg:px-12">
        <div className="max-w-2xl space-y-3">
          <p className="inline-flex items-center gap-2 text-xs font-semibold tracking-wider text-[#0756A5] uppercase">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-[#F58220]" />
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

        <div className="mt-10 grid gap-6 md:grid-cols-2">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <article
                key={feature.title}
                className="group rounded-[14px] border border-[#DCE2EA] bg-white p-6 transition-all duration-200 hover:-translate-y-1 hover:border-[#0756A5]/35 hover:shadow-[0_12px_30px_rgba(37,43,53,0.06)] motion-reduce:transition-none motion-reduce:hover:translate-y-0"
              >
                <div className="flex items-start gap-4">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-[10px] bg-[#0756A5] text-white">
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <div className="space-y-2">
                    <h3 className="text-[19px] font-semibold text-[#252B35] sm:text-[21px]">
                      {feature.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-[#525C6B]">
                      {feature.summary}
                    </p>
                  </div>
                </div>

                <ul className="mt-5 space-y-2 border-t border-[#F3F5F8] pt-4 text-sm text-[#252B35]">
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
          })}
        </div>
      </div>
    </section>
  );
}

