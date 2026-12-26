import Link from "next/link";
import { ArrowRight, ChevronRight } from "lucide-react";
import { LandingSignInButton } from "@/components/landing/landing-sign-in-button";

interface LandingPageBannerProps {
  eyebrow: string;
  breadcrumb: string;
  title: string;
  description: string;
  secondaryHref: string;
  secondaryLabel: string;
}

export function LandingPageBanner({
  eyebrow,
  breadcrumb,
  title,
  description,
  secondaryHref,
  secondaryLabel,
}: LandingPageBannerProps) {
  return (
    <section className="border-b border-[#DCE2EA] bg-[#F3F5F8] py-12 sm:py-16">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-8 lg:px-12">
        <nav
          aria-label="Breadcrumb"
          className="mb-4 flex items-center gap-1.5 text-xs font-medium text-[#525C6B]"
        >
          <Link
            href="/"
            className="transition-colors hover:text-[#0756A5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0756A5]"
          >
            Home
          </Link>
          <ChevronRight className="size-3.5 text-[#7A8494]" aria-hidden="true" />
          <span className="font-semibold text-[#0756A5]">{breadcrumb}</span>
        </nav>

        <div className="max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#DCE2EA] bg-white px-3 py-1">
            <span
              aria-hidden="true"
              className="size-2 rounded-full bg-[#F58220]"
            />
            <span className="text-[12px] font-semibold tracking-wider text-[#252B35] uppercase">
              {eyebrow}
            </span>
          </div>

          <h1 className="text-[32px] leading-[1.12] font-bold tracking-tight text-[#252B35] sm:text-[40px] lg:text-[46px]">
            {title}
          </h1>

          <p className="text-base leading-relaxed text-[#525C6B] sm:text-lg">
            {description}
          </p>

          <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-center">
            <LandingSignInButton
              label="Sign In to Assetra"
              className="px-6 py-3 text-[15px]"
            />
            <Link
              href={secondaryHref}
              className="inline-flex items-center justify-center gap-2 rounded-[20px] border border-[#DCE2EA] bg-white px-5 py-3 text-[15px] font-semibold text-[#252B35] transition-colors duration-200 hover:border-[#0756A5]/40 hover:bg-white/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0756A5] motion-reduce:transition-none"
            >
              <span>{secondaryLabel}</span>
              <ArrowRight className="size-4 text-[#0756A5]" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

