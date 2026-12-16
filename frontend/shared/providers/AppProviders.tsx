"use client";

import type { ReactNode } from "react";
import type { Session } from "next-auth";
import { SessionProvider } from "next-auth/react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryProvider } from "@/shared/providers/QueryProvider";
import { ThemeProvider } from "@/shared/providers/ThemeProvider";
import { ToastProvider } from "@/shared/providers/ToastProvider";

interface AppProvidersProps {
  children: ReactNode;
  session?: Session | null;
}

export function AppProviders({ children, session }: AppProvidersProps) {
  // In Vitest/jsdom, default to an inert session unless provided so unrelated unit
  // tests do not trigger relative `/api/auth/session` fetch calls.
  const effectiveSession =
    session !== undefined
      ? session
      : process.env.VITEST === "true"
        ? null
        : undefined;

  return (
    <SessionProvider
      session={effectiveSession}
      refetchOnWindowFocus={false}
    >
      <ThemeProvider>
        <QueryProvider>
          <ToastProvider>
            <TooltipProvider>{children}</TooltipProvider>
          </ToastProvider>
        </QueryProvider>
      </ThemeProvider>
    </SessionProvider>
  );
}
