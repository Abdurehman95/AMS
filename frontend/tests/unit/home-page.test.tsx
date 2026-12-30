import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { LandingRedirector } from "@/app/page";
import FeaturesPage from "@/app/(public)/features/page";
import LifecyclePage from "@/app/(public)/lifecycle/page";
import AboutPage from "@/app/(public)/about/page";
import * as sessionModule from "@/services/auth-service/session";
import { ThemeProvider } from "@/shared/providers/ThemeProvider";
import {
  APPLICATION_ROLES,
  ROLE_DASHBOARD_ROUTES,
} from "@/shared/constants/roles";

function renderWithTheme(ui: React.ReactElement) {
  return render(<ThemeProvider>{ui}</ThemeProvider>);
}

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

  it("renders the redesigned public Assetra landing page with interactive console preview and invokes /login on all Login CTAs", async () => {
    vi.spyOn(sessionModule, "getServerSession").mockResolvedValue(null);

    const element = await LandingRedirector();
    expect(element).not.toBeNull();
    renderWithTheme(element as React.ReactElement);

    expect(
      screen.getByRole("button", { name: /Switch to (dark|light) mode/i }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: /Take Control of Your\s*IT Assets\./i,
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("heading", {
        name: "Everything You Need to Manage Your IT Assets",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        name: "A Clearer Approach to IT Asset Management",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        name: "Two Lifecycles, One Source of Truth",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        name: "A Centralized Approach to Organizational IT Asset Management",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        name: "Bring Your IT Asset Operations Together.",
      }),
    ).toBeInTheDocument();

    // Dynamic copyright year & zero leaked internal identifiers
    const currentYear = String(new Date().getFullYear());
    expect(
      screen.getByText(
        new RegExp(
          `© ${currentYear} Assetra — IT Asset Management System\\. Authorized personnel only\\.`,
        ),
      ),
    ).toBeInTheDocument();
    expect(document.body.textContent).not.toContain("asset-erp-web");
    expect(document.body.textContent).not.toContain("8180");

    // Interactive console preview removed from landing page
    expect(
      screen.queryByRole("button", { name: "Preview Maintenance" }),
    ).not.toBeInTheDocument();

    // Both Hardware (8 stages) and Software License (7 stages) lifecycles are visible
    expect(screen.getAllByText("8 stages").length).toBeGreaterThan(0);
    expect(screen.getAllByText("7 stages").length).toBeGreaterThan(0);
    expect(screen.getByText("Receiving")).toBeInTheDocument();
    expect(screen.getByText("Product Setup")).toBeInTheDocument();
    expect(screen.getByText("Expiration Monitoring")).toBeInTheDocument();

    // All 4 Login CTAs (navbar + hero + CTA card + footer) route to /login
    const allLoginButtons = screen.getAllByRole("button", {
      name: /Login/i,
    });
    expect(allLoginButtons).toHaveLength(4);
    for (const btn of allLoginButtons) {
      fireEvent.click(btn);
    }
    expect(pushMock).toHaveBeenCalledTimes(4);
    for (const call of pushMock.mock.calls) {
      expect(call[0]).toBe("/login");
    }
  });

  it("redirects every role directly to its role-based dashboard", async () => {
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

      const expected = ROLE_DASHBOARD_ROUTES[role];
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
    const { rerender } = renderWithTheme(<FeaturesPage />);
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
    rerender(<ThemeProvider><FeaturesPage /></ThemeProvider>);
    expect(
      within(screen.getByRole("navigation", { name: "Landing navigation" })).getByRole(
        "link",
        { name: "Features" },
      ),
    ).toHaveAttribute("aria-current", "page");
    expect(
      screen.getByRole("heading", { level: 1, name: "Assetra Core Features" }),
    ).toBeInTheDocument();

    mockPathname = "/lifecycle";
    rerender(<ThemeProvider><LifecyclePage /></ThemeProvider>);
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
    rerender(<ThemeProvider><AboutPage /></ThemeProvider>);
    expect(
      within(screen.getByRole("navigation", { name: "Landing navigation" })).getByRole(
        "link",
        { name: "About" },
      ),
    ).toHaveAttribute("aria-current", "page");
    expect(
      screen.getByRole("heading", { level: 1, name: "About the Assetra Platform" }),
    ).toBeInTheDocument();
  });

  it("opens the Roles mega-menu showing all 7 Assetra roles and closes on Escape", () => {
    renderWithTheme(<FeaturesPage />);
    const desktopNav = screen.getByRole("navigation", {
      name: "Landing navigation",
    });

    const rolesButton = within(desktopNav).getByRole("button", { name: "Roles" });
    expect(rolesButton).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(rolesButton);
    expect(rolesButton).toHaveAttribute("aria-expanded", "true");

    const megaMenu = screen.getByRole("region", { name: "Assetra user roles" });
    expect(within(megaMenu).getByText("Who We Serve")).toBeInTheDocument();
    expect(
      within(megaMenu).getByRole("link", { name: "Explore Assetra" }),
    ).toHaveAttribute("href", "/features");

    for (const roleName of [
      "System Administrator",
      "Store Officer",
      "Asset Officer",
      "Department Custodian",
      "Workshop Technician",
      "Authorized Manager",
      "Auditor",
    ]) {
      expect(within(megaMenu).getByText(roleName)).toBeInTheDocument();
    }

    fireEvent.keyDown(document, { key: "Escape" });
    expect(
      screen.queryByRole("region", { name: "Assetra user roles" }),
    ).not.toBeInTheDocument();
    expect(rolesButton).toHaveAttribute("aria-expanded", "false");
    expect(document.activeElement).toBe(rolesButton);
  });
});
