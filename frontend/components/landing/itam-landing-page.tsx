import { LandingAbout } from "@/components/landing/landing-about";
import { LandingCta } from "@/components/landing/landing-cta";
import { LandingFeatures } from "@/components/landing/landing-features";
import { LandingHero } from "@/components/landing/landing-hero";
import { LandingHowItWorks } from "@/components/landing/landing-how-it-works";
import { LandingLifecycle } from "@/components/landing/landing-lifecycle";
import { LandingStatistics } from "@/components/landing/landing-statistics";
import { PublicPageShell } from "@/components/landing/public-page-shell";

export function ItamLandingPage() {
  return (
    <PublicPageShell>
      <LandingHero />
      <LandingStatistics />
      <LandingFeatures />
      <LandingHowItWorks />
      <LandingLifecycle />
      <LandingAbout />
      <LandingCta />
    </PublicPageShell>
  );
}
