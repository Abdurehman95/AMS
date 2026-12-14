"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

interface LogoutButtonProps {
  variant?: "menu" | "button";
  className?: string;
}

export function LogoutButton({
  variant = "button",
  className,
}: LogoutButtonProps) {
  const router = useRouter();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  async function executeLogout() {
    setIsLoggingOut(true);
    try {
      const response = await fetch("/api/auth/keycloak-logout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
      });
      if (response.ok) {
        const data = (await response.json()) as { logoutUrl?: string };
        if (data.logoutUrl && /^https?:\/\//i.test(data.logoutUrl)) {
          window.location.assign(data.logoutUrl);
          return;
        }
      }
    } catch {
      // Fall back to safe login redirect if logout API network fails
    }

    router.push("/login?loggedOut=1");
  }

  return (
    <>
      {variant === "menu" ? (
        <button
          type="button"
          onClick={() => setConfirmOpen(true)}
          className={
            className ??
            "flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-xs font-medium text-destructive hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          }
        >
          <LogOut className="size-3.5" aria-hidden="true" />
          <span>Sign Out</span>
        </button>
      ) : (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setConfirmOpen(true)}
          className={className}
        >
          <LogOut className="size-4" aria-hidden="true" />
          <span>Sign Out</span>
        </Button>
      )}

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Sign out of Asset-ERP?</AlertDialogTitle>
            <AlertDialogDescription>
              This will end your local session and terminate your Keycloak
              Single Sign-On session.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isLoggingOut}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={isLoggingOut}
              onClick={executeLogout}
            >
              {isLoggingOut ? "Signing out..." : "Confirm Sign Out"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
