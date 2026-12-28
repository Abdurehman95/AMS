import { Check, KeyRound, Monitor, RefreshCw, Wrench } from "lucide-react";
import { ScrollReveal } from "@/components/landing/scroll-reveal";
import { cn } from "@/lib/utils";

interface LifecycleStep {
  step: string;
  title: string;
  description: string;
  attention?: boolean;
}

interface LifecycleCardData {
  id: string;
  eyebrow: string;
  badge?: string;
  title: string;
  tone: "blue" | "orange";
  icon: typeof Monitor;
  column: 1 | 2;
  steps: readonly LifecycleStep[];
}

const LIFECYCLE_CARDS: readonly LifecycleCardData[] = [
  {
    id: "hardware-intake",
    eyebrow: "Hardware Asset Lifecycle",
    badge: "8 stages",
    title: "Intake, Registration & Assignment",
    tone: "blue",
    icon: Monitor,
    column: 1,
    steps: [
      {
        step: "01",
        title: "Receiving",
        description: "Hardware arrives and is logged at the point of intake.",
      },
      {
        step: "02",
        title: "Qualification",
        description: "Inspection and specification checks confirm readiness.",
      },
      {
        step: "03",
        title: "Registration",
        description: "Each unit is registered with a unique asset identity.",
      },
      {
        step: "04",
        title: "Assignment",
        description: "Assets are issued to employees or departments.",
      },
    ],
  },
  {
    id: "software-setup",
    eyebrow: "Software License Lifecycle",
    badge: "7 stages",
    title: "Setup & Seat Allocation",
    tone: "orange",
    icon: KeyRound,
    column: 2,
    steps: [
      {
        step: "01",
        title: "Product Setup",
        description: "The software product is defined in the central catalog.",
      },
      {
        step: "02",
        title: "License Registration",
        description: "Entitlements, quantities, and expiry dates are recorded.",
      },
      {
        step: "03",
        title: "Seat Allocation",
        description: "Available seats are allocated to authorized users.",
      },
      {
        step: "04",
        title: "Utilization",
        description: "Assigned software is tracked against its holder.",
      },
    ],
  },
  {
    id: "hardware-ops",
    eyebrow: "Hardware Operations",
    title: "Maintenance, Transfer & Disposal",
    tone: "blue",
    icon: Wrench,
    column: 1,
    steps: [
      {
        step: "05",
        title: "Utilization",
        description: "Active usage is tracked against the accountable owner.",
      },
      {
        step: "06",
        title: "Maintenance",
        description: "Workshop repairs and service history are recorded.",
        attention: true,
      },
      {
        step: "07",
        title: "Return / Transfer",
        description: "Assets move between employees, departments, or storage.",
      },
      {
        step: "08",
        title: "Disposal",
        description: "End-of-life assets are retired through a controlled process.",
        attention: true,
      },
    ],
  },
  {
    id: "software-renewal",
    eyebrow: "License Governance",
    title: "Monitoring, Renewal & Recovery",
    tone: "orange",
    icon: RefreshCw,
    column: 2,
    steps: [
      {
        step: "05",
        title: "Expiration Monitoring",
        description: "Upcoming expirations surface before they become gaps.",
        attention: true,
      },
      {
        step: "06",
        title: "Renewal",
        description: "Renewal activity extends entitlement coverage.",
        attention: true,
      },
      {
        step: "07",
        title: "Reallocation / Return",
        description: "Seats are recovered or reassigned to another employee.",
      },
    ],
  },
];

const BLUE_WAVE_PATTERN = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120' viewBox='0 0 120 120'>
    <g fill='none' stroke='#FFFFFF' stroke-opacity='0.04' stroke-width='2'>
      <circle cx='0' cy='60' r='22'/>
      <circle cx='0' cy='60' r='36'/>
      <circle cx='0' cy='60' r='50'/>
      <circle cx='120' cy='60' r='22'/>
      <circle cx='120' cy='60' r='36'/>
      <circle cx='120' cy='60' r='50'/>
      <circle cx='60' cy='0' r='22'/>
      <circle cx='60' cy='0' r='36'/>
      <circle cx='60' cy='120' r='22'/>
      <circle cx='60' cy='120' r='36'/>
    </g>
  </svg>`,
)}")`;

