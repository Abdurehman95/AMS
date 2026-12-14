/**
 * Validates relative navigation paths to eliminate open-redirect and auth callback loop risks.
 */
export function sanitizeRedirectPath(
  rawUrl: string | null | undefined,
  fallback = "/",
): string {
  if (!rawUrl || typeof rawUrl !== "string") {
    return fallback;
  }

  const trimmed = rawUrl.trim();

  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\") ||
    trimmed.includes("\r") ||
    trimmed.includes("\n") ||
    trimmed.includes("\\")
  ) {
    return fallback;
  }

  // Prevent auth endpoints or login self-redirect loops
  if (
    trimmed.startsWith("/api/auth") ||
    trimmed === "/login" ||
    trimmed.startsWith("/login?")
  ) {
    return fallback;
  }

  try {
    const parsed = new URL(trimmed, "http://localhost");
    if (parsed.origin !== "http://localhost") {
      return fallback;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

export function isSafeSameOriginUrl(url: string, baseUrl: string): boolean {
  try {
    const target = new URL(url, baseUrl);
    const origin = new URL(baseUrl).origin;
    return target.origin === origin;
  } catch {
    return false;
  }
}

