import { NextResponse, type NextRequest } from "next/server";

/**
 * Next.js 16 request proxy (replacement for deprecated middleware.ts).
 * Prepares protected route boundary matching for P2 Keycloak session checks.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const response = NextResponse.next();
  response.headers.set("x-asseterp-route", pathname);
  return response;
}

export const config = {
  matcher: [
    "/login",
    "/admin/:path*",
    "/store/:path*",
    "/assets/:path*",
    "/custodian/:path*",
    "/maintenance/:path*",
    "/manager/:path*",
    "/auditor/:path*",
  ],
};

