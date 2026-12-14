"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { LoginCanvas } from "@/features/authentication/components/login-canvas";
import type { LoginLocale } from "@/features/authentication/types/auth.types";
import { resolveAuthError } from "@/features/authentication/utils/errors";
import { sanitizeRedirectPath } from "@/features/authentication/utils/redirect";

interface LoginCardProps {
  realm: string;
  clientId: string;
  issuer: string;
  callbackUrl?: string | null;
  errorCode?: string | null;
  loggedOut?: boolean;
}

const COPY: Record<
  LoginLocale,
  {
    title: string;
    subtitle: string;
    providerLabel: string;
    providerValue: string;
    protocolLabel: string;
    protocolValue: string;
    pkceNote: string;
    regionLabel: string;
    loginCta: string;
    loadingCta: string;
    loggedOutTitle: string;
    loggedOutDesc: string;
  }
> = {
  en: {
    title: "Login to Asset-ERP",
    subtitle:
      "Authenticate through your institutional Keycloak Single Sign-On portal.",
    providerLabel: "Identity Provider",
    providerValue: "Keycloak SSO",
    protocolLabel: "Security Protocol",
    protocolValue: "OIDC Authorization Code + PKCE (S256)",
    pkceNote: "Hosted Keycloak Sign-In",
    regionLabel: "Ethiopia",
    loginCta: "LOGIN",
    loadingCta: "REDIRECTING TO KEYCLOAK...",
    loggedOutTitle: "Signed out cleanly",
    loggedOutDesc:
      "Your local Asset-ERP session and Keycloak SSO state were cleared.",
  },
  am: {
    title: "ወደ Asset-ERP ይግቡ",
    subtitle: "በተቋማዊ የKeycloak ነጠላ መግቢያ (SSO) መግቢያ ይረጋገጡ።",
    providerLabel: "የማንነት አገልግሎት",
    providerValue: "Keycloak SSO",
    protocolLabel: "የደህንነት ፕሮቶኮል",
    protocolValue: "OIDC Authorization Code + PKCE (S256)",
    pkceNote: "በKeycloak የሚተዳደር መግቢያ",
    regionLabel: "ኢትዮጵያ",
    loginCta: "ግባ",
    loadingCta: "ወደ KEYCLOAK በማዘዋወር ላይ...",
    loggedOutTitle: "በሰላም ወጥተዋል",
    loggedOutDesc: "የአካባቢዎ መግቢያ እና የKeycloak ክፍለ ጊዜ ተጠናቋል።",
  },
};

