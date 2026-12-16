import NextAuth, { type NextAuthConfig } from "next-auth";
import Keycloak from "next-auth/providers/keycloak";
import { sanitizeRedirectPath } from "@/features/authentication/utils/redirect";
import { extractRealmRolesFromJwt } from "@/features/authentication/utils/roles";
import { getServerAuthEnv } from "@/services/auth-service/env.server";
import {
  isAccessTokenExpiringSoon,
  refreshKeycloakAccessToken,
} from "@/services/auth-service/token-refresh";

const SESSION_MAX_AGE_SECONDS = 8 * 60 * 60;

export function getAuthCookieConfig() {
  const env = getServerAuthEnv();
  const useSecureCookies = env.appUrl.startsWith("https://");
  const prefix = useSecureCookies ? "__Secure-" : "";

  return {
    useSecureCookies,
    sessionTokenName: `${prefix}authjs.session-token`,
    callbackUrlName: `${prefix}authjs.callback-url`,
    csrfTokenName: `${useSecureCookies ? "__Host-" : ""}authjs.csrf-token`,
  } as const;
}

export function createNextAuthConfig(): NextAuthConfig {
  const env = getServerAuthEnv();
  const cookieCfg = getAuthCookieConfig();

  return {
    secret: env.authSecret,
    trustHost: true,
    useSecureCookies: cookieCfg.useSecureCookies,
    session: {
      strategy: "jwt",
      maxAge: SESSION_MAX_AGE_SECONDS,
    },
    pages: {
      signIn: "/login",
      error: "/login",
    },
    providers: [
      Keycloak({
        clientId: env.keycloakClientId,
        clientSecret: env.keycloakClientSecret,
        issuer: env.keycloakIssuerUrl,
        checks: ["pkce", "state", "nonce"],
        authorization: {
          params: {
            scope: "openid profile email",
          },
        },
        client: {
          // Public client `asset-erp-web` uses PKCE S256 with no client secret
          token_endpoint_auth_method: env.keycloakClientSecret
            ? "client_secret_post"
            : "none",
        },
      }),
    ],
    callbacks: {
      async jwt({ token, account, profile, trigger }) {
        if (account) {
          const roles = extractRealmRolesFromJwt(
            account.access_token ?? account.id_token,
          );
          const preferredUsername =
            typeof profile?.preferred_username === "string"
              ? profile.preferred_username
              : typeof token.preferredUsername === "string"
                ? token.preferredUsername
                : null;

          return {
            ...token,
            sub: account.providerAccountId ?? token.sub,
            name:
              typeof profile?.name === "string"
                ? profile.name
                : token.name ?? preferredUsername,
            email:
              typeof profile?.email === "string"
                ? profile.email
                : token.email ?? null,
            preferredUsername,
            roles,
            accessToken: account.access_token,
            refreshToken: account.refresh_token,
            idToken: account.id_token,
            expiresAt:
              typeof account.expires_at === "number"
                ? account.expires_at
                : Math.floor(Date.now() / 1000) + 300,
            error: undefined,
          };
        }

        if (token.error === "RefreshAccessTokenError") {
          return token;
        }

        if (trigger !== "update" && !isAccessTokenExpiringSoon(token.expiresAt)) {
          return token;
        }

        return refreshKeycloakAccessToken(token);
      },

      async session({ session, token }) {
        // Only pass safe identity metadata & roles to browser session — NEVER tokens.
        return {
          ...session,
          user: {
            ...session.user,
            id: token.sub ?? "",
            name: token.name ?? null,
            email: token.email ?? null,
            username: token.preferredUsername ?? null,
            roles: token.roles ?? [],
          },
          error: token.error,
        };
      },

      async redirect({ url, baseUrl }) {
        if (url.startsWith("/")) {
          return `${baseUrl}${sanitizeRedirectPath(url, "/")}`;
        }

        try {
          const parsedTarget = new URL(url);
          const parsedBase = new URL(baseUrl);
          if (parsedTarget.origin === parsedBase.origin) {
            return parsedTarget.toString();
          }
        } catch {
          return baseUrl;
        }

        return baseUrl;
      },
    },
  };
}

export const { handlers, auth, signIn, signOut } = NextAuth(
  createNextAuthConfig,
);

