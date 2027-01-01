"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  ShieldCheck,
  User,
} from "lucide-react";
import { LoginCanvas } from "@/features/authentication/components/login-canvas";
import type { LoginLocale } from "@/features/authentication/types/auth.types";
import { resolveAuthError } from "@/features/authentication/utils/errors";
import { sanitizeRedirectPath } from "@/features/authentication/utils/redirect";
import { AssetraLogo } from "@/shared/components/branding/assetra-logo";

interface LoginCardProps {
  realm?: string;
  clientId?: string;
  issuer?: string;
  callbackUrl?: string | null;
  errorCode?: string | null;
  loggedOut?: boolean;
}

const COPY: Record<
  LoginLocale,
  {
    title: string;
    subtitle: string;
    usernameLabel: string;
    usernamePlaceholder: string;
    passwordLabel: string;
    passwordPlaceholder: string;
    invalidUsername: string;
    invalidPassword: string;
    loginCta: string;
    loggingInCta: string;
    keycloakCta: string;
    keycloakLoadingCta: string;
    footerText: string;
    loggedOutTitle: string;
    loggedOutDesc: string;
    showPasswordAria: string;
    hidePasswordAria: string;
  }
> = {
  en: {
    title: "Assetra",
    subtitle: "Secure access to your asset management system.",
    usernameLabel: "Username",
    usernamePlaceholder: "Enter your username",
    passwordLabel: "Password",
    passwordPlaceholder: "••••••••",
    invalidUsername: "Invalid credentials",
    invalidPassword: "Invalid credentials",
    loginCta: "Login",
    loggingInCta: "Signing in...",
    keycloakCta: "Sign in with Keycloak",
    keycloakLoadingCta: "Redirecting to Keycloak...",
    footerText: "Secure • Reliable • Enterprise Ready",
    loggedOutTitle: "Signed out cleanly",
    loggedOutDesc:
      "Your local Assetra session and Keycloak SSO state were cleared.",
    showPasswordAria: "Show password",
    hidePasswordAria: "Hide password",
  },
  am: {
    title: "Assetra",
    subtitle: "ወደ ንብረት አስተዳደር ስርዓትዎ ደህንነቱ የተጠበቀ መግቢያ።",
    usernameLabel: "የተጠቃሚ ስም",
    usernamePlaceholder: "የተጠቃሚ ስምዎን ያስገቡ",
    passwordLabel: "የይለፍ ቃል",
    passwordPlaceholder: "••••••••",
    invalidUsername: "የተሳሳቱ የመግቢያ መረጃዎች",
    invalidPassword: "የተሳሳቱ የመግቢያ መረጃዎች",
    loginCta: "ግባ",
    loggingInCta: "በመግባት ላይ...",
    keycloakCta: "በKeycloak ይግቡ",
    keycloakLoadingCta: "ወደ Keycloak በማዘዋወር ላይ...",
    footerText: "ደህንነቱ የተጠበቀ • አስተማማኝ • የድርጅት ዝግጁ",
    loggedOutTitle: "በሰላም ወጥተዋል",
    loggedOutDesc: "የአካባቢዎ መግቢያ እና የKeycloak ክፍለ ጊዜ ተጠናቋል።",
    showPasswordAria: "የይለፍ ቃል አሳይ",
    hidePasswordAria: "የይለፍ ቃል ደብቅ",
  },
};

function BrandShieldIcon() {
  return <AssetraLogo size={44} className="size-11" />;
}

