import Link from "next/link";
import { LandingSignInButton } from "@/components/landing/landing-sign-in-button";
import { ScrollReveal } from "@/components/landing/scroll-reveal";

export function LandingCta() {
  return (
    <section aria-labelledby="final-cta-heading" className="bg-white py-16 transition-colors duration-200 dark:bg-[#0B1220] sm:py-20">
      <div className="mx-auto max-w-[1200px] px-5 sm:px-6 lg:px-8">
        <ScrollReveal variant="scale">
          <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#04213F] via-[#06325F] to-[#04264A] px-6 py-14 text-center text-white shadow-[0_24px_60px_-24px_rgba(4,38,74,0.55)] sm:px-12 sm:py-16">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-20 right-10 h-64 w-64 rounded-full bg-[#F58220]/15 blur-3xl"
            />
            <div className="relative mx-auto flex max-w-2xl flex-col items-center">
              <h2
                id="final-cta-heading"
                className="text-[28px] leading-tight font-bold tracking-[-0.025em] sm:text-[38px] lg:text-[42px]"
              >
                Bring Your IT Asset Operations Together.
              </h2>

              <p className="mt-4 max-w-xl text-[15.5px] leading-relaxed text-white/85 sm:text-[17px]">
                Gain better visibility into your organization&apos;s hardware,
                software licenses, assignments, and maintenance operations with
                Assetra.
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                <LandingSignInButton
                  label="Login to Assetra"
                  variant="inverted"
                  className="rounded-full px-7 py-3 text-[15px]"
                />
                <Link
                  href="/features"
                  className="inline-flex items-center justify-center rounded-full border border-white/30 bg-white/10 px-6 py-3 text-[15px] font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  Explore Capabilities
                </Link>
              </div>

              <p className="mt-5 text-xs font-medium text-white/75">
                Access is provisioned by your organization&apos;s administrator
              </p>
            </div>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
