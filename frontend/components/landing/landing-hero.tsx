import Image from "next/image";
import Link from "next/link";
import { LandingSignInButton } from "@/components/landing/landing-sign-in-button";
import { ScrollReveal } from "@/components/landing/scroll-reveal";
import { AssetraLogo } from "@/shared/components/branding/assetra-logo";

const GEOMETRIC_TILES = [
  "rounded-full bg-[#1C5B99]/55",
  "rounded-full bg-[#1C5B99]/45",
  "rounded-full bg-[#1C5B99]/55",
  "rounded-full bg-[#1C5B99]/40",
  "rounded-full rounded-tr-none bg-[#174F88]/50",
  "rounded-full rounded-tr-none bg-[#174F88]/60",
  "rounded-full rounded-tr-none bg-[#174F88]/45",
  "rounded-full rounded-tr-none bg-[#174F88]/55",
  "rounded-b-full rounded-t-[8px] bg-[#124375]/60",
  "rounded-b-full rounded-t-[8px] bg-[#124375]/45",
  "rounded-b-full rounded-t-[8px] bg-[#124375]/55",
  "rounded-b-full rounded-t-[8px] bg-[#124375]/40",
  "rounded-[14px] bg-[#0E3864]/55",
  "rounded-[14px] bg-[#0E3864]/40",
  "rounded-[14px] bg-[#0E3864]/50",
  "rounded-[14px] bg-[#0E3864]/35",
] as const;

