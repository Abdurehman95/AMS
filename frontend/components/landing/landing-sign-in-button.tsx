"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface LandingSignInButtonProps {
  label?: string;
  variant?: "primary" | "inverted" | "link";
  className?: string;
  showArrow?: boolean;
  onNavigate?: () => void;
  children?: ReactNode;
}

/**
 * Shared client Sign-In handler invoked across all five Landing Page CTAs.
 * Routes visitors to the existing ITAM authentication entry point (`/login`),
 * preserving Keycloak OIDC PKCE and credential sign-in without exposing internals.
 */
export function LandingSignInButton({
  label = "Sign In",
  variant = "primary",
  className,
  showArrow = true,
  onNavigate,
  children,
}: LandingSignInButtonProps) {
  const router = useRouter();

  const handleSignIn = () => {
    onNavigate?.();
    router.push("/login");
  };

  if (variant === "link") {
    return (
      <button
        type="button"
        onClick={handleSignIn}
        className={cn(
          "inline-flex items-center gap-1.5 text-sm text-[#D0D7E2] transition-colors duration-200 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:ring-offset-2 focus-visible:ring-offset-[#252B35] motion-reduce:transition-none",
          className,
        )}
      >
        <span>{children ?? label}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleSignIn}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-[20px] px-5 py-2.5 text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0756A5] focus-visible:ring-offset-2 motion-reduce:transition-none",
        variant === "primary"
          ? "bg-[#0756A5] text-white shadow-xs hover:bg-[#06488B] active:bg-[#053D77]"
          : "bg-white text-[#0756A5] shadow-xs hover:bg-[#F3F5F8] active:bg-[#E6EBF1] focus-visible:ring-white focus-visible:ring-offset-[#0756A5]",
        className,
      )}
    >
      <span>{children ?? label}</span>
      {showArrow ? <ArrowRight className="size-4 shrink-0" aria-hidden="true" /> : null}
    </button>
  );
}

