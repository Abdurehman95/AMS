import { LandingSignInButton } from "@/components/landing/landing-sign-in-button";

export function LandingCta() {
  return (
    <section
      aria-labelledby="final-cta-heading"
      className="bg-[#0756A5] py-14 text-white sm:py-20"
    >
      <div className="mx-auto flex max-w-[1280px] flex-col items-center px-4 text-center sm:px-8 lg:px-12">
        <span
          aria-hidden="true"
          className="mb-4 h-1 w-12 rounded-full bg-[#F58220]"
        />
        <h2
          id="final-cta-heading"
          className="max-w-2xl text-[28px] leading-tight font-bold tracking-tight sm:text-[36px] lg:text-[42px]"
        >
          Ready to Manage Your IT Resources?
        </h2>
        <p className="mt-4 max-w-xl text-base leading-relaxed text-white/90 sm:text-lg">
          Sign in to access your authorized workspace and manage your
          organization&apos;s IT assets.
        </p>

        <div className="mt-7">
          <LandingSignInButton
            label="Sign In to Assetra"
            variant="inverted"
            className="px-7 py-3 text-[15px]"
          />
        </div>

        <p className="mt-4 text-xs font-medium text-white/80">
          Access is restricted to authorized personnel.
        </p>
      </div>
    </section>
  );
}

