import type { Metadata } from "next";
import { LandingAbout } from "@/components/landing/landing-about";
import { LandingCta } from "@/components/landing/landing-cta";
import { LandingPageBanner } from "@/components/landing/landing-page-banner";
import { LandingSecurity } from "@/components/landing/landing-security";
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
        eyebrow="Organizational Governance"
        breadcrumb="About"
        title="About the Assetra Platform"
        description="Designed to bring structured operational accountability, separation of duties, and transparent audit oversight across enterprise hardware and software resources."
        secondaryHref="/features"
        secondaryLabel="Browse Core Features"
      />
      <LandingAbout />
      <LandingSecurity />
      <LandingCta />
    </PublicPageShell>
  );
}

