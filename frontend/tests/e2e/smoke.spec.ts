import fs from "node:fs";
import path from "node:path";
import { expect, test, type BrowserContext } from "@playwright/test";
import { encode } from "next-auth/jwt";
import {
  ROLE_DASHBOARD_ROUTES,
  type ApplicationRole,
} from "../../shared/constants/roles";

const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "laptop", width: 1024, height: 768 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "mobile", width: 390, height: 844 },
] as const;

const PROTECTED_ROUTES = [
  "/admin",
  "/store",
  "/assets",
  "/custodian",
  "/maintenance",
  "/manager",
  "/auditor",
] as const;

function readAuthSecretForE2E(): string {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (fs.existsSync(envPath)) {
    const content = fs.readFileSync(envPath, "utf8");
    const match = content.match(/^AUTH_SECRET=(.+)$/m);
    if (match?.[1]) {
      return match[1].trim();
    }
  }
  return (
    process.env.AUTH_SECRET ??
    "build-or-test-placeholder-secret-not-for-production-32bytes"
  );
}

async function authenticateTestSession(
  context: BrowserContext,
  roles: ApplicationRole[],
  username: string,
): Promise<void> {
  const secret = readAuthSecretForE2E();
  const sealedJwt = await encode({
    token: {
      sub: `test-sub-${username}`,
      name: `${username} Test User`,
      preferredUsername: username,
      email: `${username}@asseterp.local`,
      roles,
      accessToken: "e2e-fixture-access-token",
      refreshToken: "e2e-fixture-refresh-token",
      idToken: "e2e-fixture-id-token",
      expiresAt: Math.floor(Date.now() / 1000) + 3600,
    },
    secret,
    salt: "authjs.session-token",
    maxAge: 3600,
  });

  await context.addCookies([
    {
      name: "authjs.session-token",
      value: sealedJwt,
      domain: "localhost",
      path: "/",
      httpOnly: true,
      sameSite: "Lax",
    },
  ]);
}

test.describe("P2 authentication, RBAC, responsive login & shell E2E", () => {
  test("redirects unauthenticated requests from protected routes to /login", async ({
    page,
  }) => {
    for (const route of PROTECTED_ROUTES) {
      await page.goto(route);
      await expect(page).toHaveURL(
        new RegExp(`/login\\?callbackUrl=${encodeURIComponent(route)}`),
      );
      await expect(
        page.getByRole("heading", { name: "Login to Asset-ERP" }),
      ).toBeVisible();
    }
  });

  test("renders diagonal login layout cleanly across screen sizes without console errors or token storage", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    });

    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/login?error=SessionExpired");
      await expect(
        page.getByRole("heading", { name: "Login to Asset-ERP" }),
      ).toBeVisible();
      await expect(
        page
          .getByRole("region", { name: "Login to Asset-ERP" })
          .getByRole("alert"),
      ).toContainText("Session expired");

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow).toBe(false);
    }

    const storageKeys = await page.evaluate(() => ({
      local: Object.keys(window.localStorage).filter((k) => k !== "asset-erp-theme"),
      session: Object.keys(window.sessionStorage),
    }));
    expect(storageKeys.local).toEqual([]);
    expect(storageKeys.session).toEqual([]);
    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test("routes every single role to its authorized dashboard and blocks cross-role URLs", async ({
    browser,
  }) => {
    test.setTimeout(60_000);
    const roleCases: Array<{
      role: ApplicationRole;
      deniedRoute: string;
    }> = [
      { role: "SYSTEM_ADMIN", deniedRoute: "/custodian" },
      { role: "STORE_OFFICER", deniedRoute: "/admin" },
      { role: "ASSET_OFFICER", deniedRoute: "/manager" },
      { role: "DEPARTMENT_CUSTODIAN", deniedRoute: "/assets" },
      { role: "WORKSHOP_TECHNICIAN", deniedRoute: "/store" },
      { role: "AUTHORIZED_MANAGER", deniedRoute: "/custodian" },
      { role: "AUDITOR", deniedRoute: "/admin" },
    ];

    for (const testCase of roleCases) {
      const roleContext = await browser.newContext();
      const rolePage = await roleContext.newPage();
      await authenticateTestSession(
        roleContext,
        [testCase.role],
        testCase.role.toLowerCase(),
      );

      await rolePage.goto("/post-login");
      const expectedRoute = ROLE_DASHBOARD_ROUTES[testCase.role];
      await expect(rolePage).toHaveURL(new RegExp(`${expectedRoute}$`));
      await expect(rolePage.locator("h1")).toBeVisible();

      await rolePage.goto(testCase.deniedRoute);
      await expect(rolePage).toHaveURL(/\/unauthorized/);
      await expect(rolePage.getByRole("heading")).toContainText(
        /Access Denied/i,
      );
      await roleContext.close();
    }
  });

  test("denies authenticated users with zero roles and supports responsive sidebar + theme toggle", async ({
    browser,
  }) => {
    const noRoleContext = await browser.newContext();
    const noRolePage = await noRoleContext.newPage();
    await authenticateTestSession(noRoleContext, [], "norole.user");
    await noRolePage.goto("/post-login");
    await expect(noRolePage).toHaveURL(/\/unauthorized\?reason=no_role/);
    await expect(
      noRolePage.getByRole("heading", { name: /No Asset-ERP Role Assigned/i }),
    ).toBeVisible();
    await noRoleContext.close();

    const officerContext = await browser.newContext();
    const page = await officerContext.newPage();
    await authenticateTestSession(officerContext, ["ASSET_OFFICER"], "officer.demo");

    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/assets");
      await expect(page.locator("h1")).toBeVisible();

      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(hasOverflow).toBe(false);

      if (vp.width < 768) {
        const openDrawer = page.getByRole("button", {
          name: "Open navigation menu",
        });
        await openDrawer.click();
        await expect(
          page.getByRole("link", { name: "Fixed Assets" }),
        ).toBeVisible();
      } else {
        const collapseBtn = page.getByRole("button", {
          name: "Collapse sidebar",
        });
        await expect(collapseBtn).toBeVisible();
      }
    }

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/assets");
    await expect(page.locator("h1")).toBeVisible();
    await page.keyboard.press("Tab");
    await expect(
      page.getByRole("link", { name: "Skip to main content" }),
    ).toBeFocused();

    const themeBtn = page.getByRole("button", { name: /Change theme/i });
    await themeBtn.click();
    await page.getByRole("menuitem", { name: "Dark" }).click();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await officerContext.close();
  });
});
