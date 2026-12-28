import type { Metadata } from "next";
import { LandingCta } from "@/components/landing/landing-cta";
import { LandingLifecycle } from "@/components/landing/landing-lifecycle";
import { LandingPageBanner } from "@/components/landing/landing-page-banner";
import { PublicPageShell } from "@/components/landing/public-page-shell";

export const metadata: Metadata = {
  title: "Asset Lifecycle | Assetra — IT Asset Management System",
  description:
    "Track enterprise hardware and software licenses end-to-end across receiving, registration, deployment, maintenance, transfers, and retirement.",
};

export default function LifecyclePage() {
  return (
    <PublicPageShell>
      <LandingPageBanner
        breadcrumb="Asset Lifecycle"
        title="IT Asset & License Lifecycle"
        description="Track hardware and software from intake through retirement."
        secondaryHref="/about"
        secondaryLabel="About Assetra"
      />
      <LandingLifecycle />
      <LandingCta />
    </PublicPageShell>
  );
}

