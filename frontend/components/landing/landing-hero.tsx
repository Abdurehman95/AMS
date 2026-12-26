import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Lock } from "lucide-react";
import { LandingSignInButton } from "@/components/landing/landing-sign-in-button";

export function LandingHero() {
  return (
    <section
      id="home"
      className="relative isolate flex min-h-[calc(100svh-4rem)] w-full items-center overflow-hidden bg-[#16212A] py-16 sm:py-20 md:min-h-[calc(100svh-78px)] lg:py-24"
    >
      {/* Full-screen background image */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-20 select-none"
      >
        <Image
          src="/images/hero-background.jpg"
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover object-center"
        />
      </div>

      {/* High-contrast dark brand overlay so white foreground typography reads crisply */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-b from-[#101A24]/82 via-[#13202E]/74 to-[#0A2540]/86"
      />

      <div className="relative mx-auto w-full max-w-[1280px] px-4 sm:px-8 lg:px-12">
        <div className="mx-auto flex max-w-3xl flex-col items-center space-y-6 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3.5 py-1.5 backdrop-blur-sm">
            <span
              aria-hidden="true"
              className="size-2 rounded-full bg-[#F58220]"
            />
            <span className="text-[12px] font-semibold tracking-wider text-white uppercase">
              IT Asset Management Platform
            </span>
          </div>

          <h1 className="text-[36px] leading-[1.1] font-bold tracking-tight drop-shadow-sm sm:text-[44px] lg:text-[58px]">
            <span className="block text-white">Manage Your IT Assets.</span>
            <span className="mt-1 block text-[#85C1FF]">
              Simplify Your Operations.
            </span>
          </h1>

          <p className="max-w-2xl text-base leading-relaxed text-[#E4EAF2] sm:text-lg lg:text-[19px]">
            Centralize your hardware inventory, software licenses, asset
            assignments, and maintenance activities in one organized platform,
            from acquisition to retirement.
          </p>

          <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-center sm:justify-center">
            <LandingSignInButton
              label="Sign In to Assetra"
              className="px-6 py-3 text-[15px] shadow-lg ring-1 ring-white/20"
            />
            <Link
              href="/features"
              className="inline-flex items-center justify-center gap-2 rounded-[20px] border border-white/35 bg-white/12 px-5 py-3 text-[15px] font-semibold text-white backdrop-blur-sm transition-colors duration-200 hover:bg-white/22 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white motion-reduce:transition-none"
            >
              <span>Explore Features</span>
              <ArrowRight className="size-4 text-[#85C1FF]" aria-hidden="true" />
            </Link>
          </div>

          <p className="flex items-center gap-2 text-xs font-medium text-[#DCE4EE]">
            <Lock className="size-3.5 text-[#85C1FF]" aria-hidden="true" />
            <span>Secure access for authorized personnel.</span>
          </p>
        </div>
      </div>
    </section>
  );
}
