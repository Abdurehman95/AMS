import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUp, Laptop, Play } from "lucide-react";
import { LandingSignInButton } from "@/components/landing/landing-sign-in-button";
import { ScrollReveal } from "@/components/landing/scroll-reveal";
import { AssetraLogo } from "@/shared/components/branding/assetra-logo";

const PORTRAIT_SHAPE_PATH =
  "M 48,6 C 78,4 95,24 94,55 C 93,82 79,95 50,95 C 22,95 5,92 5,74 C 5,56 12,36 20,22 C 28,9 36,6 48,6 Z";

const PORTRAIT_CLIP_PATH =
  "M 0.48,0.06 C 0.78,0.04 0.95,0.24 0.94,0.55 C 0.93,0.82 0.79,0.95 0.50,0.95 C 0.22,0.95 0.05,0.92 0.05,0.74 C 0.05,0.56 0.12,0.36 0.20,0.22 C 0.28,0.09 0.36,0.06 0.48,0.06 Z";

const SOFT_TILE_ACCENTS = [
  "rounded-[18px] bg-[#0B5FB5]/50",
  "rounded-[18px] bg-[#09539F]/40",
  "rounded-[18px] bg-[#0B5FB5]/45",
  "rounded-[18px] bg-[#09539F]/50",
  "rounded-[18px] bg-[#0D66BF]/35",
  "rounded-[18px] bg-[#09539F]/35",
] as const;

const DOT_MATRIX = Array.from({ length: 20 });

