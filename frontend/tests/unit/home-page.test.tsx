import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { LandingRedirector } from "@/app/page";
import FeaturesPage from "@/app/(public)/features/page";
import LifecyclePage from "@/app/(public)/lifecycle/page";
import AboutPage from "@/app/(public)/about/page";
import * as sessionModule from "@/services/auth-service/session";
import {
  APPLICATION_ROLES,
  ROLE_DASHBOARD_ROUTES,
} from "@/shared/constants/roles";

const redirectMock = vi.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT:${url}`);
});
const pushMock = vi.fn();
let mockPathname = "/";

vi.mock("next/navigation", () => ({
  redirect: (url: string) => redirectMock(url),
  useRouter: () => ({ push: pushMock, replace: vi.fn() }),
  usePathname: () => mockPathname,
}));

describe("ITAM Root Page (/) & Public Landing Experience", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPathname = "/";
  });

  it("renders the public ITAM landing page without authentication and invokes /login on all 5 Sign In CTAs", async () => {
    vi.spyOn(sessionModule, "getServerSession").mockResolvedValue(null);

    const element = await LandingRedirector();
    expect(element).not.toBeNull();
    render(element as React.ReactElement);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: /Manage Your IT Assets\.\s*Simplify Your Operations\./i,
      }),
    ).toBeInTheDocument();

    expect(
      screen.queryByText("Illustrative dashboard preview"),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        name: "Everything You Need to Manage Your IT Assets",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        name: "Interactive IT Asset Lifecycle",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        name: "Built for Organizational Transparency and IT Governance",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        name: "Controlled Access Across Every Workspace",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        name: "Ready to Manage Your IT Resources?",
      }),
    ).toBeInTheDocument();

    // Verify dynamic copyright year and zero exposed Keycloak realm/client internals
    const currentYear = String(new Date().getFullYear());
    expect(
      screen.getByText(
        new RegExp(
          `© ${currentYear} ITAM — IT Asset Management System\\. Authorized personnel only\\.`,
        ),
      ),
    ).toBeInTheDocument();
    expect(document.body.textContent).not.toContain("asset-erp-web");
    expect(document.body.textContent).not.toContain("8180");

    // Verify interactive lifecycle toggle between Hardware and Software tracks
    expect(
      screen.getAllByText("Acquisition & Receiving").length,
    ).toBeGreaterThan(0);
    const softwareTab = screen.getByRole("tab", {
      name: /Software License Lifecycle/i,
    });
    fireEvent.click(softwareTab);
    expect(softwareTab).toHaveAttribute("aria-selected", "true");
    expect(
      screen.getAllByText("License Acquisition").length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByText("Verification & Entitlement Registration").length,
    ).toBeGreaterThan(0);

    // Verify all 5 Sign In CTAs invoke the same login handler
    const signInButtons = [
      ...screen.getAllByRole("button", { name: /^Sign In$/i }),
      ...screen.getAllByRole("button", { name: /Sign In to ITAM/i }),
      screen.getByRole("button", { name: /Access Your Workspace/i }),
    ];
    // Includes navbar + footer "Sign In" -> ensure exact count matches 5 visible CTAs
    const allSignInButtons = screen.getAllByRole("button", {
      name: /Sign In|Access Your Workspace/i,
    });
    expect(allSignInButtons).toHaveLength(5);
    expect(signInButtons).toHaveLength(5);

    for (const btn of allSignInButtons) {
      fireEvent.click(btn);
    }
    expect(pushMock).toHaveBeenCalledTimes(5);
    for (const call of pushMock.mock.calls) {
      expect(call[0]).toBe("/login");
    }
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
      await expect(LandingRedirector()).rejects.toThrow(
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

    await expect(LandingRedirector()).rejects.toThrow("NEXT_REDIRECT:/assets");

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

    await expect(LandingRedirector()).rejects.toThrow(
      "NEXT_REDIRECT:/unauthorized?reason=no_role",
    );
  });

  it("routes the 4 navbar links to distinct pages and highlights the active route", () => {
    const { rerender } = render(<FeaturesPage />);
    const desktopNav = screen.getByRole("navigation", {
      name: "Landing navigation",
    });

    expect(
      within(desktopNav).getByRole("link", { name: "Home" }),
    ).toHaveAttribute("href", "/");
    expect(
      within(desktopNav).getByRole("link", { name: "Features" }),
    ).toHaveAttribute("href", "/features");
    expect(
      within(desktopNav).getByRole("link", { name: "Asset Lifecycle" }),
    ).toHaveAttribute("href", "/lifecycle");
    expect(
      within(desktopNav).getByRole("link", { name: "About" }),
    ).toHaveAttribute("href", "/about");

    mockPathname = "/features";
    rerender(<FeaturesPage />);
    expect(
      within(screen.getByRole("navigation", { name: "Landing navigation" })).getByRole(
        "link",
        { name: "Features" },
      ),
    ).toHaveAttribute("aria-current", "page");
    expect(
      screen.getByRole("heading", { level: 1, name: "ITAM Core Features" }),
    ).toBeInTheDocument();

    mockPathname = "/lifecycle";
    rerender(<LifecyclePage />);
    expect(
      within(screen.getByRole("navigation", { name: "Landing navigation" })).getByRole(
        "link",
        { name: "Asset Lifecycle" },
      ),
    ).toHaveAttribute("aria-current", "page");
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "IT Asset & License Lifecycle",
      }),
    ).toBeInTheDocument();

    mockPathname = "/about";
    rerender(<AboutPage />);
    expect(
      within(screen.getByRole("navigation", { name: "Landing navigation" })).getByRole(
        "link",
        { name: "About" },
      ),
    ).toHaveAttribute("aria-current", "page");
    expect(
      screen.getByRole("heading", { level: 1, name: "About the ITAM Platform" }),
    ).toBeInTheDocument();
  });
});
