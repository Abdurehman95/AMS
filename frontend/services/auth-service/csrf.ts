import type { NextRequest } from "next/server";
import { getServerAuthEnv } from "@/services/auth-service/env.server";

const STATE_CHANGING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/**
 * Fail-closed CSRF same-origin validator for cookie-authenticated BFF mutations.
 * Accepts matching `Origin`, falling back to matching `Referer` origin or
 * `Sec-Fetch-Site: same-origin`. Rejects missing or cross-origin requests.
 */
export function isSameOriginMutation(request: NextRequest): boolean {
  if (!STATE_CHANGING_METHODS.has(request.method.toUpperCase())) {
    return true;
  }

  let allowedOrigins: Set<string>;
  try {
    allowedOrigins = new Set([
      request.nextUrl.origin,
      new URL(getServerAuthEnv().appUrl).origin,
    ]);
  } catch {
    return false;
  }

  const origin = request.headers.get("origin");
  if (origin) {
    return allowedOrigins.has(origin);
  }

  const referer = request.headers.get("referer");
  if (referer) {
    try {
      return allowedOrigins.has(new URL(referer).origin);
    } catch {
      return false;
    }
  }

  const secFetchSite = request.headers.get("sec-fetch-site");
  if (secFetchSite === "same-origin") {
    return true;
  }

  return false;
}
