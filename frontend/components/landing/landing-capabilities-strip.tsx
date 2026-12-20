import { AppWindow, Monitor, Users, Wrench } from "lucide-react";

const CAPABILITIES = [
  {
    label: "Hardware Inventory",
    icon: Monitor,
  },
  {
    label: "Software Licensing",
    icon: AppWindow,
  },
  {
    label: "Asset Assignments",
    icon: Users,
  },
  {
    label: "IT Maintenance",
    icon: Wrench,
  },
] as const;

export function LandingCapabilitiesStrip() {
  return (
    <section
      aria-label="Core platform capabilities"
      className="border-y border-[#DCE2EA] bg-[#F3F5F8] py-5"
    >
      <div className="mx-auto grid max-w-[1280px] grid-cols-1 gap-4 px-4 sm:grid-cols-2 sm:px-8 lg:grid-cols-4 lg:px-12">
        {CAPABILITIES.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className="flex items-center gap-3 rounded-xl bg-white/80 px-4 py-3 ring-1 ring-[#DCE2EA]/80"
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#0756A5]/10 text-[#0756A5]">
                <Icon className="size-4.5" aria-hidden="true" />
              </span>
              <span className="text-sm font-semibold text-[#252B35]">
                {item.label}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

