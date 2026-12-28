import { encode, getToken } from "next-auth/jwt";
import { NextResponse, type NextRequest } from "next/server";
import { sanitizeRedirectPath } from "@/features/authentication/utils/redirect";
import {
  canAccessRoute,
  getDefaultDashboardRoute,
  isProtectedDashboardPath,
} from "@/features/authentication/utils/roles";
import { getAuthCookieConfig } from "@/services/auth-service/auth-config";
import { getServerAuthEnv } from "@/services/auth-service/env.server";
import {
  isAccessTokenExpiringSoon,
  refreshKeycloakAccessToken,
} from "@/services/auth-service/token-refresh";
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

  if (pathname === "/") {
    if (!isAuthenticated) {
      const response = NextResponse.next();
      response.headers.set("x-asseterp-route", pathname);
      if (token?.error === "RefreshAccessTokenError") {
        response.cookies.set(cookieCfg.sessionTokenName, "", {
          httpOnly: true,
          sameSite: "lax",
          path: "/",
          secure: cookieCfg.useSecureCookies,
          maxAge: 0,
        });
      }
      return response;
    }

    if (isAccessTokenExpiringSoon(token?.expiresAt)) {
      const refreshed = token?.refreshToken
        ? await refreshKeycloakAccessToken(token)
        : null;
      if (!refreshed || refreshed.error === "RefreshAccessTokenError") {
        const response = NextResponse.next();
        response.headers.set("x-asseterp-route", pathname);
        response.cookies.set(cookieCfg.sessionTokenName, "", {
          httpOnly: true,
          sameSite: "lax",
          path: "/",
          secure: cookieCfg.useSecureCookies,
          maxAge: 0,
        });
        return response;
      }
      const refreshedTarget =
        getDefaultDashboardRoute(
          (Array.isArray(refreshed.roles) ? refreshed.roles : roles) as ApplicationRole[],
        ) ?? "/unauthorized?reason=no_role";
      const redirectRes = NextResponse.redirect(new URL(refreshedTarget, request.url));
      const encoded = await encode({
        token: refreshed,
        secret: env.authSecret,
        salt: cookieCfg.sessionTokenName,
      });
      redirectRes.cookies.set(cookieCfg.sessionTokenName, encoded, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: cookieCfg.useSecureCookies,
      });
      return redirectRes;
    }

    const target =
      getDefaultDashboardRoute(roles) ?? "/unauthorized?reason=no_role";
    return NextResponse.redirect(new URL(target, request.url));
  }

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
      if (isAccessTokenExpiringSoon(token?.expiresAt)) {
        const refreshed = token?.refreshToken
          ? await refreshKeycloakAccessToken(token)
          : null;
        if (!refreshed || refreshed.error === "RefreshAccessTokenError") {
          const response = NextResponse.next();
          response.headers.set("x-asseterp-route", pathname);
          response.cookies.set(cookieCfg.sessionTokenName, "", {
            httpOnly: true,
            sameSite: "lax",
            path: "/",
            secure: cookieCfg.useSecureCookies,
            maxAge: 0,
          });
          return response;
        }
        const refreshedRoles = (
          Array.isArray(refreshed.roles) ? refreshed.roles : []
        ) as ApplicationRole[];
        const target =
          getDefaultDashboardRoute(refreshedRoles) ?? "/unauthorized?reason=no_role";
        const redirectRes = NextResponse.redirect(new URL(target, request.url));
        const encoded = await encode({
          token: refreshed,
          secret: env.authSecret,
          salt: cookieCfg.sessionTokenName,
        });
        redirectRes.cookies.set(cookieCfg.sessionTokenName, encoded, {
          httpOnly: true,
          sameSite: "lax",
          path: "/",
          secure: cookieCfg.useSecureCookies,
          maxAge: 8 * 60 * 60,
        });
        return redirectRes;
      }

      const target = getDefaultDashboardRoute(roles) ?? "/unauthorized?reason=no_role";
      return NextResponse.redirect(new URL(target, request.url));
    }

    const response = NextResponse.next();
    response.headers.set("x-asseterp-route", pathname);
    if (token?.error === "RefreshAccessTokenError") {
      response.cookies.set(cookieCfg.sessionTokenName, "", {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: cookieCfg.useSecureCookies,
        maxAge: 0,
      });
    }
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
      if (token?.refreshToken) {
        const refreshed = await refreshKeycloakAccessToken(token);
        if (refreshed.error !== "RefreshAccessTokenError") {
          const refreshedRoles = (
            Array.isArray(refreshed.roles) ? refreshed.roles : []
          ) as ApplicationRole[];
          const encoded = await encode({
            token: refreshed,
            secret: env.authSecret,
            salt: cookieCfg.sessionTokenName,
          });

          if (canAccessRoute(refreshedRoles, pathname)) {
            const response = NextResponse.next();
            response.headers.set("x-asseterp-route", pathname);
            response.cookies.set(cookieCfg.sessionTokenName, encoded, {
              httpOnly: true,
              sameSite: "lax",
              path: "/",
              secure: cookieCfg.useSecureCookies,
              maxAge: 8 * 60 * 60,
            });
            return response;
          }

          const unauthorizedUrl = new URL("/unauthorized", request.url);
          unauthorizedUrl.searchParams.set(
            "reason",
            refreshedRoles.length === 0 ? "no_role" : "forbidden",
          );
          unauthorizedUrl.searchParams.set("from", pathname);
          const redirectRes = NextResponse.redirect(unauthorizedUrl);
          redirectRes.cookies.set(cookieCfg.sessionTokenName, encoded, {
            httpOnly: true,
            sameSite: "lax",
            path: "/",
            secure: cookieCfg.useSecureCookies,
            maxAge: 8 * 60 * 60,
          });
          return redirectRes;
        }

        if (isAccessTokenExpiringSoon(token.expiresAt)) {
          const loginUrl = new URL("/login", request.url);
          loginUrl.searchParams.set("error", "SessionExpired");
          return NextResponse.redirect(loginUrl);
        }
      }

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
    "/",
    "/login",
    "/post-login",
    "/profile",
    "/workspaces/:path*",
    "/admin/:path*",
    "/store/:path*",
    "/assets/:path*",
    "/custodian/:path*",
    "/maintenance/:path*",
    "/manager/:path*",
    "/auditor/:path*",
  ],
};
