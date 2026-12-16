import { beforeEach, describe, expect, it, vi } from "vitest";
import { LandingRedirector } from "@/app/page";
import * as sessionModule from "@/services/auth-service/session";
import {
  APPLICATION_ROLES,
  ROLE_DASHBOARD_ROUTES,
} from "@/shared/constants/roles";

const redirectMock = vi.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT:${url}`);
});

vi.mock("next/navigation", () => ({
  redirect: (url: string) => redirectMock(url),
}));

describe("P3 LandingRedirector (/)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("redirects unauthenticated visitors from / to /login", async () => {
    vi.spyOn(sessionModule, "getServerSession").mockResolvedValue(null);

    await expect(LandingRedirector({})).rejects.toThrow("NEXT_REDIRECT:/login");
  });

  it("preserves safe callbackUrl and blocks unsafe external callbackUrl", async () => {
    vi.spyOn(sessionModule, "getServerSession").mockResolvedValue(null);

    await expect(
      LandingRedirector({
        searchParams: Promise.resolve({ callbackUrl: "/assets" }),
      }),
    ).rejects.toThrow("NEXT_REDIRECT:/login?callbackUrl=%2Fassets");

    await expect(
      LandingRedirector({
        searchParams: Promise.resolve({ callbackUrl: "https://evil.example" }),
      }),
    ).rejects.toThrow("NEXT_REDIRECT:/login");
  });

  it("redirects SYSTEM_ADMIN directly to /workspaces module launcher and other roles to their workspaces", async () => {
    for (const role of APPLICATION_ROLES) {
      vi.spyOn(sessionModule, "getServerSession").mockResolvedValue({
        user: {
          id: `user-${role}`,
          name: role,
          username: role.toLowerCase(),
          email: null,
          roles: [role],
        },
        expires: "2099-01-01T00:00:00.000Z",
      });

      const expected =
        role === "SYSTEM_ADMIN" ? "/workspaces" : ROLE_DASHBOARD_ROUTES[role];
      await expect(LandingRedirector({})).rejects.toThrow(
        `NEXT_REDIRECT:${expected}`,
      );
    }
  });

  it("redirects multi-role users using priority order and denies zero-role users", async () => {
    vi.spyOn(sessionModule, "getServerSession").mockResolvedValue({
      user: {
        id: "multi-1",
        name: "Multi Role User",
        username: "multi",
        email: null,
        roles: ["AUDITOR", "WORKSHOP_TECHNICIAN", "ASSET_OFFICER"],
      },
      expires: "2099-01-01T00:00:00.000Z",
    });

    await expect(LandingRedirector({})).rejects.toThrow("NEXT_REDIRECT:/assets");

    vi.spyOn(sessionModule, "getServerSession").mockResolvedValue({
      user: {
        id: "norole-1",
        name: "No Role User",
        username: "norole",
        email: null,
        roles: [],
      },
      expires: "2099-01-01T00:00:00.000Z",
    });

    await expect(LandingRedirector({})).rejects.toThrow(
      "NEXT_REDIRECT:/unauthorized?reason=no_role",
    );
  });
});