function LifecycleCard({
  card,
  delayMs,
}: {
  card: LifecycleCardData;
  delayMs: number;
}) {
  const Icon = card.icon;

  return (
    <ScrollReveal delayMs={delayMs} variant="up">
      <article className="group rounded-2xl bg-white p-6 shadow-[0_24px_50px_-22px_rgba(4,33,63,0.48)] transition-all duration-300 ease-out hover:-translate-y-1.5 hover:shadow-[0_30px_60px_-22px_rgba(4,33,63,0.58)] motion-reduce:transform-none motion-reduce:transition-none sm:p-7">
        <div className="flex items-start justify-between gap-3">
          <div className="relative flex size-12 items-center justify-center rounded-xl border border-[#252B35]/15 bg-[#FAFBFD] text-[#04264A] transition-colors group-hover:border-[#0756A5]/30">
            <Icon className="size-6 stroke-[1.75]" aria-hidden="true" />
            <span
              aria-hidden="true"
              className={cn(
                "absolute -right-1 -bottom-1 size-4 rounded-full border-2 border-white",
                card.tone === "orange" ? "bg-[#F58220]" : "bg-[#0756A5]",
              )}
            />
          </div>

          {card.badge ? (
            <span
              className={cn(
                "rounded-full px-3 py-1 text-[11.5px] font-semibold",
                card.tone === "orange"
                  ? "bg-[#FFF4E8] text-[#9A4802]"
                  : "bg-[#EEF5FC] text-[#0756A5]",
              )}
            >
              {card.badge}
            </span>
          ) : null}
        </div>

        <p
          className={cn(
            "mt-5 text-[11px] font-semibold tracking-[0.12em] uppercase",
            card.tone === "orange" ? "text-[#B85704]" : "text-[#0756A5]",
          )}
        >
          {card.eyebrow}
        </p>
        <h3 className="mt-1 text-[20px] leading-snug font-bold tracking-[-0.015em] text-[#04264A]">
          {card.title}
        </h3>

        <ul className="mt-5 space-y-3.5">
          {card.steps.map((step) => (
            <li key={step.step} className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className={cn(
                  "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full text-white",
                  step.attention ? "bg-[#F58220]" : "bg-[#0E9F6E]",
                )}
              >
                <Check className="size-3 stroke-[3]" />
              </span>
              <div className="min-w-0">
                <p className="text-[14px] leading-snug font-semibold text-[#252B35]">
                  <span className="mr-1.5 font-mono text-[11.5px] text-[#7B8794]">
                    {step.step}
                  </span>
                  {step.title}
                </p>
                <p className="mt-0.5 text-[13px] leading-relaxed text-[#4E5867]">
                  {step.description}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </article>
    </ScrollReveal>
  );
}

function LifecycleIllustration() {
  return (
    <svg
      viewBox="0 0 320 220"
      className="mx-auto mt-8 w-full max-w-[300px] lg:mx-0"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="screenGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#DCEBF8" stopOpacity="0.9" />
        </linearGradient>
      </defs>
      {/* Subtle architectural backdrop bars */}
      <rect x="34" y="34" width="60" height="128" rx="10" fill="#FFFFFF" fillOpacity="0.09" />
      <rect x="108" y="18" width="76" height="144" rx="10" fill="#FFFFFF" fillOpacity="0.12" />
      <rect x="198" y="48" width="84" height="114" rx="10" fill="#FFFFFF" fillOpacity="0.08" />

      {/* Central floating dashboard card */}
      <rect x="52" y="64" width="160" height="96" rx="12" fill="url(#screenGrad)" />
      <rect x="68" y="82" width="68" height="8" rx="4" fill="#0756A5" fillOpacity="0.85" />
      <rect x="68" y="98" width="128" height="6" rx="3" fill="#0756A5" fillOpacity="0.22" />
      <rect x="68" y="112" width="102" height="6" rx="3" fill="#0756A5" fillOpacity="0.22" />
      {/* Mini bars */}
      <rect x="68" y="130" width="18" height="18" rx="3" fill="#5BA4EC" />
      <rect x="94" y="124" width="18" height="24" rx="3" fill="#0756A5" />
      <rect x="120" y="134" width="18" height="14" rx="3" fill="#F58220" />
      <rect x="146" y="120" width="18" height="28" rx="3" fill="#0E9F6E" />

      {/* Floating donut ring */}
      <circle cx="242" cy="78" r="24" fill="none" stroke="#FFFFFF" strokeOpacity="0.28" strokeWidth="9" />
      <path
        d="M242 54 A24 24 0 0 1 266 78"
        fill="none"
        stroke="#F58220"
        strokeWidth="9"
        strokeLinecap="round"
      />
      <path
        d="M266 78 A24 24 0 0 1 230 98"
        fill="none"
        stroke="#38BDF8"
        strokeWidth="9"
        strokeLinecap="round"
      />

      {/* Floating check badge */}
      <circle cx="240" cy="148" r="20" fill="#F58220" />
      <path
        d="M231 148l6 6 12-12"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Ground line */}
      <rect x="24" y="176" width="272" height="6" rx="3" fill="#FFFFFF" fillOpacity="0.22" />
    </svg>
  );
}

export function LandingLifecycle() {
  const columnOne = LIFECYCLE_CARDS.filter((c) => c.column === 1);
  const columnTwo = LIFECYCLE_CARDS.filter((c) => c.column === 2);

  return (
    <section
      id="lifecycle"
      style={{
        backgroundImage: `${BLUE_WAVE_PATTERN}, linear-gradient(to bottom right, #04213F, #06325F, #04264A)`,
      }}
      className="relative overflow-x-clip rounded-t-[32px] bg-[#04264A] py-16 text-white sm:rounded-t-[44px] sm:py-20 lg:py-24"
    >
      <div className="mx-auto max-w-[1200px] px-5 sm:px-6 lg:px-8">
        <div className="grid items-start gap-12 lg:grid-cols-12 lg:gap-10">
          {/* Left sticky intro column */}
          <div className="lg:sticky lg:top-28 lg:col-span-4 lg:self-start">
            <ScrollReveal variant="left" className="text-center lg:text-left">
              <h2 className="text-[30px] leading-[1.12] font-bold tracking-[-0.025em] text-white sm:text-[38px] lg:text-[42px]">
                Two Lifecycles, One Source of Truth
              </h2>

              <p className="mt-4 max-w-md text-[15px] leading-relaxed text-[#DCEBFF] lg:max-w-none">
                Hardware assets and software licenses follow different paths
                through an organization. Assetra models each lifecycle
                separately, so visibility stays accurate at every stage.
              </p>

              <div className="mt-5 flex flex-wrap items-center justify-center gap-4 text-[12px] font-medium text-[#E6F1FF] lg:justify-start">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="size-2.5 rounded-full bg-[#0E9F6E] ring-2 ring-white/40"
                    aria-hidden="true"
                  />
                  <span>Standard stage</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="size-2.5 rounded-full bg-[#F58220] ring-2 ring-white/40"
                    aria-hidden="true"
                  />
                  <span>Monitored stage</span>
                </span>
              </div>

              <LifecycleIllustration />
            </ScrollReveal>
          </div>

          {/* Right staggered 2-column card stack */}
          <div className="grid items-start gap-6 md:grid-cols-2 lg:col-span-8 lg:gap-7">
            <div className="space-y-6 lg:space-y-7">
              {columnOne.map((card, index) => (
                <LifecycleCard
                  key={card.id}
                  card={card}
                  delayMs={index * 110}
                />
              ))}
            </div>

            <div className="space-y-6 md:mt-16 lg:space-y-7">
              {columnTwo.map((card, index) => (
                <LifecycleCard
                  key={card.id}
                  card={card}
                  delayMs={90 + index * 110}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
