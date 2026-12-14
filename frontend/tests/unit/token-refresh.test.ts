import { afterEach, describe, expect, it, vi } from "vitest";
import {
  isAccessTokenExpiringSoon,
  refreshKeycloakAccessToken,
  resetInFlightRefreshesForTest,
} from "@/services/auth-service/token-refresh";

function fakeJwtWithRoles(roles: string[]): string {
  const header = Buffer.from(JSON.stringify({ alg: "none" })).toString("base64url");
  const payload = Buffer.from(
    JSON.stringify({
      sub: "user-42",
      realm_access: { roles },
    }),
  ).toString("base64url");
  return `${header}.${payload}.sig`;
}

describe("Keycloak token refresh and rotation handling", () => {
  afterEach(() => {
    resetInFlightRefreshesForTest();
    vi.restoreAllMocks();
  });

  it("identifies tokens within the 60s expiry renewal buffer", () => {
    expect(isAccessTokenExpiringSoon(1000, 900)).toBe(false);
    expect(isAccessTokenExpiringSoon(1000, 940)).toBe(true);
    expect(isAccessTokenExpiringSoon(undefined, 900)).toBe(true);
  });

  it("deduplicates concurrent refresh calls and respects rotated refresh tokens", async () => {
    const newAccessToken = fakeJwtWithRoles(["ASSET_OFFICER"]);
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          access_token: newAccessToken,
          refresh_token: "rotated-refresh-token-v2",
          id_token: "rotated-id-token",
          expires_in: 300,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const expiredJwt = {
      sub: "user-42",
      accessToken: "old-access-token",
      refreshToken: "initial-refresh-token-v1",
      expiresAt: 100,
      roles: ["STORE_OFFICER" as const],
    };

    const [first, second, third] = await Promise.all([
      refreshKeycloakAccessToken(expiredJwt),
      refreshKeycloakAccessToken(expiredJwt),
      refreshKeycloakAccessToken(expiredJwt),
    ]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(first.accessToken).toBe(newAccessToken);
    expect(first.refreshToken).toBe("rotated-refresh-token-v2");
    expect(first.roles).toEqual(["ASSET_OFFICER"]);
    expect(first.error).toBeUndefined();
    expect(second.accessToken).toBe(newAccessToken);
    expect(third.refreshToken).toBe("rotated-refresh-token-v2");
  });

  it("clears tokens and flags RefreshAccessTokenError when Keycloak rejects refresh", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ error: "invalid_grant" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const result = await refreshKeycloakAccessToken({
      sub: "user-42",
      accessToken: "old-access-token",
      refreshToken: "revoked-refresh-token",
      expiresAt: 100,
      roles: ["ASSET_OFFICER"],
    });

    expect(result.error).toBe("RefreshAccessTokenError");
    expect(result.accessToken).toBeUndefined();
    expect(result.refreshToken).toBeUndefined();
  });
});

