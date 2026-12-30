import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { LandingSignInButton } from "@/components/landing/landing-sign-in-button";

interface LandingPageBannerProps {
  eyebrow?: string;
  breadcrumb?: string;
  title: string;
  description: string;
  secondaryHref: string;
  secondaryLabel: string;
}

export function LandingPageBanner({
  title,
  description,
  secondaryHref,
  secondaryLabel,
}: LandingPageBannerProps) {
  return (
    <section className="border-b border-[#DCE2EA] bg-[#F3F5F8] py-12 transition-colors duration-200 dark:border-slate-800 dark:bg-[#0F172A] sm:py-16">
      <div className="mx-auto max-w-[1280px] px-4 text-center sm:px-8 lg:px-12">
        <div className="mx-auto max-w-2xl space-y-4">
          <h1 className="text-[32px] leading-[1.12] font-bold tracking-tight text-[#252B35] dark:text-white sm:text-[40px] lg:text-[46px]">
            {title}
          </h1>

          <p className="text-[15.5px] leading-relaxed text-[#525C6B] dark:text-slate-300 sm:text-[17px]">
            {description}
          </p>

          <div className="flex flex-col justify-center gap-3 pt-2 sm:flex-row sm:items-center">
            <LandingSignInButton
              label="Login to Assetra"
              className="px-6 py-3 text-[15px] dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
            />
            <Link
              href={secondaryHref}
              className="inline-flex items-center justify-center gap-2 rounded-[20px] border border-[#DCE2EA] bg-white px-5 py-3 text-[15px] font-semibold text-[#252B35] transition-colors duration-200 hover:border-[#0756A5]/40 hover:bg-white/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0756A5] motion-reduce:transition-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              <span>{secondaryLabel}</span>
              <ArrowRight className="size-4 text-[#0756A5] dark:text-sky-400" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

