"use client";

import { useState, type ReactNode } from "react";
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
      {/* Diagonal Cobalt Blue Split Background (matches reference login layout) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-linear-to-br from-[#0F52EA] via-[#0A45CF] to-[#0632A2] [clip-path:polygon(0_0,62%_0,38%_100%,0_100%)] md:[clip-path:polygon(0_0,58%_0,42%_100%,0_100%)]"
      />

      {/* Subtle Bottom-Left & Bottom-Right Starburst Watermarks */}
      <StarburstWatermark className="pointer-events-none absolute bottom-10 left-6 size-44 text-[#041F6D]/30 sm:bottom-14 sm:left-14 sm:size-56" />
      <StarburstWatermark className="pointer-events-none absolute right-6 bottom-10 size-44 text-[#DCE4F4]/90 dark:text-slate-800/60 sm:right-14 sm:bottom-14 sm:size-56" />

      {/* Minimal Top-Right Controls */}
      <header className="relative z-20 flex items-center justify-end px-5 py-4 sm:px-8 sm:py-5">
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
            className="inline-flex items-center gap-1.5 rounded-[20px] border border-slate-200/90 bg-white/95 px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-xs transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            <Globe className="size-3.5 text-slate-500" aria-hidden="true" />
            <span>{locale === "en" ? "አማርኛ" : "English"}</span>
          </button>
        </div>
      </header>

      {/* Centered Elevated Login Card */}
      <div className="relative z-10 flex flex-1 items-center justify-center px-4 pb-10 pt-2 sm:px-6">
        {typeof children === "function" ? children(locale) : children}
      </div>
    </div>
  );
}
