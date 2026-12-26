import type { Metadata } from "next";
import { LandingCapabilitiesStrip } from "@/components/landing/landing-capabilities-strip";
import { LandingCta } from "@/components/landing/landing-cta";
import { LandingFeatures } from "@/components/landing/landing-features";
import { LandingPageBanner } from "@/components/landing/landing-page-banner";
import { PublicPageShell } from "@/components/landing/public-page-shell";

export const metadata: Metadata = {
  title: "Features | Assetra — IT Asset Management System",
  description:
    "Explore Assetra capabilities across hardware asset management, software licensing, custodian assignments, and IT support workflows.",
};

export default function FeaturesPage() {
  return (
    <PublicPageShell>
      <LandingPageBanner
        eyebrow="Platform Capabilities"
        breadcrumb="Features"
        title="Assetra Core Features"
        description="Centralize hardware asset registers, software license entitlements, department custodian assignments, and internal IT maintenance operations within one integrated system."
        secondaryHref="/lifecycle"
        secondaryLabel="Explore Asset Lifecycle"
      />
      <LandingCapabilitiesStrip />
      <LandingFeatures />
      <LandingCta />
    </PublicPageShell>
  );
}

