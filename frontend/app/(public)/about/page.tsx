import type { Metadata } from "next";
import { LandingAbout } from "@/components/landing/landing-about";
import { LandingCta } from "@/components/landing/landing-cta";
import { LandingPageBanner } from "@/components/landing/landing-page-banner";
import { PublicPageShell } from "@/components/landing/public-page-shell";

export const metadata: Metadata = {
  title: "About | Assetra — IT Asset Management System",
  description:
    "Learn how Assetra coordinates seven specialized workspaces with role-based access control, SSO security, and full audit accountability.",
};

export default function AboutPage() {
  return (
    <PublicPageShell>
      <LandingPageBanner
        breadcrumb="About"
        title="About the Assetra Platform"
        description="Role-based accountability and audit transparency for enterprise IT resources."
        secondaryHref="/features"
        secondaryLabel="Core Features"
      />
      <LandingAbout />
      <LandingCta />
    </PublicPageShell>
  );
}

