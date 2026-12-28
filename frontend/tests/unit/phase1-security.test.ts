import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  normalizeGatewayApiPath,
  POST as gatewayPost,
} from "@/app/api/gateway/[...path]/route";
import { POST as keepAlivePost } from "@/app/api/auth/keep-alive/route";
import { POST as logoutPost } from "@/app/api/auth/keycloak-logout/route";
import { POST as changePasswordPost } from "@/app/api/profile/change-password/route";
import {
  GET as avatarGet,
  POST as avatarPost,
} from "@/app/api/profile/avatar/route";
import { createNextAuthConfig } from "@/services/auth-service/auth-config";
import { isSameOriginMutation } from "@/services/auth-service/csrf";
import { validatePasswordPolicy } from "@/shared/constants/password-policy";
import * as keycloakCreds from "@/services/auth-service/keycloak-credentials";
import * as sessionModule from "@/services/auth-service/session";
import * as keycloakAdmin from "@/services/keycloak-admin/client";

describe("Phase 1 Security Hardening — Frontend & BFF", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("enforces fail-closed same-origin CSRF checks on state-changing requests", () => {
    expect(
      isSameOriginMutation(new NextRequest("http://localhost:3000/api/gateway/api/v1/assets")),
    ).toBe(true);

    expect(
      isSameOriginMutation(
        new NextRequest("http://localhost:3000/api/gateway/api/v1/assets", {
          method: "POST",
        }),
      ),
    ).toBe(false);

    expect(
      isSameOriginMutation(
        new NextRequest("http://localhost:3000/api/gateway/api/v1/assets", {
          method: "POST",
          headers: { origin: "https://evil.example" },
        }),
      ),
    ).toBe(false);

    expect(
      isSameOriginMutation(
        new NextRequest("http://localhost:3000/api/gateway/api/v1/assets", {
          method: "POST",
          headers: { origin: "http://localhost:3000" },
        }),
      ),
    ).toBe(true);

    expect(
      isSameOriginMutation(
        new NextRequest("http://localhost:3000/api/gateway/api/v1/assets", {
          method: "DELETE",
          headers: { referer: "http://localhost:3000/admin/users" },
        }),
      ),
    ).toBe(true);

    expect(
      isSameOriginMutation(
        new NextRequest("http://localhost:3000/api/gateway/api/v1/assets", {
          method: "PATCH",
          headers: { "sec-fetch-site": "same-origin" },
        }),
      ),
    ).toBe(true);
  });

  it("blocks encoded and double-encoded path traversal in normalizeGatewayApiPath", () => {
    expect(normalizeGatewayApiPath(["api", "v1", "%2e%2e", "internal"])).toBeNull();
    expect(normalizeGatewayApiPath(["api", "v1", "%252e%252e", "admin"])).toBeNull();
    expect(normalizeGatewayApiPath(["api", "v1", "a%2fb"])).toBeNull();
    expect(normalizeGatewayApiPath(["api", "v1", "a%5cb"])).toBeNull();
    expect(normalizeGatewayApiPath(["api", "v1", "a%00b"])).toBeNull();
    expect(normalizeGatewayApiPath(["api", "v1", "assets"])).toBe("/api/v1/assets");
  });

  it("blocks missing-origin mutations on gateway and keycloak logout", async () => {
    const gwRes = await gatewayPost(
      new NextRequest("http://localhost:3000/api/gateway/api/v1/assets", {
        method: "POST",
      }),
      { params: Promise.resolve({ path: ["api", "v1", "assets"] }) },
    );
    expect(gwRes.status).toBe(403);

    const logoutRes = await logoutPost(
      new NextRequest("http://localhost:3000/api/auth/keycloak-logout", {
        method: "POST",
      }),
    );
    expect(logoutRes.status).toBe(403);
  });

  it("sanitizes KeycloakAdminError details on password change and enforces policy length", async () => {
    vi.spyOn(sessionModule, "resolveServerAccessToken").mockResolvedValue({
      accessToken: "valid-token",
      refreshedJwt: null,
      expired: false,
      jwt: {
        sub: "user-1",
        preferredUsername: "jdoe",
      },
    });
    vi.spyOn(keycloakCreds, "authenticateWithKeycloakCredentials").mockResolvedValue({
      id: "user-1",
      username: "jdoe",
      name: "John Doe",
      email: "jdoe@example.com",
      roles: ["ASSET_OFFICER"],
      assignedRoles: ["ASSET_OFFICER"],
      permissions: [],
      accessToken: "t",
      refreshToken: "r",
      idToken: "i",
      expiresAt: 9999999999,
    });
    vi.spyOn(keycloakAdmin, "updateOwnKeycloakPassword").mockRejectedValue(
      new keycloakAdmin.KeycloakAdminError(
        503,
        "KEYCLOAK_ADMIN_UNCONFIGURED",
        "Server environment variables KEYCLOAK_ADMIN and KEYCLOAK_ADMIN_PASSWORD are required.",
      ),
    );

    const res = await changePasswordPost(
      new NextRequest("http://localhost:3000/api/profile/change-password", {
        method: "POST",
        headers: {
          origin: "http://localhost:3000",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          currentPassword: "OldPassword!123",
          newPassword: "NewStrongPassword!456",
        }),
      }),
    );

    expect(res.status).toBe(502);
    const body = (await res.json()) as { detail: string };
    expect(body.detail).not.toContain("KEYCLOAK_ADMIN");
  });

  it("hardens avatar responses with nosniff and safe MIME fallback and rejects spoofed magic bytes", async () => {
    vi.spyOn(sessionModule, "resolveServerAccessToken").mockResolvedValue({
      accessToken: "valid-token",
      refreshedJwt: null,
      expired: false,
      jwt: { sub: "user-1" },
    });
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("<svg onload=alert(1)></svg>", {
        status: 200,
        headers: { "Content-Type": "image/svg+xml" },
      }),
    );

    const getRes = await avatarGet(
      new NextRequest("http://localhost:3000/api/profile/avatar"),
    );
    expect(getRes.status).toBe(200);
    expect(getRes.headers.get("content-type")).toBe("application/octet-stream");
    expect(getRes.headers.get("x-content-type-options")).toBe("nosniff");

    const form = new FormData();
    form.append(
      "file",
      new File(["not-a-real-png-file"], "evil.png", { type: "image/png" }),
    );
    const postRes = await avatarPost(
      new NextRequest("http://localhost:3000/api/profile/avatar", {
        method: "POST",
        headers: { origin: "http://localhost:3000" },
        body: form,
      }),
    );
    expect(postRes.status).toBe(400);
  });

  it("configures explicit HttpOnly/SameSite cookie flags and excludes tokens from session", async () => {
    const config = createNextAuthConfig();
    expect(config.cookies?.sessionToken?.options?.httpOnly).toBe(true);
    expect(config.cookies?.sessionToken?.options?.sameSite).toBe("lax");
    expect(config.cookies?.sessionToken?.options?.path).toBe("/");

    const sessionResult = await config.callbacks!.session!({
      session: {
        sessionToken: "",
        userId: "u-1",
        user: {
          id: "",
          name: "",
          username: null,
          email: "",
          emailVerified: null,
          image: null,
          roles: [],
        },
        expires: "2099-01-01T00:00:00.000Z" as Date & string,
      },
      token: {
        sub: "u-1",
        name: "Admin",
        email: "admin@example.com",
        preferredUsername: "admin",
        roles: ["SYSTEM_ADMIN"],
        accessToken: "secret-access",
        refreshToken: "secret-refresh",
        idToken: "secret-id",
      },
      trigger: "update",
      newSession: undefined,
      user: undefined as never,
    });
    const serialized = JSON.stringify(sessionResult);
    expect(serialized).not.toContain("secret-access");
    expect(serialized).not.toContain("secret-refresh");
    expect(serialized).not.toContain("secret-id");
  });

  it("enforces the shared 8-char complexity password policy", () => {
    expect(validatePasswordPolicy("Ab1!xyz")).not.toBeNull();
    expect(validatePasswordPolicy("abcdefgh1!")).not.toBeNull();
    expect(validatePasswordPolicy("ABCDEFGH1!")).not.toBeNull();
    expect(validatePasswordPolicy("Abcdefgh!")).not.toBeNull();
    expect(validatePasswordPolicy("Abcdefgh1")).not.toBeNull();
    expect(validatePasswordPolicy("Abcd123!")).toBeNull();
  });

  it("blocks cross-origin keep-alive calls and refreshes active sessions without exposing tokens", async () => {
    const blocked = await keepAlivePost(
      new NextRequest("http://localhost:3000/api/auth/keep-alive", {
        method: "POST",
        headers: { origin: "https://evil.example" },
      }),
    );
    expect(blocked.status).toBe(403);

    vi.spyOn(sessionModule, "forceRefreshServerAccessToken").mockResolvedValue({
      accessToken: "secret-fresh-access",
      refreshedJwt: {
        sub: "u-1",
        accessToken: "secret-fresh-access",
        refreshToken: "secret-fresh-refresh",
        expiresAt: 1999999999,
      },
      expired: false,
    });
    const ok = await keepAlivePost(
      new NextRequest("http://localhost:3000/api/auth/keep-alive", {
        method: "POST",
        headers: { origin: "http://localhost:3000" },
      }),
    );
    expect(ok.status).toBe(200);
    const body = (await ok.json()) as { ok: boolean; expiresAt: number };
    expect(body.ok).toBe(true);
    expect(body.expiresAt).toBe(1999999999);
    expect(JSON.stringify(body)).not.toContain("secret-fresh");
  });
});

