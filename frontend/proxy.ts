import { getToken } from "next-auth/jwt";
import { NextResponse, type NextRequest } from "next/server";
import { sanitizeRedirectPath } from "@/features/authentication/utils/redirect";
import {
  canAccessRoute,
  getDefaultDashboardRoute,
  isProtectedDashboardPath,
} from "@/features/authentication/utils/roles";
import { getAuthCookieConfig } from "@/services/auth-service/auth-config";
import { getServerAuthEnv } from "@/services/auth-service/env.server";
import type { ApplicationRole } from "@/shared/constants/roles";

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const env = getServerAuthEnv();
  const cookieCfg = getAuthCookieConfig();

  const token = await getToken({
    req: request,
    secret: env.authSecret,
    secureCookie: cookieCfg.useSecureCookies,
    salt: cookieCfg.sessionTokenName,
  });

  const isAuthenticated = Boolean(
    token?.sub && token.error !== "RefreshAccessTokenError",
  );
  const roles = (
    Array.isArray(token?.roles) ? token.roles : []
  ) as ApplicationRole[];

  if (pathname === "/post-login") {
    if (!isAuthenticated) {
      return NextResponse.redirect(new URL("/login", request.url));
    }
    const defaultRoute = getDefaultDashboardRoute(roles);
    if (!defaultRoute) {
      return NextResponse.redirect(
        new URL("/unauthorized?reason=no_role", request.url),
      );
    }
    const nextParam = sanitizeRedirectPath(
      request.nextUrl.searchParams.get("next"),
      "",
    );
    const target =
      nextParam && canAccessRoute(roles, nextParam) ? nextParam : defaultRoute;
    return NextResponse.redirect(new URL(target, request.url));
  }

  if (pathname === "/login") {
    const hasAuthError = request.nextUrl.searchParams.has("error");
    if (isAuthenticated && !hasAuthError) {
      const target = getDefaultDashboardRoute(roles) ?? "/unauthorized?reason=no_role";
      return NextResponse.redirect(new URL(target, request.url));
    }

    const response = NextResponse.next();
    response.headers.set("x-asseterp-route", pathname);
    return response;
  }

  if (isProtectedDashboardPath(pathname)) {
    if (!isAuthenticated) {
      const loginUrl = new URL("/login", request.url);
      const safeCallback = sanitizeRedirectPath(`${pathname}${search}`, "");
      if (safeCallback) {
        loginUrl.searchParams.set("callbackUrl", safeCallback);
      }
      if (token?.error === "RefreshAccessTokenError") {
        loginUrl.searchParams.set("error", "SessionExpired");
      }
      return NextResponse.redirect(loginUrl);
    }

    if (!canAccessRoute(roles, pathname)) {
      const unauthorizedUrl = new URL("/unauthorized", request.url);
      unauthorizedUrl.searchParams.set(
        "reason",
        roles.length === 0 ? "no_role" : "forbidden",
      );
      unauthorizedUrl.searchParams.set("from", pathname);
      return NextResponse.redirect(unauthorizedUrl);
    }
  }

  const response = NextResponse.next();
  response.headers.set("x-asseterp-route", pathname);
  return response;
}

export const config = {
  matcher: [
    "/login",
    "/post-login",
    "/admin/:path*",
    "/store/:path*",
    "/assets/:path*",
    "/custodian/:path*",
    "/maintenance/:path*",
    "/manager/:path*",
    "/auditor/:path*",
  ],
};