export function LandingHero() {
  return (
    <section
      id="home"
      className="relative isolate -mt-[76px] overflow-x-clip bg-gradient-to-br from-[#04213F] via-[#06325F] to-[#04264A] pt-28 pb-16 text-white sm:pt-32 sm:pb-20 lg:pt-36 lg:pb-24"
    >
      {/* Subtle ambient glow accents */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-[12%] -z-10 h-80 w-80 rounded-full bg-[#0E5AA7]/25 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-[8%] bottom-0 -z-10 h-72 w-72 rounded-full bg-[#F58220]/10 blur-3xl"
      />

      <div className="mx-auto grid max-w-[1200px] items-center gap-12 px-5 sm:px-6 lg:grid-cols-12 lg:gap-10 lg:px-8">
        {/* Left showcase: geometric grid + circular portrait + floating chart & mini dashboard laptop */}
        <ScrollReveal
          variant="scale"
          className="relative mx-auto w-full max-w-[460px] lg:col-span-6 lg:max-w-none"
        >
          <div className="relative mx-auto aspect-square w-full max-w-[420px]">
            {/* Decorative 4x4 geometric blue tile grid offset to the right */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-[6%] -right-[8%] grid w-[62%] grid-cols-4 gap-2 sm:-right-[12%]"
            >
              {GEOMETRIC_TILES.map((tileClass, index) => (
                <div key={index} className={`aspect-square ${tileClass}`} />
              ))}
            </div>

            {/* Circular portrait cutout */}
            <div className="relative z-10 h-full w-full overflow-hidden rounded-full border-[3px] border-white/15 bg-[#DCEBF8] shadow-[0_30px_70px_-24px_rgba(0,0,0,0.65)]">
              <Image
                src="/images/hero-it-specialist.jpg"
                alt="IT specialist managing enterprise assets in Assetra"
                fill
                priority
                sizes="(max-width: 768px) 90vw, 420px"
                className="object-cover object-top"
              />
            </div>

            {/* Floating mini bar chart chip (top-left) */}
            <div
              aria-hidden="true"
              className="absolute top-[6%] -left-[2%] z-20 w-[138px] rounded-xl border border-white/70 bg-white/95 p-3 shadow-[0_18px_40px_-14px_rgba(4,33,63,0.5)] backdrop-blur-sm sm:-left-[6%] sm:w-[152px]"
            >
              <div className="mb-2 flex items-center justify-between">
                <div className="flex items-center gap-1">
                  <span className="size-1.5 rounded-full bg-[#CBD5E1]" />
                  <span className="size-1.5 rounded-full bg-[#CBD5E1]" />
                  <span className="size-1.5 rounded-full bg-[#CBD5E1]" />
                </div>
                <span className="rounded bg-[#F58220] px-1.5 py-0.5 text-[8.5px] font-bold text-white shadow-xs">
                  Live
                </span>
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5">
                  <div className="h-2 flex-1 rounded-full bg-[#EEF5FC]">
                    <div className="h-2 w-[82%] rounded-full bg-[#0756A5]" />
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="h-2 flex-1 rounded-full bg-[#EEF5FC]">
                    <div className="h-2 w-[94%] rounded-full bg-[#1D74C8]" />
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="h-2 flex-1 rounded-full bg-[#EEF5FC]">
                    <div className="h-2 w-[66%] rounded-full bg-[#0756A5]" />
                  </div>
                </div>
              </div>
              <span className="absolute -top-2.5 right-8 rounded-md bg-[#FFA048] px-1.5 py-0.5 text-[8.5px] font-bold text-white shadow-sm">
                98%
              </span>
            </div>

            {/* Floating laptop dashboard preview (bottom-right) */}
            <div
              aria-hidden="true"
              className="absolute -right-[4%] -bottom-[4%] z-20 w-[228px] sm:-right-[12%] sm:w-[280px]"
            >
              <div className="overflow-hidden rounded-t-xl border-[4px] border-[#1E293B] bg-white shadow-[0_24px_48px_-14px_rgba(4,33,63,0.7)]">
                <div className="relative aspect-[2000/987] w-full bg-[#F8FAFC]">
                  <Image
                    src="/images/hero-dashboard-preview.jpg"
                    alt="Assetra System Administration Dashboard preview"
                    fill
                    sizes="280px"
                    className="object-cover object-top"
                  />
                </div>
              </div>
              {/* Laptop base lip */}
              <div className="mx-auto h-2 w-[108%] -translate-x-[4%] rounded-b-lg bg-gradient-to-b from-[#CBD5E1] to-[#94A3B8] shadow-md" />
            </div>
          </div>
        </ScrollReveal>

        {/* Right copy */}
        <ScrollReveal
          delayMs={120}
          variant="right"
          className="space-y-5 lg:col-span-6 lg:pl-4"
        >
          {/* Logo mark inside soft light-blue rounded tile */}
          <div className="inline-flex size-16 items-center justify-center rounded-2xl bg-[#DCEBF8] shadow-[0_12px_28px_-10px_rgba(0,0,0,0.4)]">
            <AssetraLogo size={40} className="size-10" />
          </div>

          <h1 className="text-[36px] leading-[1.08] font-bold tracking-[-0.03em] text-white sm:text-[46px] lg:text-[52px]">
            Take Control of Your IT Assets.
          </h1>

          <p className="text-[17px] font-semibold tracking-[-0.01em] text-white sm:text-[18.5px]">
            One Seamless System for Complete IT Control.
          </p>

          <p className="max-w-xl text-[15.5px] leading-relaxed text-[#D0E1F2] sm:text-[16.5px]">
            Connect hardware inventory, software licenses, employee assignments,
            internal maintenance workflows, and AI-assisted support in one
            secure platform built for enterprise IT operations.
          </p>

          <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-center">
            <LandingSignInButton
              label="Login to Assetra"
              variant="inverted"
              showArrow={false}
              className="rounded-[50px] bg-[#DCEBF8] px-7 py-3 text-[15px] font-semibold text-[#062C56] shadow-sm hover:bg-white active:bg-[#CFE4F7] focus-visible:ring-white focus-visible:ring-offset-[#04264A]"
            />
            <Link
              href="/features"
              className="inline-flex items-center justify-center rounded-[50px] bg-white px-7 py-3 text-[15px] font-semibold text-[#062C56] shadow-sm transition-colors hover:bg-[#EEF5FC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#04264A]"
            >
              Explore Features
            </Link>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
