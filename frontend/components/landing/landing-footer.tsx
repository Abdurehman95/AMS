import Link from "next/link";
import { LandingSignInButton } from "@/components/landing/landing-sign-in-button";
import { AssetraLogo } from "@/shared/components/branding/assetra-logo";

export function LandingFooter() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-t border-[#DCE2EA] bg-[#F8FAFC] text-[#252B35]">
      <div className="mx-auto grid max-w-[1200px] gap-10 px-5 py-14 sm:px-6 md:grid-cols-12 lg:px-8">
        {/* Column 1: Brand */}
        <div className="space-y-3.5 md:col-span-6">
          <Link
            href="/"
            className="inline-flex items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#04264A]"
          >
            <span className="flex size-10 items-center justify-center rounded-xl border border-[#DCE2EA] bg-white p-1 shadow-xs">
              <AssetraLogo size={32} className="size-8" />
            </span>
            <span className="flex flex-col">
              <span className="text-base font-bold tracking-tight text-[#04264A]">
                Assetra
              </span>
              <span className="text-[10.5px] font-semibold tracking-[0.14em] text-[#525C6B] uppercase">
                IT Asset Management
              </span>
            </span>
          </Link>
          <p className="max-w-md text-[14px] leading-relaxed text-[#4E5867]">
            Integrated enterprise platform for hardware inventory, software
            license tracking, custodian assignments, internal workshop
            maintenance, approvals, and audit oversight.
          </p>
        </div>

        {/* Column 2: Product */}
        <div className="space-y-3 md:col-span-3">
          <h3 className="text-[11px] font-semibold tracking-[0.14em] text-[#04264A] uppercase">
            Product
          </h3>
          <ul className="space-y-2.5 text-[14px] text-[#4E5867]">
            <li>
              <Link href="/" className="transition-colors hover:text-[#04264A]">
                Home
              </Link>
            </li>
            <li>
              <Link href="/features" className="transition-colors hover:text-[#04264A]">
                Features
              </Link>
            </li>
            <li>
              <Link href="/#solutions" className="transition-colors hover:text-[#04264A]">
                Solutions
              </Link>
            </li>
            <li>
              <Link href="/lifecycle" className="transition-colors hover:text-[#04264A]">
                Asset Lifecycle
              </Link>
            </li>
          </ul>
        </div>

        {/* Column 3: Platform */}
        <div className="space-y-3 md:col-span-3">
          <h3 className="text-[11px] font-semibold tracking-[0.14em] text-[#04264A] uppercase">
            Platform
          </h3>
          <ul className="space-y-2.5 text-[14px] text-[#4E5867]">
            <li>
              <Link href="/about" className="transition-colors hover:text-[#04264A]">
                About Assetra
              </Link>
            </li>
            <li>
              <Link href="/#security" className="transition-colors hover:text-[#04264A]">
                Security
              </Link>
            </li>
            <li>
              <LandingSignInButton label="Login" variant="link" showArrow={false} />
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-[#E2E8F0]">
        <div className="mx-auto flex max-w-[1200px] flex-col items-center justify-between gap-2 px-5 py-5 text-xs text-[#525C6B] sm:flex-row sm:px-6 lg:px-8">
          <p>
            © {currentYear} Assetra — IT Asset Management System. Authorized
            personnel only.
          </p>
          <p className="text-[#64748B]">Integrated IT Asset Management System</p>
        </div>
      </div>
    </footer>
  );
}
