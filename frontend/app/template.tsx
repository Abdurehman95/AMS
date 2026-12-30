import type { ReactNode } from "react";

/**
 * Re-mounts on every route navigation and page refresh so all Assetra pages
 * play the same smooth GPU-composited entrance animation (respecting
 * prefers-reduced-motion via CSS).
 */
export default function Template({ children }: { children: ReactNode }) {
  return <div className="animate-page-reveal min-h-full">{children}</div>;
}

