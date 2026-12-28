import type { Metadata } from "next";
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
        breadcrumb="Features"
        title="Assetra Core Features"
        description="Manage hardware, licenses, assignments, and IT support in one platform."
        secondaryHref="/lifecycle"
        secondaryLabel="Asset Lifecycle"
      />
      <LandingFeatures />
      <LandingCta />
    </PublicPageShell>
  );
}

