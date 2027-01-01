import type { ReactNode } from "react";

/**
 * Nested inside `(dashboard)/layout.tsx` so route pages still play the smooth
 * GPU-composited entrance animation on navigation and refresh WITHOUT
 * unmounting the persistent `AppShell`, sidebar, header, or keep-alive timer.
 */
export default function DashboardTemplate({
  children,
}: {
  children: ReactNode;
}) {
  return <div className="animate-page-reveal min-h-full">{children}</div>;
}

