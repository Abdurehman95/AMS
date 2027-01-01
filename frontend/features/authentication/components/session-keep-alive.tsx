"use client";

import { useEffect, useRef } from "react";

const KEEP_ALIVE_INTERVAL_MS = 30_000;
const ACTIVITY_WINDOW_MS = 60_000;

/**
 * Refreshes the encrypted BFF session every 30 seconds while the user is
 * actively using the dashboard (still well within the 60s expiry-refresh window).
 * Pauses when the tab is hidden or idle so abandoned sessions still expire per
 * Keycloak policy.
 */
export function SessionKeepAlive() {
  const lastActivityRef = useRef<number>(0);
  const stoppedRef = useRef<boolean>(false);

  useEffect(() => {
    lastActivityRef.current = Date.now();
    const markActive = () => {
      lastActivityRef.current = Date.now();
    };

    const events: ReadonlyArray<keyof WindowEventMap> = [
      "mousemove",
      "mousedown",
      "keydown",
      "scroll",
      "touchstart",
      "focus",
    ];

    for (const eventName of events) {
      window.addEventListener(eventName, markActive, { passive: true });
    }

    const intervalId = window.setInterval(() => {
      if (stoppedRef.current) return;
      if (document.visibilityState !== "visible") return;
      if (Date.now() - lastActivityRef.current > ACTIVITY_WINDOW_MS) return;

      void fetch("/api/auth/keep-alive", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
      })
        .then((res) => {
          if (res.status === 401) {
            stoppedRef.current = true;
          }
        })
        .catch(() => {
          // Transient network errors are retried on the next 15s tick.
        });
    }, KEEP_ALIVE_INTERVAL_MS);

    return () => {
      window.clearInterval(intervalId);
      for (const eventName of events) {
        window.removeEventListener(eventName, markActive);
      }
    };
  }, []);

  return null;
}

