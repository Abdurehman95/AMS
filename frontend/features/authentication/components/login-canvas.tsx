"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { Globe } from "lucide-react";
import type { LoginLocale } from "@/features/authentication/types/auth.types";
import { ThemeToggle } from "@/shared/components/ui/theme-toggle";

interface LoginCanvasProps {
  children: ReactNode | ((locale: LoginLocale) => ReactNode);
  initialLocale?: LoginLocale;
}

function StarburstWatermark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 200 200"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <g stroke="currentColor" strokeWidth="10" strokeLinecap="round">
        <line x1="100" y1="16" x2="100" y2="184" />
        <line x1="27" y1="58" x2="173" y2="142" />
        <line x1="173" y1="58" x2="27" y2="142" />
      </g>
    </svg>
  );
}

export function LoginCanvas({
  children,
  initialLocale = "en",
}: LoginCanvasProps) {
  const [locale, setLocale] = useState<LoginLocale>(initialLocale);

  return (
    <div className="relative flex min-h-screen w-full flex-col overflow-hidden bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Diagonal Split Royal Blue Background (matches reference login layout) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-linear-to-br from-[#2A6BF0] via-[#1C4EC4] to-[#0E2C7A] [clip-path:polygon(0_0,64%_0,36%_100%,0_100%)] md:[clip-path:polygon(0_0,58%_0,38%_100%,0_100%)]"
      />

      {/* Subtle Bottom-Left & Bottom-Right Starburst Watermarks */}
      <StarburstWatermark className="pointer-events-none absolute bottom-12 left-6 size-44 text-[#0A1D56]/25 sm:bottom-16 sm:left-16 sm:size-60" />
      <StarburstWatermark className="pointer-events-none absolute right-6 bottom-12 size-44 text-[#DCE4F4]/80 dark:text-slate-800/60 sm:right-16 sm:bottom-16 sm:size-64" />

      {/* Minimal Top Bar Overlay */}
      <header className="relative z-20 flex items-center justify-between px-5 py-5 sm:px-10 sm:py-7">
        <Link
          href="/"
          className="inline-flex items-center gap-2.5 text-sm font-bold tracking-[0.28em] text-white uppercase focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 sm:text-base"
        >
          <span>ASSET-ERP</span>
        </Link>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          <button
            type="button"
            onClick={() =>
              setLocale((prev) => (prev === "en" ? "am" : "en"))
            }
            aria-label={
              locale === "en"
                ? "Switch login language to Amharic"
                : "Switch login language to English"
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200/90 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-[0_6px_18px_rgba(15,35,90,0.1)] transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            <Globe className="size-3.5 text-slate-500" aria-hidden="true" />
            <span>{locale === "en" ? "አማርኛ" : "English"}</span>
          </button>
        </div>
      </header>

      {/* Centered Elevated Card */}
      <div className="relative z-10 flex flex-1 items-center justify-center px-4 pb-12 pt-4 sm:px-6">
        {typeof children === "function" ? children(locale) : children}
      </div>
    </div>
  );
}