function KeycloakEmblem() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="size-4.5 shrink-0"
    >
      <path
        d="M12 2L3.5 6.8V17.2L12 22L20.5 17.2V6.8L12 2Z"
        fill="#008AAA"
        fillOpacity="0.16"
        stroke="#008AAA"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M9.2 8.5L13.8 12L9.2 15.5M14.2 8.5H15.8V15.5H14.2"
        stroke="#006B8F"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function LoginCard({
  callbackUrl,
  errorCode,
  loggedOut = false,
}: LoginCardProps) {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [pendingMode, setPendingMode] = useState<
    "credentials" | "keycloak" | null
  >(null);
  const [clientError, setClientError] = useState<string | null>(null);

  const safeCallback = sanitizeRedirectPath(callbackUrl, "");
  const postLoginTarget = safeCallback
    ? `/post-login?next=${encodeURIComponent(safeCallback)}`
    : "/post-login";

  async function handleCredentialsLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanUsername = username.trim();
    if (!cleanUsername || !password) {
      setClientError("InvalidCredentials");
      return;
    }

    setPendingMode("credentials");
    setClientError(null);

    try {
      const result = await signIn("credentials", {
        username: cleanUsername,
        password,
        redirect: false,
        redirectTo: postLoginTarget,
      });

      if (result?.error) {
        setClientError(
          result.code === "KeycloakUnavailable"
            ? "KeycloakUnavailable"
            : result.code === "AccountSetupRequired"
              ? "AccountSetupRequired"
              : result.code === "AccountTemporarilyLocked"
                ? "AccountTemporarilyLocked"
                : "InvalidCredentials",
        );
        setPendingMode(null);
        return;
      }

      router.replace(postLoginTarget);
      router.refresh();
    } catch {
      setClientError("KeycloakUnavailable");
      setPendingMode(null);
    }
  }

  async function handleKeycloakLogin() {
    setPendingMode("keycloak");
    setClientError(null);

    try {
      await signIn("keycloak", {
        redirectTo: postLoginTarget,
      });
    } catch {
      setClientError("KeycloakUnavailable");
      setPendingMode(null);
    }
  }

  return (
    <LoginCanvas>
      {(locale) => {
        const text = COPY[locale];
        const rawErrorCode = clientError ?? errorCode;
        const activeError = resolveAuthError(rawErrorCode, locale);
        const isCredentialError =
          rawErrorCode === "InvalidCredentials" ||
          rawErrorCode === "CredentialsSignin";
        const isPending = pendingMode !== null;

        return (
          <section
            aria-labelledby="login-heading"
            className="w-full max-w-[420px] rounded-2xl border border-slate-100 bg-white px-5 py-6 shadow-[0_24px_60px_rgba(4,38,74,0.22)] dark:border-slate-800 dark:bg-slate-900 sm:px-9 sm:py-10"
          >
            <div className="flex flex-col items-center text-center">
              <BrandShieldIcon />
              <h1
                id="login-heading"
                className="mt-3 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100"
              >
                {text.title}
              </h1>
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                {text.subtitle}
              </p>
            </div>

            {activeError && isCredentialError ? (
              <span role="alert" className="sr-only">
                {activeError.title}
              </span>
            ) : null}

            {activeError && !isCredentialError ? (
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

            <form
              onSubmit={handleCredentialsLogin}
              autoComplete="off"
              className="mt-6 space-y-4"
            >
              <div className="space-y-1.5">
                <label
                  htmlFor="login-username"
                  className="block text-xs font-semibold text-slate-800 dark:text-slate-200"
                >
                  {text.usernameLabel}
                </label>
                <div className="relative flex items-center">
                  <User
                    className={`pointer-events-none absolute left-3.5 size-4 ${
                      isCredentialError ? "text-red-500" : "text-slate-400"
                    }`}
                    aria-hidden="true"
                  />
                  <input
                    id="login-username"
                    name="username"
                    type="text"
                    value={username}
                    onChange={(e) => {
                      setUsername(e.target.value);
                      if (clientError) setClientError(null);
                    }}
                    placeholder={text.usernamePlaceholder}
                    autoComplete="off"
                    required
                    aria-invalid={isCredentialError || undefined}
                    aria-describedby={
                      isCredentialError ? "login-username-error" : undefined
                    }
                    disabled={isPending}
                    className={`h-10 w-full rounded-lg border bg-white pr-3.5 pl-10 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-70 dark:bg-slate-950 dark:text-slate-100 ${
                      isCredentialError
                        ? "border-red-500 focus:border-red-500 focus:ring-red-500/20 dark:border-red-500"
                        : "border-slate-200 focus:border-[#04264A] focus:ring-[#04264A]/20 dark:border-slate-700"
                    }`}
                  />
                </div>
                {isCredentialError ? (
                  <p
                    id="login-username-error"
                    className="text-[11px] font-medium text-red-600 dark:text-red-400"
                  >
                    {text.invalidUsername}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="login-password"
                  className="block text-xs font-semibold text-slate-800 dark:text-slate-200"
                >
                  {text.passwordLabel}
                </label>
                <div className="relative flex items-center">
                  <Lock
                    className={`pointer-events-none absolute left-3.5 size-4 ${
                      isCredentialError ? "text-red-500" : "text-slate-400"
                    }`}
                    aria-hidden="true"
                  />
                  <input
                    id="login-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (clientError) setClientError(null);
                    }}
                    placeholder={text.passwordPlaceholder}
                    autoComplete="new-password"
                    required
                    aria-invalid={isCredentialError || undefined}
                    aria-describedby={
                      isCredentialError ? "login-password-error" : undefined
                    }
                    disabled={isPending}
                    className={`h-10 w-full rounded-lg border bg-white pr-10 pl-10 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-70 dark:bg-slate-950 dark:text-slate-100 ${
                      isCredentialError
                        ? "border-red-500 focus:border-red-500 focus:ring-red-500/20 dark:border-red-500"
                        : "border-slate-200 focus:border-[#04264A] focus:ring-[#04264A]/20 dark:border-slate-700"
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword
                        ? text.hidePasswordAria
                        : text.showPasswordAria
                    }
                    className="absolute right-2 inline-flex size-7 items-center justify-center rounded text-slate-500 hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:hover:bg-slate-800 dark:hover:text-slate-200"
                  >
                    {showPassword ? (
                      <EyeOff className="size-4" aria-hidden="true" />
                    ) : (
                      <Eye className="size-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                {isCredentialError ? (
                  <p
                    id="login-password-error"
                    className="text-[11px] font-medium text-red-600 dark:text-red-400"
                  >
                    {text.invalidPassword}
                  </p>
                ) : null}
              </div>

              <div className="space-y-2.5 pt-1">
                <button
                  type="submit"
                  disabled={isPending}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-[20px] bg-[#04264A] px-6 text-xs font-semibold text-white shadow-[0_6px_18px_rgba(4,38,74,0.3)] transition-colors hover:bg-[#06325F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#04264A] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-75"
                >
                  {pendingMode === "credentials" ? (
                    <>
                      <Loader2
                        className="size-4 animate-spin"
                        aria-hidden="true"
                      />
                      <span>{text.loggingInCta}</span>
                    </>
                  ) : (
                    <span>{text.loginCta}</span>
                  )}
                </button>

                <button
                  type="button"
                  disabled={isPending}
                  onClick={handleKeycloakLogin}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-[20px] border border-slate-200 bg-white px-6 text-xs font-semibold text-slate-800 shadow-2xs transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#04264A] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-75 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:hover:bg-slate-800"
                >
                  {pendingMode === "keycloak" ? (
                    <>
                      <Loader2
                        className="size-4 animate-spin"
                        aria-hidden="true"
                      />
                      <span>{text.keycloakLoadingCta}</span>
                    </>
                  ) : (
                    <>
                      <KeycloakEmblem />
                      <span>{text.keycloakCta}</span>
                    </>
                  )}
                </button>
              </div>
            </form>

            <div className="mt-6 flex items-center justify-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              <ShieldCheck
                className="size-3.5 text-slate-500 dark:text-slate-400"
                aria-hidden="true"
              />
              <span>{text.footerText}</span>
            </div>
          </section>
        );
      }}
    </LoginCanvas>
  );
}