export function LandingHero() {
  return (
    <section
      id="home"
      className="relative isolate -mt-[76px] overflow-hidden bg-gradient-to-br from-[#023A78] via-[#043670] to-[#02244F] pt-28 pb-16 text-white sm:pt-32 sm:pb-20 lg:pt-36 lg:pb-24"
    >
      {/* Subtle ambient glow accents */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 left-[14%] -z-10 h-96 w-96 rounded-full bg-[#136BC2]/30 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-[10%] bottom-0 -z-10 h-72 w-72 rounded-full bg-[#0E5AA7]/20 blur-3xl"
      />

      {/* Top-right decorative dot grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-[88px] right-4 -z-10 hidden grid-cols-5 gap-3 sm:right-8 sm:grid lg:right-10"
      >
        {DOT_MATRIX.map((_, index) => (
          <span
            key={index}
            className="size-1.5 rounded-full bg-[#3A8DDE]/45"
          />
        ))}
      </div>

      {/* Top-left sweeping orange ribbon behind portrait */}
      <svg
        aria-hidden="true"
        viewBox="0 0 420 260"
        fill="none"
        className="pointer-events-none absolute top-0 left-[6%] -z-10 hidden h-[240px] w-[420px] sm:block lg:left-[8%]"
      >
        <path
          d="M 195,-16 C 110,48 56,120 34,250"
          stroke="#F58220"
          strokeWidth="30"
          strokeLinecap="round"
        />
      </svg>

      {/* Bottom-right sweeping orange curve */}
      <svg
        aria-hidden="true"
        viewBox="0 0 460 220"
        fill="none"
        className="pointer-events-none absolute right-0 bottom-0 -z-10 h-[150px] w-[300px] sm:h-[200px] sm:w-[420px]"
        preserveAspectRatio="none"
      >
        <path
          d="M 90,235 C 215,195 340,120 475,20 L 475,235 Z"
          fill="#FF8811"
        />
        <path
          d="M 145,235 C 260,192 365,132 475,52 L 475,235 Z"
          fill="#022B5E"
        />
      </svg>

      <div className="mx-auto grid max-w-[1200px] items-center gap-12 px-5 sm:px-6 lg:grid-cols-12 lg:gap-10 lg:px-8">
        {/* Left showcase: organic framed portrait + floating accuracy KPI chip + unchanged laptop dashboard preview */}
        <ScrollReveal
          variant="scale"
          className="relative mx-auto mt-3 w-full max-w-[460px] sm:mt-0 lg:col-span-6 lg:max-w-none"
        >
          <div className="relative mx-auto aspect-[460/440] w-full max-w-[460px]">
            {/* Subtle rounded-square blue accent tiles peeking behind right side of portrait */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-[18%] right-[2%] z-0 grid w-[28%] grid-cols-2 gap-2.5 sm:-right-[2%]"
            >
              {SOFT_TILE_ACCENTS.map((tileClass, index) => (
                <div key={index} className={`aspect-square ${tileClass}`} />
              ))}
            </div>

            {/* Thin bright-blue outer accent arc hugging the left edge */}
            <svg
              aria-hidden="true"
              viewBox="0 0 100 100"
              fill="none"
              className="pointer-events-none absolute inset-0 -left-3 z-0 h-full w-full scale-[1.03]"
              preserveAspectRatio="none"
            >
              <path
                d="M 46,16 C 24,22 7,45 4,76 C 3,86 7,94 14,97"
                stroke="#1E7CE0"
                strokeWidth="2.5"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            </svg>

            {/* Hidden SVG clipPath definition for the organic portrait cutout */}
            <svg aria-hidden="true" className="absolute h-0 w-0">
              <defs>
                <clipPath
                  id="hero-portrait-clip"
                  clipPathUnits="objectBoundingBox"
                >
                  <path d={PORTRAIT_CLIP_PATH} />
                </clipPath>
              </defs>
            </svg>

            {/* Organic portrait cutout */}
            <div
              className="relative z-10 h-full w-full bg-[#DCEBF8] shadow-[0_30px_70px_-24px_rgba(0,0,0,0.65)]"
              style={{ clipPath: "url(#hero-portrait-clip)" }}
            >
              <Image
                src="/images/hero-it-specialist.jpg"
                alt="IT specialist managing enterprise assets in Assetra"
                fill
                priority
                sizes="(max-width: 768px) 90vw, 460px"
                className="object-cover object-top"
              />
            </div>

            {/* Crisp white outer stroke tracing the organic portrait cutout */}
            <svg
              aria-hidden="true"
              viewBox="0 0 100 100"
              fill="none"
              className="pointer-events-none absolute inset-0 z-[15] h-full w-full drop-shadow-[0_14px_30px_rgba(2,24,52,0.45)]"
              preserveAspectRatio="none"
            >
              <path
                d={PORTRAIT_SHAPE_PATH}
                stroke="#FFFFFF"
                strokeWidth="4"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            </svg>

            {/* Floating Asset Accuracy KPI card (top-left) */}
            <div
              aria-hidden="true"
              className="absolute -top-[5%] left-0 z-20 w-[136px] rounded-2xl border border-white/80 bg-white px-2.5 py-2 shadow-[0_18px_40px_-14px_rgba(2,24,52,0.55)] sm:top-[10%] sm:-left-[8%] sm:w-[194px] sm:px-3.5 sm:py-3"
            >
              <div className="flex items-start justify-between gap-1.5 sm:gap-2">
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-[#EEF5FC] text-[#0B62B8] sm:size-7">
                    <Laptop className="size-3.5 sm:size-4" aria-hidden="true" />
                  </span>
                  <div className="leading-none">
                    <p className="text-[14px] font-extrabold tracking-[-0.02em] text-[#04264A] tabular-nums sm:text-[18px]">
                      98%
                    </p>
                    <p className="mt-0.5 text-[8.5px] font-medium text-[#526071] sm:text-[9.5px]">
                      Asset Accuracy
                    </p>
                  </div>
                </div>
                <span className="inline-flex shrink-0 items-center gap-0.5 text-[9px] font-bold text-[#0D9468] tabular-nums sm:text-[10.5px]">
                  <ArrowUp className="size-2.5 stroke-[2.75]" aria-hidden="true" />
                  12%
                </span>
              </div>

              <svg
                viewBox="0 0 160 36"
                className="mt-1.5 h-5 w-full sm:mt-2 sm:h-8"
                preserveAspectRatio="none"
              >
                <defs>
                  <linearGradient
                    id="heroAccuracyArea"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="0%" stopColor="#1D74C8" stopOpacity="0.32" />
                    <stop offset="100%" stopColor="#1D74C8" stopOpacity="0.02" />
                  </linearGradient>
                </defs>
                <path
                  d="M0 31 L24 22 L48 26 L74 17 L98 20 L122 11 L142 13 L160 6 L160 36 L0 36 Z"
                  fill="url(#heroAccuracyArea)"
                />
                <path
                  d="M0 31 L24 22 L48 26 L74 17 L98 20 L122 11 L142 13 L160 6"
                  fill="none"
                  stroke="#0B62B8"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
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
          {/* Translucent brand pill badge */}
          <div className="inline-flex items-center gap-3 rounded-full border border-white/15 bg-white/12 px-4 py-1.5 backdrop-blur-sm">
            <AssetraLogo size={24} className="size-6" />
            <span className="text-[14px] font-medium tracking-[-0.01em] text-white/95 sm:text-[15px]">
              Smarter IT. Greater Control.
            </span>
          </div>

          <h1 className="text-[36px] leading-[1.06] font-extrabold tracking-[-0.03em] text-white sm:text-[46px] lg:text-[48px] xl:text-[52px]">
            <span className="sm:whitespace-nowrap">Take Control of Your</span>
            <span className="block">
              <span className="text-[#FF8A1F]">IT Assets</span>.
            </span>
          </h1>

          <p className="text-[17.5px] font-semibold tracking-[-0.01em] text-white sm:text-[19.5px]">
            One Seamless System for Complete IT Control.
          </p>

          <div
            aria-hidden="true"
            className="h-[3.5px] w-16 rounded-full bg-[#FF8A1F]"
          />

          <p className="max-w-xl text-[15.5px] leading-relaxed text-[#D8E7F7] sm:text-[16.5px]">
            Connect hardware inventory, software licenses, employee assignments,
            internal maintenance workflows, and AI-assisted support in one
            secure platform{" "}
            <span className="font-semibold text-white">
              built for enterprise IT operations.
            </span>
          </p>

          <div className="flex flex-col gap-3.5 pt-2 sm:flex-row sm:items-center">
            <LandingSignInButton
              showArrow={false}
              className="rounded-full bg-[#F58220] px-7 py-3.5 text-[15px] font-semibold text-white shadow-[0_12px_26px_-10px_rgba(245,130,32,0.65)] hover:bg-[#E07112] active:bg-[#C9620D] focus-visible:ring-white focus-visible:ring-offset-[#04264A]"
            >
              <span className="inline-flex items-center gap-2">
                <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
                <span>Login to Assetra</span>
              </span>
            </LandingSignInButton>
            <Link
              href="/features"
              className="inline-flex items-center justify-center gap-2 rounded-full border border-white/60 bg-white/5 px-7 py-3.5 text-[15px] font-semibold text-white backdrop-blur-xs transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#04264A]"
            >
              <Play
                className="size-3.5 shrink-0 fill-current"
                aria-hidden="true"
              />
              <span>Explore Features</span>
            </Link>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