export function LoginCard({
  realm,
  clientId,
  issuer,
  callbackUrl,
  errorCode,
  loggedOut = false,
}: LoginCardProps) {
  const [isPending, setIsPending] = useState(false);
  const [showOidcDetails, setShowOidcDetails] = useState(false);
  const [clientError, setClientError] = useState<string | null>(null);

  const safeCallback = sanitizeRedirectPath(callbackUrl, "");
  const postLoginTarget = safeCallback
    ? `/post-login?next=${encodeURIComponent(safeCallback)}`
    : "/post-login";

  async function handleKeycloakLogin() {
    setIsPending(true);
    setClientError(null);

    try {
      await signIn("keycloak", {
        redirectTo: postLoginTarget,
      });
    } catch {
      setClientError("KeycloakUnavailable");
      setIsPending(false);
    }
  }

  return (
    <LoginCanvas>
      {(locale) => {
        const text = COPY[locale];
        const activeError = resolveAuthError(clientError ?? errorCode, locale);

        return (
          <section
            aria-labelledby="login-heading"
            className="w-full max-w-[420px] rounded-2xl border border-blue-100/90 bg-[#EDF3FF]/95 px-6 py-8 shadow-[0_20px_50px_rgba(15,35,95,0.16)] backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95 sm:px-9 sm:py-10"
          >
            <h1
              id="login-heading"
              className="text-center text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl"
            >
              {text.title}
            </h1>
            <p className="mt-1.5 text-center text-xs text-slate-600 dark:text-slate-400">
              {text.subtitle}
            </p>

            {activeError ? (
              <div
                role="alert"
                className="mt-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200"
              >
                <AlertCircle
                  className="mt-0.5 size-4 shrink-0 text-red-600 dark:text-red-400"
                  aria-hidden="true"
                />
                <div className="space-y-0.5">
                  <p className="font-semibold">{activeError.title}</p>
                  <p className="leading-relaxed opacity-90">
                    {activeError.description}
                  </p>
                </div>
              </div>
            ) : null}

            {loggedOut && !activeError ? (
              <div
                role="status"
                className="mt-5 flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-200"
              >
                <CheckCircle2
                  className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                  aria-hidden="true"
                />
                <div className="space-y-0.5">
                  <p className="font-semibold">{text.loggedOutTitle}</p>
                  <p className="leading-relaxed opacity-90">
                    {text.loggedOutDesc}
                  </p>
                </div>
              </div>
            ) : null}

            <div className="mt-6 space-y-4">
              {/* Field 1 matching reference Username slot (read-only OIDC Realm surface; passwords stay in Keycloak) */}
              <div className="space-y-1.5">
                <span className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                  {text.providerLabel}
                </span>
                <div className="flex h-10 items-center justify-between rounded-md border border-slate-200/90 bg-white px-3.5 text-xs text-slate-700 shadow-2xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200">
                  <span className="font-medium">{text.providerValue}</span>
                  <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    {realm}
                  </span>
                </div>
              </div>

              {/* Field 2 matching reference Password/eye slot (PKCE security disclosure; zero local password input) */}
              <div className="space-y-1.5">
                <span className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                  {text.protocolLabel}
                </span>
                <div className="flex h-10 items-center justify-between rounded-md border border-slate-200/90 bg-white pr-2 pl-3.5 text-xs text-slate-700 shadow-2xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200">
                  <span className="truncate font-medium">
                    {text.protocolValue}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowOidcDetails((prev) => !prev)}
                    aria-expanded={showOidcDetails}
                    aria-label="Toggle Keycloak OIDC endpoint details"
                    className="inline-flex size-7 shrink-0 items-center justify-center rounded text-slate-500 hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:hover:bg-slate-800 dark:hover:text-slate-200"
                  >
                    {showOidcDetails ? (
                      <EyeOff className="size-4" aria-hidden="true" />
                    ) : (
                      <Eye className="size-4" aria-hidden="true" />
                    )}
                  </button>
                </div>

                {showOidcDetails ? (
                  <div className="rounded-md border border-slate-200/80 bg-white/80 px-3 py-2 font-mono text-[11px] text-slate-600 dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-400">
                    <div>Client: {clientId}</div>
                    <div className="truncate">Issuer: {issuer}</div>
                  </div>
                ) : null}
              </div>

              {/* Meta Row mirroring reference footer alignment */}
              <div className="flex items-center justify-between pt-0.5 text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
                  <ShieldCheck
                    className="size-3.5 text-[#1B42A3] dark:text-blue-400"
                    aria-hidden="true"
                  />
                  <span>{text.pkceNote}</span>
                </span>
                <span className="font-bold text-slate-900 dark:text-slate-100">
                  {text.regionLabel}
                </span>
              </div>

              {/* Rounded Pill Royal Blue CTA Button matching screenshot */}
              <button
                type="button"
                disabled={isPending}
                onClick={handleKeycloakLogin}
                className="mt-1 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-linear-to-r from-[#193B94] to-[#1E4AC2] px-6 text-xs font-bold tracking-wider text-white uppercase shadow-[0_6px_18px_rgba(25,59,148,0.35)] transition-all hover:from-[#15317D] hover:to-[#193FA6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-75"
              >
                {isPending ? (
                  <>
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    <span>{text.loadingCta}</span>
                  </>
                ) : (
                  <span>{text.loginCta}</span>
                )}
              </button>
            </div>
          </section>
        );
      }}
    </LoginCanvas>
  );
}
