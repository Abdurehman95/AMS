import { LandingAbout } from "@/components/landing/landing-about";
import { LandingCapabilitiesStrip } from "@/components/landing/landing-capabilities-strip";
import { LandingCta } from "@/components/landing/landing-cta";
import { LandingFeatures } from "@/components/landing/landing-features";
import { LandingHero } from "@/components/landing/landing-hero";
import { LandingLifecycle } from "@/components/landing/landing-lifecycle";
import { LandingSecurity } from "@/components/landing/landing-security";
import { PublicPageShell } from "@/components/landing/public-page-shell";

export function ItamLandingPage() {
  return (
    <PublicPageShell>
      <LandingHero />
      <LandingCapabilitiesStrip />
      <LandingFeatures />
      <LandingLifecycle />
      <LandingAbout />
      <LandingSecurity />
      <LandingCta />
    </PublicPageShell>
  );
}
