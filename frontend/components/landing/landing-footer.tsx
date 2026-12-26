import Link from "next/link";
import { Monitor } from "lucide-react";
import { LandingSignInButton } from "@/components/landing/landing-sign-in-button";

export function LandingFooter() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-[#252B35] text-white">
      <div className="mx-auto grid max-w-[1280px] gap-10 px-4 py-12 sm:px-8 md:grid-cols-12 lg:px-12 lg:py-14">
        {/* Column 1: ITAM Branding & Description */}
        <div className="space-y-3 md:col-span-6">
          <Link
            href="/"
            className="inline-flex items-center gap-3 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
          >
            <span className="flex size-9 items-center justify-center rounded-lg bg-[#0756A5] text-white">
              <Monitor className="size-4.5" aria-hidden="true" />
            </span>
            <span className="flex flex-col">
              <span className="text-base font-bold tracking-tight text-white">
                Assetra
              </span>
              <span className="text-xs text-[#CBD3DF]">
                IT Asset Management System
              </span>
            </span>
          </Link>
          <p className="max-w-md text-sm leading-relaxed text-[#CBD3DF]">
            Internal enterprise platform for centralized IT hardware asset
            tracking, software license management, department custody, technical
            support, approvals, and audit oversight.
          </p>
        </div>

        {/* Column 2: Quick Links */}
        <div className="space-y-3 md:col-span-3">
          <h3 className="text-xs font-semibold tracking-wider text-white uppercase">
            Quick Links
          </h3>
          <ul className="space-y-2 text-sm text-[#D0D7E2]">
            <li>
              <Link
                href="/"
                className="transition-colors duration-150 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
              >
                Home
              </Link>
            </li>
            <li>
              <Link
                href="/features"
                className="transition-colors duration-150 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
              >
                Features
              </Link>
            </li>
            <li>
              <Link
                href="/lifecycle"
                className="transition-colors duration-150 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
              >
                Asset Lifecycle
              </Link>
            </li>
            <li>
              <Link
                href="/about"
                className="transition-colors duration-150 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
              >
                About
              </Link>
            </li>
          </ul>
        </div>

        {/* Column 3: System Access */}
        <div className="space-y-3 md:col-span-3">
          <h3 className="text-xs font-semibold tracking-wider text-white uppercase">
            System Access
          </h3>
          <ul className="space-y-2 text-sm text-[#D0D7E2]">
            <li>
              <LandingSignInButton label="Sign In" variant="link" showArrow={false} />
            </li>
            <li>
              <Link
                href="/workspaces"
                className="transition-colors duration-150 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
              >
                Workspace Gateway
              </Link>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-[1280px] flex-col items-center justify-between gap-2 px-4 py-5 text-xs text-[#CBD3DF] sm:flex-row sm:px-8 lg:px-12">
          <p>
            © {currentYear} Assetra — IT Asset Management System. Authorized
            personnel only.
          </p>
        </div>
      </div>
    </footer>
  );
}

