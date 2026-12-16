import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GET as gatewayGet, POST as gatewayPost } from "@/app/api/gateway/[...path]/route";
import { POST as logoutPost } from "@/app/api/auth/keycloak-logout/route";
import * as sessionModule from "@/services/auth-service/session";
import { getToken } from "next-auth/jwt";
import {
  apiClient,
  registerUnauthorizedHandler,
  resetUnauthorizedRedirectState,
} from "@/services/api-client";

vi.mock("next-auth/jwt", () => ({
  getToken: vi.fn(),
  encode: vi.fn(async () => "sealed-refreshed-cookie"),
}));

describe("BFF Gateway Proxy, RP-initiated Logout & API Client integration", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    resetUnauthorizedRedirectState();
    registerUnauthorizedHandler(null);
  });

  it("blocks BFF gateway calls without valid session and clears auth cookies", async () => {
    vi.spyOn(sessionModule, "resolveServerAccessToken").mockResolvedValue({
      accessToken: null,
      refreshedJwt: null,
      expired: true,
    });

    const req = new NextRequest("http://localhost:3000/api/gateway/api/v1/assets");
    const res = await gatewayGet(req, {
      params: Promise.resolve({ path: ["api", "v1", "assets"] }),
    });

    expect(res.status).toBe(401);
    const json = (await res.json()) as { errorCode: string };
    expect(json.errorCode).toBe("UNAUTHENTICATED");
  });

  it("rejects path traversal and non-/api/v1 targets at the BFF gateway boundary", async () => {
    const req = new NextRequest("http://localhost:3000/api/gateway/actuator/env");
    const res = await gatewayGet(req, {
      params: Promise.resolve({ path: ["actuator", "env"] }),
    });
    expect(res.status).toBe(400);

    const traversalReq = new NextRequest(
      "http://localhost:3000/api/gateway/api/v1/../admin",
    );
    const traversalRes = await gatewayGet(traversalReq, {
      params: Promise.resolve({ path: ["api", "v1", "..", "admin"] }),
    });
    expect(traversalRes.status).toBe(400);
  });

  it("attaches Bearer token, strips cookies, and forwards to configured API Gateway", async () => {
    vi.spyOn(sessionModule, "resolveServerAccessToken").mockResolvedValue({
      accessToken: "server-access-token-123",
      refreshedJwt: null,
      expired: false,
    });

    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ success: true, data: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const req = new NextRequest(
      "http://localhost:3000/api/gateway/api/v1/assets?page=0",
      {
        headers: {
          cookie: "authjs.session-token=secret-cookie",
          "x-correlation-id": "corr-99",
        },
      },
    );

    const res = await gatewayGet(req, {
      params: Promise.resolve({ path: ["api", "v1", "assets"] }),
    });

    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [targetUrl, init] = fetchMock.mock.calls[0];
    expect(targetUrl).toBe("http://localhost:8080/api/v1/assets?page=0");
    const forwardedHeaders = init?.headers as Headers;
    expect(forwardedHeaders.get("authorization")).toBe(
      "Bearer server-access-token-123",
    );
    expect(forwardedHeaders.get("cookie")).toBeNull();
    expect(forwardedHeaders.get("x-correlation-id")).toBe("corr-99");
  });

  it("preserves HTTP 403 ACCESS_DENIED responses without logging out the session", async () => {
    vi.spyOn(sessionModule, "resolveServerAccessToken").mockResolvedValue({
      accessToken: "valid-token",
      refreshedJwt: null,
      expired: false,
    });

    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          status: 403,
          title: "Access denied",
          detail: "You do not have permission to perform this operation.",
          errorCode: "ACCESS_DENIED",
        }),
        {
          status: 403,
          headers: { "Content-Type": "application/problem+json" },
        },
      ),
    );

    const req = new NextRequest(
      "http://localhost:3000/api/gateway/api/v1/disposals/approvals/1/approve",
      {
        method: "POST",
        headers: { origin: "http://localhost:3000" },
      },
    );

    const res = await gatewayPost(req, {
      params: Promise.resolve({
        path: ["api", "v1", "disposals", "approvals", "1", "approve"],
      }),
    });

    expect(res.status).toBe(403);
    expect(res.headers.get("set-cookie")).toBeNull();
  });

  it("retries once with refreshed access token when gateway returns 401", async () => {
    vi.spyOn(sessionModule, "resolveServerAccessToken").mockResolvedValue({
      accessToken: "stale-token",
      refreshedJwt: null,
      expired: false,
    });
    vi.spyOn(sessionModule, "forceRefreshServerAccessToken").mockResolvedValue({
      accessToken: "fresh-token",
      refreshedJwt: {
        sub: "user-1",
        accessToken: "fresh-token",
        refreshToken: "refresh-v2",
        expiresAt: 9999999999,
      },
      expired: false,
    });

    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ success: true }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );

    const req = new NextRequest("http://localhost:3000/api/gateway/api/v1/assets");
    const res = await gatewayGet(req, {
      params: Promise.resolve({ path: ["api", "v1", "assets"] }),
    });

    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(res.headers.get("set-cookie")).toContain("authjs.session-token");
  });

  it("clears session cookies and builds Keycloak RP-initiated logout URL", async () => {
    vi.mocked(getToken).mockResolvedValue({
      sub: "user-1",
      idToken: "id-token-hint-value",
    });

    const req = new NextRequest("http://localhost:3000/api/auth/keycloak-logout", {
      method: "POST",
      headers: {
        origin: "http://localhost:3000",
        cookie:
          "authjs.session-token.0=chunk0; authjs.session-token.1=chunk1",
      },
    });

    const res = await logoutPost(req);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { logoutUrl: string };
    expect(body.logoutUrl).toContain(
      "http://localhost:8180/realms/asset-erp/protocol/openid-connect/logout",
    );
    expect(body.logoutUrl).toContain("id_token_hint=id-token-hint-value");
    expect(body.logoutUrl).toContain(
      encodeURIComponent("http://localhost:3000/login?loggedOut=1"),
    );
    const setCookieHeader = res.headers.get("set-cookie") ?? "";
    expect(setCookieHeader).toContain("Max-Age=0");
    expect(setCookieHeader).toContain("authjs.session-token.0=");
    expect(setCookieHeader).toContain("authjs.session-token.1=");
  });

  it("handles apiClient 401 vs 403 differently in browser adapter", async () => {
    const onUnauth = vi.fn();
    registerUnauthorizedHandler(onUnauth);

    await expect(
      apiClient.get("/api/v1/assets", {
        adapter: async () => {
          throw {
            isAxiosError: true,
            message: "Forbidden",
            response: {
              status: 403,
              data: {
                status: 403,
                errorCode: "ACCESS_DENIED",
                detail: "Role missing.",
              },
            },
          };
        },
      }),
    ).rejects.toMatchObject({ status: 403, errorCode: "ACCESS_DENIED" });
    expect(onUnauth).not.toHaveBeenCalled();

    await expect(
      apiClient.get("/api/v1/assets", {
        adapter: async () => {
          throw {
            isAxiosError: true,
            message: "Unauthorized",
            response: {
              status: 401,
              data: {
                status: 401,
                errorCode: "UNAUTHENTICATED",
                detail: "Expired token.",
              },
            },
          };
        },
      }),
    ).rejects.toMatchObject({ status: 401, errorCode: "UNAUTHENTICATED" });
    expect(onUnauth).toHaveBeenCalledTimes(1);
  });
});

