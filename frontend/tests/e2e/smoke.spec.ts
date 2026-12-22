import fs from "node:fs";
import path from "node:path";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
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

async function mockOfflineDashboardApis(
  page: Page,
  options?: {
    failAssetsFirst?: boolean;
    capturedUrls?: string[];
  },
): Promise<void> {
  let shouldFailAssets = options?.failAssetsFirst ?? false;

  await page.route("**/api/admin/keycloak/**", async (route) => {
    const url = route.request().url();
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(url.includes("/roles") ? { roles: [] } : { users: [] }),
    });
  });

  const tinyPngBase64 =
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO7+X78AAAAASUVORK5CYII=";
  let uploadedAvatar = false;

  await page.route("**/api/profile/avatar**", async (route) => {
    const req = route.request();
    if (req.method() === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "image/png",
        body: Buffer.from(tinyPngBase64, "base64"),
      });
      return;
    }
    if (req.method() === "POST") {
      uploadedAvatar = true;
    } else if (req.method() === "DELETE") {
      uploadedAvatar = false;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        profile: {
          id: "test-sub-profile",
          username: "profile.tester",
          firstName: "Profile",
          lastName: "Tester",
          fullName: "Profile Tester",
          email: "profile@asseterp.local",
          emailVerified: true,
          phone: "+251900000000",
          picture: uploadedAvatar ? "/api/profile/avatar?v=12345" : null,
          hasAvatar: uploadedAvatar,
          accountStatus: "ACTIVE",
          roles: ["DEPARTMENT_CUSTODIAN"],
          assignedRoles: ["DEPARTMENT_CUSTODIAN"],
          permissions: ["ASSET_READ", "CUSTODY_CONFIRM"],
          employee: {
            id: 1,
            employeeCode: "EMP-001",
            fullName: "Profile Tester",
            email: "profile@asseterp.local",
            phone: "+251900000000",
            jobTitle: "Custodian",
            departmentId: 1,
            departmentCode: "ICT",
            departmentName: "IT",
            active: true,
          },
          keycloakAccountUrl: "http://localhost:8180/realms/asset-erp/account",
          keycloakPasswordUrl:
            "http://localhost:8180/realms/asset-erp/account/#/account-security/signing-in",
          capabilities: {
            canUpdateKeycloakPersonalInfo: true,
            canUpdateEmployeeDirectory: true,
            canManageEmployeeId: true,
            keycloakAccountReason: null,
            employeeUpdateReason: null,
          },
        },
      }),
    });
  });

  await page.route("**/api/profile/change-password**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ updated: true, message: "Password updated successfully." }),
    });
  });

  await page.route("**/api/profile", async (route) => {
    const req = route.request();
    if (req.method() === "PATCH") {
      const payload = req.postDataJSON() as {
        firstName?: string;
        lastName?: string;
        email?: string;
        phone?: string;
      };
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          profile: {
            id: "test-sub-profile",
            username: "profile.tester",
            firstName: payload.firstName ?? "Profile",
            lastName: payload.lastName ?? "Tester",
            fullName: `${payload.firstName ?? "Profile"} ${payload.lastName ?? "Tester"}`,
            email: payload.email ?? "profile@asseterp.local",
            emailVerified: true,
            phone: payload.phone ?? "+251900000000",
            picture: uploadedAvatar ? "/api/profile/avatar?v=12345" : null,
            hasAvatar: uploadedAvatar,
            accountStatus: "ACTIVE",
            roles: ["DEPARTMENT_CUSTODIAN"],
            assignedRoles: ["DEPARTMENT_CUSTODIAN"],
            permissions: ["ASSET_READ", "CUSTODY_CONFIRM"],
            employee: {
              id: 1,
              employeeCode: "EMP-001",
              fullName: "Profile Tester",
              email: "profile@asseterp.local",
              phone: payload.phone ?? "+251900000000",
              jobTitle: "Custodian",
              departmentId: 1,
              departmentCode: "ICT",
              departmentName: "IT",
              active: true,
            },
            keycloakAccountUrl: "http://localhost:8180/realms/asset-erp/account",
            keycloakPasswordUrl:
              "http://localhost:8180/realms/asset-erp/account/#/account-security/signing-in",
            capabilities: {
              canUpdateKeycloakPersonalInfo: true,
              canUpdateEmployeeDirectory: true,
              canManageEmployeeId: true,
              keycloakAccountReason: null,
              employeeUpdateReason: null,
            },
          },
          updatedSources: ["Keycloak Account"],
          notes: [],
        }),
      });
      return;
    }

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        profile: {
          id: "test-sub-profile",
          username: "profile.tester",
          firstName: "Profile",
          lastName: "Tester",
          fullName: "Profile Tester",
          email: "profile@asseterp.local",
          emailVerified: true,
          phone: "+251900000000",
          picture: uploadedAvatar ? "/api/profile/avatar?v=12345" : null,
          hasAvatar: uploadedAvatar,
          accountStatus: "ACTIVE",
          roles: ["DEPARTMENT_CUSTODIAN"],
          assignedRoles: ["DEPARTMENT_CUSTODIAN"],
          permissions: ["ASSET_READ", "CUSTODY_CONFIRM"],
          employee: {
            id: 1,
            employeeCode: "EMP-001",
            fullName: "Profile Tester",
            email: "profile@asseterp.local",
            phone: "+251900000000",
            jobTitle: "Custodian",
            departmentId: 1,
            departmentCode: "ICT",
            departmentName: "IT",
            active: true,
          },
          keycloakAccountUrl: "http://localhost:8180/realms/asset-erp/account",
          keycloakPasswordUrl:
            "http://localhost:8180/realms/asset-erp/account/#/account-security/signing-in",
          capabilities: {
            canUpdateKeycloakPersonalInfo: true,
            canUpdateEmployeeDirectory: true,
            canManageEmployeeId: true,
            keycloakAccountReason: null,
            employeeUpdateReason: null,
          },
        },
      }),
    });
  });

  await page.route("**/api/admin/system-info", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        checkedAt: "2026-12-16T00:00:00Z",
        overallStatus: "UP",
        services: [],
      }),
    });
  });

  await page.route("**/api/gateway/**", async (route) => {
    const url = route.request().url();
    options?.capturedUrls?.push(url);

    if (url.includes("/api/v1/assets") && shouldFailAssets) {
      shouldFailAssets = false;
      await route.fulfill({
        status: 503,
        contentType: "application/problem+json",
        body: JSON.stringify({
          status: 503,
          title: "Service unavailable",
          detail: "Asset service temporarily unavailable.",
          errorCode: "SERVICE_UNAVAILABLE",
        }),
      });
      return;
    }

    if (url.includes("/management/summary")) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: "ok",
          timestamp: "2026-12-15T00:00:00Z",
          correlationId: "e2e",
          data: {
            totalAssets: 3,
            totalAssignments: 2,
            totalTransfers: 1,
            totalMaintenanceRequests: 2,
            totalDisposals: 0,
            totalAuditEvents: 4,
            generatedAt: "2026-12-15T00:00:00Z",
          },
        }),
      });
      return;
    }

    if (url.includes("/api/v1/assets")) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: "ok",
          timestamp: "2026-12-15T00:00:00Z",
          correlationId: "e2e",
          data: {
            content: [
              {
                id: 10,
                assetTag: "AST-2026-10",
                name: "ThinkPad X1",
                description: null,
                categoryId: 1,
                categoryCode: "IT",
                categoryName: "Laptops",
                receivedItemId: 1,
                serialNumber: "TP-1",
                model: "X1",
                manufacturer: "Lenovo",
                acquisitionDate: "2026-12-01",
                acquisitionCost: 1800,
                currencyCode: "ETB",
                status: "AVAILABLE",
                currentCondition: "GOOD",
                location: "Store A",
                notes: null,
                currentDepartmentId: 1,
                currentDepartmentCode: "ICT",
                currentCustodianSubjectId: null,
                version: 1,
                createdAt: "2026-12-01T09:00:00Z",
                updatedAt: "2026-12-01T09:00:00Z",
              },
            ],
            page: 0,
            size: 20,
            totalElements: 1,
            totalPages: 1,
            first: true,
            last: true,
          },
        }),
      });
      return;
    }

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        message: "ok",
        timestamp: "2026-12-15T00:00:00Z",
        correlationId: "e2e",
        data:
          url.includes("/my-pending") ||
          url.includes("/api/v1/permissions") ||
          url.includes("/api/v1/users/directory") ||
          /\/api\/v1\/departments\/\d+\/custodians/.test(url)
            ? []
            : {
              content: [],
              page: 0,
              size: 20,
              totalElements: 0,
              totalPages: 0,
              first: true,
              last: true,
            },
      }),
    });
  });
}

test.describe("P3 landing, 7 role dashboards, navigation & responsive E2E", () => {
  test("serves public ITAM landing page at / and redirects protected routes to /login", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto("/");
    await expect(page).toHaveURL(/\/$/);
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: /Manage Your IT Assets\./i,
      }),
    ).toBeVisible();
    await expect(
      page.getByText("Illustrative dashboard preview"),
    ).toHaveCount(0);

    // Interactive lifecycle toggle works cleanly
    const swTab = page.getByRole("tab", {
      name: /Software License Lifecycle/i,
    });
    await swTab.click();
    await expect(swTab).toHaveAttribute("aria-selected", "true");
    await expect(
      page.getByText("Verification & Entitlement Registration").first(),
    ).toBeVisible();

    // Zero horizontal overflow on desktop and mobile + mobile drawer works
    for (const vp of [
      { width: 320, height: 640 },
      { width: 768, height: 900 },
      { width: 1440, height: 900 },
    ]) {
      await page.setViewportSize(vp);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow).toBe(false);
    }

    await page.setViewportSize({ width: 375, height: 667 });
    await page.getByRole("button", { name: "Open navigation menu" }).click();
    await expect(
      page.getByRole("navigation", { name: "Mobile landing navigation" }),
    ).toBeVisible();
    await page.keyboard.press("Escape");

    await page.setViewportSize({ width: 1280, height: 800 });

    // Clicking each of the 4 navbar links navigates to its distinct page
    const desktopNav = page.getByRole("navigation", {
      name: "Landing navigation",
      exact: true,
    });
    await desktopNav.getByRole("link", { name: "Features" }).click();
    await expect(page).toHaveURL(/\/features$/);
    await expect(
      page.getByRole("heading", { level: 1, name: "ITAM Core Features" }),
    ).toBeVisible();

    await desktopNav.getByRole("link", { name: "Asset Lifecycle" }).click();
    await expect(page).toHaveURL(/\/lifecycle$/);
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "IT Asset & License Lifecycle",
      }),
    ).toBeVisible();

    await desktopNav.getByRole("link", { name: "About" }).click();
    await expect(page).toHaveURL(/\/about$/);
    await expect(
      page.getByRole("heading", { level: 1, name: "About the ITAM Platform" }),
    ).toBeVisible();

    await desktopNav.getByRole("link", { name: "Home" }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: /Manage Your IT Assets\./i,
      }),
    ).toBeVisible();

    // Sign In CTA routes to existing /login authentication flow
    await page.getByRole("button", { name: /Sign In to ITAM/i }).first().click();
    await expect(page).toHaveURL(/\/login/);

    for (const route of PROTECTED_ROUTES) {
      await page.goto(route);
      await expect(page).toHaveURL(
        new RegExp(`/login\\?callbackUrl=${encodeURIComponent(route)}`),
      );
      await expect(
        page.getByRole("heading", { name: "Asset-ERP" }),
      ).toBeVisible();
    }
    expect(pageErrors).toEqual([]);
  });

  test("renders diagonal login layout cleanly across screen sizes without token storage", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/login?error=SessionExpired");
      await expect(
        page.getByRole("heading", { name: "Asset-ERP" }),
      ).toBeVisible();
      await expect(page.getByLabel("Username", { exact: true })).toBeVisible();
      await expect(page.getByLabel("Password", { exact: true })).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Login", exact: true }),
      ).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Sign in with Keycloak", exact: true }),
      ).toBeVisible();
      await expect(
        page
          .getByRole("region", { name: "Asset-ERP" })
          .getByRole("alert"),
      ).toContainText("Session expired");

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow).toBe(false);
    }

    const storageKeys = await page.evaluate(() => ({
      local: Object.keys(window.localStorage).filter(
        (k) => k !== "asset-erp-theme",
      ),
      session: Object.keys(window.sessionStorage),
    }));
    expect(storageKeys.local).toEqual([]);
    expect(storageKeys.session).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test("routes all seven roles from / to role-specific dashboards and rejects unauthorized routes", async ({
    browser,
  }) => {
    test.setTimeout(90_000);
    const roleCases: Array<{
      role: ApplicationRole;
      expectedSection: string;
      expectedRouteOverride?: string;
      deniedRoute: string;
    }> = [
      {
        role: "SYSTEM_ADMIN",
        expectedSection: "Module Launcher",
        expectedRouteOverride: "/workspaces",
        deniedRoute: "/custodian",
      },
      {
        role: "STORE_OFFICER",
        expectedSection: "Acquisition Overview",
        deniedRoute: "/admin",
      },
      {
        role: "ASSET_OFFICER",
        expectedSection: "Asset Statistics & Distribution",
        deniedRoute: "/manager",
      },
      {
        role: "DEPARTMENT_CUSTODIAN",
        expectedSection: "My Asset Overview",
        deniedRoute: "/assets",
      },
      {
        role: "WORKSHOP_TECHNICIAN",
        expectedSection: "Internal Workshop Overview",
        deniedRoute: "/store",
      },
      {
        role: "AUTHORIZED_MANAGER",
        expectedSection: "Approval Overview & Queue",
        deniedRoute: "/custodian",
      },
      {
        role: "AUDITOR",
        expectedSection: "Audit & Asset Accountability Overview",
        deniedRoute: "/admin",
      },
    ];

    for (const testCase of roleCases) {
      const roleContext = await browser.newContext();
      const rolePage = await roleContext.newPage();

      // Stub BFF gateway responses cleanly for deterministic headless browser rendering
      await rolePage.route("**/api/gateway/**", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            message: "ok",
            timestamp: "2026-12-15T00:00:00Z",
            correlationId: "e2e-corr",
            data: route.request().url().includes("/management/summary")
              ? {
                  totalAssets: 0,
                  totalAssignments: 0,
                  totalTransfers: 0,
                  totalMaintenanceRequests: 0,
                  totalDisposals: 0,
                  totalAuditEvents: 0,
                  generatedAt: "2026-12-15T00:00:00Z",
                }
              : route.request().url().includes("/my-pending")
                ? []
                : {
                    content: [],
                    page: 0,
                    size: 20,
                    totalElements: 0,
                    totalPages: 0,
                    first: true,
                    last: true,
                  },
          }),
        });
      });

      await authenticateTestSession(
        roleContext,
        [testCase.role],
        testCase.role.toLowerCase(),
      );

      await rolePage.goto("/");
      const expectedRoute =
        testCase.expectedRouteOverride ?? ROLE_DASHBOARD_ROUTES[testCase.role];
      await expect(rolePage).toHaveURL(new RegExp(`${expectedRoute}$`));
      await expect(rolePage.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(
        rolePage.getByRole("heading", { name: new RegExp(testCase.expectedSection) }),
      ).toBeVisible();
      if (testCase.role === "SYSTEM_ADMIN") {
        await expect(
          rolePage.getByTestId("module-launcher-grid"),
        ).toBeVisible();
        await expect(
          rolePage.getByTestId("module-card-custodian"),
        ).toBeVisible();
        await rolePage.getByTestId("module-card-admin").click();
        await expect(rolePage).toHaveURL(/\/admin$/, { timeout: 15_000 });
      }

      await rolePage.goto(testCase.deniedRoute);
      await expect(rolePage).toHaveURL(/\/unauthorized/);
      await expect(rolePage.getByRole("heading")).toContainText(
        /Access Denied/i,
      );
      await roleContext.close();
    }
  });

  test("verifies zero-role denial, responsive viewports across dashboard, keyboard focus, and dark mode", async ({
    browser,
  }) => {
    test.setTimeout(60_000);
    const noRoleContext = await browser.newContext();
    const noRolePage = await noRoleContext.newPage();
    await authenticateTestSession(noRoleContext, [], "norole.user");
    await noRolePage.goto("/");
    await expect(noRolePage).toHaveURL(/\/unauthorized\?reason=no_role/);
    await expect(
      noRolePage.getByRole("heading", { name: /No Asset-ERP Role Assigned/i }),
    ).toBeVisible();
    await noRoleContext.close();

    const officerContext = await browser.newContext();
    const page = await officerContext.newPage();
    await page.route("**/api/gateway/**", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: "ok",
          timestamp: "2026-12-15T00:00:00Z",
          correlationId: "e2e-corr",
          data: {
            content: [],
            page: 0,
            size: 20,
            totalElements: 0,
            totalPages: 0,
            first: true,
            last: true,
          },
        }),
      });
    });
    await authenticateTestSession(
      officerContext,
      ["ASSET_OFFICER"],
      "officer.demo",
    );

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
        const drawer = page.getByRole("dialog");
        await expect(
          drawer.getByRole("link", { name: "Asset Register" }),
        ).toBeVisible();
        await expect(drawer.getByText("Current Workspace")).toBeVisible();
        await page.keyboard.press("Escape");
        await expect(drawer).toBeHidden();
      } else {
        await expect(
          page.getByRole("button", { name: "Collapse sidebar" }),
        ).toBeVisible();
      }
    }

    await page.setViewportSize({ width: 1440, height: 900 });
    for (const accessibleRoute of ["/assets", "/assets/assignments"]) {
      await page.goto(accessibleRoute);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await page.waitForLoadState("networkidle");

      const skipLink = page.getByRole("link", { name: "Skip to main content" });
      await expect(skipLink).toBeAttached();

      await page.keyboard.press("Tab");
      await expect(skipLink).toBeFocused();
      const skipBox = await skipLink.boundingBox();
      expect(skipBox).not.toBeNull();
      expect(skipBox?.width ?? 0).toBeGreaterThan(20);
      expect(skipBox?.height ?? 0).toBeGreaterThan(16);

      await page.keyboard.press("Enter");
      await expect(page.locator("#main-content")).toBeFocused();
    }

    const themeBtn = page.getByRole("button", { name: /Change theme/i });
    await themeBtn.click();
    await page.getByRole("menuitem", { name: "Dark" }).click();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await officerContext.close();
  });

  test("exercises launcher, error retry, and Store/Asset interactive filters", async ({
    browser,
  }) => {
    const context = await browser.newContext();
    const page = await context.newPage();

    const capturedUrls: string[] = [];
    await mockOfflineDashboardApis(page, {
      failAssetsFirst: true,
      capturedUrls,
    });

    await authenticateTestSession(
      context,
      ["SYSTEM_ADMIN", "STORE_OFFICER", "ASSET_OFFICER"],
      "multi.ops",
    );

    // 1. Multi-role admin root redirect lands directly on Module Launcher (/workspaces), then enters /admin
    await page.goto("/");
    await expect(page).toHaveURL(/\/workspaces$/, { timeout: 15_000 });
    await page.getByTestId("module-card-admin").click();
    await expect(page).toHaveURL(/\/admin$/, { timeout: 15_000 });
    const retryButtons = page.getByRole("button", { name: "Retry" });
    await expect(
      page.getByText("ThinkPad X1").or(retryButtons.first()),
    ).toBeVisible({ timeout: 10_000 });
    if ((await retryButtons.count()) > 0) {
      await retryButtons.first().click();
    }
    await expect(page.getByText("ThinkPad X1")).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Asset Analytics" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", {
        name: "Maintenance & Asset Lifecycle Analytics",
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Organization & Access Analytics" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", {
        name: "Operational Monitoring & Notifications",
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "System notifications" }),
    ).toBeVisible();

    const sidebarNav = page.getByRole("navigation", {
      name: "Primary navigation",
    });

    const openWorkspaceViaLauncher = async (cardTestId: string, route: RegExp) => {
      await sidebarNav
        .getByRole("link", { name: "All Workspaces" })
        .click();
      await expect(page).toHaveURL(/\/workspaces$/, { timeout: 15_000 });
      await expect(sidebarNav).toHaveCount(0);
      await page.getByTestId(cardTestId).click();
      await expect(page).toHaveURL(route, { timeout: 15_000 });
    };

    // 2. Store & Receiving workspace: Purchases/Donations tabs + SearchInput
    await openWorkspaceViaLauncher("module-card-store", /\/store$/);
    await expect(
      sidebarNav.getByRole("link", { name: "Receiving & Intake" }),
    ).toBeVisible();
    await expect(
      sidebarNav.getByRole("link", { name: "Transfer Approvals" }),
    ).toHaveCount(0);
    await page.getByRole("tab", { name: "Purchases" }).click();
    await page.getByLabel("Search receiving records").fill("PO-99");
    await expect
      .poll(() =>
        capturedUrls.some(
          (u) =>
            u.includes("/api/v1/receiving-records") &&
            u.includes("receivingType=PURCHASE") &&
            u.includes("query=PO-99"),
        ),
      )
      .toBe(true);

    // 3. Asset Management workspace: verify asset search filter triggers backend query
    await openWorkspaceViaLauncher("module-card-assets", /\/assets$/);
    await expect(
      sidebarNav.getByRole("link", { name: "Qualify & Register" }),
    ).toBeVisible();
    await page.getByLabel("Search assets").fill("ThinkPad");
    await expect
      .poll(() =>
        capturedUrls.some(
          (u) => u.includes("/api/v1/assets") && u.includes("name=ThinkPad"),
        ),
      )
      .toBe(true);

    await context.close();
  });

  test("exercises Maintenance, Manager, and Auditor filters plus logout dialog", async ({
    browser,
  }) => {
    const context = await browser.newContext();
    const page = await context.newPage();

    const capturedUrls: string[] = [];
    await mockOfflineDashboardApis(page, { capturedUrls });

    await authenticateTestSession(
      context,
      ["SYSTEM_ADMIN", "WORKSHOP_TECHNICIAN", "AUTHORIZED_MANAGER", "AUDITOR"],
      "multi.admin",
    );

    const sidebarNav = page.getByRole("navigation", {
      name: "Primary navigation",
    });

    await page.goto("/workspaces");
    await page.getByTestId("module-card-maintenance").click();
    await expect(page).toHaveURL(/\/maintenance$/, { timeout: 15_000 });
    await page.getByRole("tab", { name: "Assigned to Me" }).click();
    await expect
      .poll(() =>
        capturedUrls.some(
          (u) =>
            u.includes("/api/v1/maintenance/requests") &&
            u.includes("technician=test-sub-multi.admin"),
        ),
      )
      .toBe(true);

    await sidebarNav.getByRole("link", { name: "All Workspaces" }).click();
    await expect(page).toHaveURL(/\/workspaces$/, { timeout: 15_000 });
    await page.getByTestId("module-card-manager").click();
    await expect(page).toHaveURL(/\/manager$/, { timeout: 15_000 });
    await page.getByRole("tab", { name: "Disposals" }).click();
    await expect(page.getByText("Recent Disposal Requests")).toBeVisible();

    await sidebarNav.getByRole("link", { name: "All Workspaces" }).click();
    await expect(page).toHaveURL(/\/workspaces$/, { timeout: 15_000 });
    await page.getByTestId("module-card-auditor").click();
    await expect(page).toHaveURL(/\/auditor$/, { timeout: 15_000 });
    await page
      .getByLabel("Filter audit logs by action")
      .fill("REGISTER_ASSET");
    await expect
      .poll(() =>
        capturedUrls.some(
          (u) =>
            u.includes("/api/v1/audit/logs") &&
            u.includes("action=REGISTER_ASSET"),
        ),
      )
      .toBe(true);

    await page.getByRole("button", { name: "Account menu" }).click();
    await expect(page.getByText("@multi.admin")).toBeVisible();
    await page.getByRole("button", { name: "Sign Out" }).click();
    await expect(
      page.getByRole("heading", { name: "Sign out of Asset-ERP?" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Cancel" }).click();

    await context.close();
  });

  test("verifies /assets/assignments independently without hangs or redirect loops", async ({
    browser,
  }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await mockOfflineDashboardApis(page);
    await authenticateTestSession(
      context,
      ["ASSET_OFFICER", "SYSTEM_ADMIN"],
      "assignments.check",
    );

    await page.goto("/assets/assignments", { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/assets\/assignments$/);
    await expect(
      page.getByRole("heading", { level: 1, name: "Asset Custody Assignments" }),
    ).toBeVisible();
    await expect(page.getByText("Asset Assignments Register")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Issue Assignment" }),
    ).toBeVisible();
    await expect(page.getByText("No assignments found")).toBeVisible();

    await page.waitForLoadState("networkidle");
    await page.keyboard.press("Tab");
    await expect(
      page.getByRole("link", { name: "Skip to main content" }),
    ).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("#main-content")).toBeFocused();

    expect(pageErrors).toEqual([]);
    await context.close();
  });

  test("sweeps operational role sub-routes cleanly without unnecessary waits", async ({
    browser,
  }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await mockOfflineDashboardApis(page);
    await authenticateTestSession(
      context,
      [
        "STORE_OFFICER",
        "ASSET_OFFICER",
        "DEPARTMENT_CUSTODIAN",
        "WORKSHOP_TECHNICIAN",
        "AUTHORIZED_MANAGER",
        "AUDITOR",
      ],
      "ops.sweep",
    );

    for (const subRoute of [
      "/store/receiving",
      "/store/verification",
      "/assets/registration",
      "/assets/software",
      "/assets/transfers",
      "/assets/disposals",
      "/custodian",
      "/custodian/software",
      "/maintenance/orders",
      "/maintenance/software",
      "/manager/transfers",
      "/manager/licenses",
      "/auditor/reports",
      "/auditor/software",
    ]) {
      await page.goto(subRoute, { waitUntil: "domcontentloaded" });
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    }

    await page.waitForLoadState("networkidle");
    await page.keyboard.press("Tab");
    await expect(
      page.getByRole("link", { name: "Skip to main content" }),
    ).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("#main-content")).toBeFocused();

    expect(pageErrors).toEqual([]);
    await context.close();
  });

  test("sweeps system administration configuration sub-routes cleanly", async ({
    browser,
  }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await mockOfflineDashboardApis(page);
    await authenticateTestSession(context, ["SYSTEM_ADMIN"], "admin.sweep");

    for (const subRoute of [
      "/admin/departments",
      "/admin/employees",
      "/admin/users",
      "/admin/roles",
      "/admin/role-assignments",
      "/admin/classifications",
      "/admin/master-data",
      "/admin/audit",
      "/admin/system-info",
    ]) {
      await page.goto(subRoute);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      if (subRoute === "/admin/departments") {
        await page.waitForLoadState("networkidle");
        await page.keyboard.press("Tab");
        await expect(
          page.getByRole("link", { name: "Skip to main content" }),
        ).toBeFocused();
        await page.keyboard.press("Enter");
        await expect(page.locator("#main-content")).toBeFocused();
      }
    }

    expect(pageErrors).toEqual([]);
    await context.close();
  });
});

const TARGET_RESPONSIVE_VIEWPORTS = [
  { name: "small-mobile", width: 320, height: 640 },
  { name: "standard-mobile", width: 375, height: 812 },
  { name: "mobile-390", width: 390, height: 844 },
  { name: "large-mobile", width: 430, height: 932 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "small-laptop", width: 1024, height: 768 },
  { name: "desktop", width: 1280, height: 800 },
  { name: "large-desktop", width: 1440, height: 900 },
  { name: "full-hd", width: 1920, height: 1080 },
] as const;

const RESPONSIVE_ROUTES = [
  "/workspaces",
  "/admin",
  "/admin/roles",
  "/admin/master-data",
  "/store",
  "/store/receiving",
  "/assets",
  "/assets/assignments",
  "/custodian",
  "/custodian/requests",
  "/maintenance",
  "/manager/transfers",
  "/auditor",
  "/auditor/histories",
] as const;

test.describe("Comprehensive responsive verification (320px - 1920px)", () => {
  test("zero horizontal overflow across all 9 target viewports and all 7 actor routes", async ({
    browser,
  }) => {
    test.setTimeout(120000);
    const context = await browser.newContext();
    const page = await context.newPage();
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await mockOfflineDashboardApis(page);
    await authenticateTestSession(
      context,
      [
        "SYSTEM_ADMIN",
        "STORE_OFFICER",
        "ASSET_OFFICER",
        "DEPARTMENT_CUSTODIAN",
        "WORKSHOP_TECHNICIAN",
        "AUTHORIZED_MANAGER",
        "AUDITOR",
      ],
      "responsive.admin",
    );

    // Check login page on smallest mobile and desktop
    for (const vp of [
      { width: 320, height: 640 },
      { width: 768, height: 1024 },
      { width: 1920, height: 1080 },
    ]) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/login", { waitUntil: "domcontentloaded" });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow, `/login overflowed at ${vp.width}px`).toBe(false);
    }

    // Check critical routes across every one of the 9 target widths
    for (const vp of TARGET_RESPONSIVE_VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      const routesForViewport =
        vp.width === 320 || vp.width === 768 || vp.width === 1280 || vp.width === 1920
          ? RESPONSIVE_ROUTES
          : ["/workspaces", "/admin", "/assets/assignments", "/custodian/requests", "/auditor/histories"];

      for (const routePath of routesForViewport) {
        await page.goto(routePath, { waitUntil: "domcontentloaded" });
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        await page.waitForTimeout(150);

        const metrics = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
        }));
        expect(
          metrics.scrollWidth,
          `Horizontal overflow on ${routePath} at ${vp.name} (${vp.width}px)`,
        ).toBeLessThanOrEqual(metrics.innerWidth);
      }
    }

    expect(pageErrors).toEqual([]);
    await context.close();
  });

  test("mobile drawer, DataTable card mode, and Role modal stay within 320px viewport", async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 320, height: 640 },
    });
    const page = await context.newPage();
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await mockOfflineDashboardApis(page);
    await authenticateTestSession(
      context,
      ["SYSTEM_ADMIN", "ASSET_OFFICER"],
      "mobile.drawer.tester",
    );

    // 1. Mobile drawer opens and navigates cleanly
    await page.goto("/assets", { waitUntil: "domcontentloaded" });
    await expect(page.getByText("AST-2026-10").first()).toBeVisible();
    await page.getByRole("button", { name: "Open navigation menu" }).click();
    const navDialog = page.getByRole("dialog");
    await expect(navDialog).toBeVisible();
    await navDialog.getByRole("link", { name: "Assignments" }).click();
    await expect(page).toHaveURL(/\/assets\/assignments/);

    // 2. Role creation modal stays within 320px viewport
    await page.goto("/admin/roles");
    await expect(
      page.getByRole("heading", { name: "Roles & Permissions" }),
    ).toBeVisible();
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: /Create Role/i }).click();
    const roleDialog = page.getByRole("dialog");
    await expect(roleDialog).toBeVisible();
    const box = await roleDialog.boundingBox();
    expect(box).not.toBeNull();
    if (box) {
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(320);
    }

    expect(pageErrors).toEqual([]);
    await context.close();
  });

  test("shared /profile is reachable from actor header menu and Admin analytics never requests size > 100", async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
    });
    const page = await context.newPage();
    const pageErrors: string[] = [];
    const capturedUrls: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await mockOfflineDashboardApis(page, { capturedUrls });
    await authenticateTestSession(
      context,
      ["SYSTEM_ADMIN"],
      "admin.analytics.tester",
    );

    // 1. Admin analytics page loads with valid size <= 100
    await page.goto("/admin");
    await expect(
      page.getByText("Assets by Category", { exact: true }),
    ).toBeVisible();
    await expect(page.getByText("ThinkPad X1").first()).toBeVisible();
    for (const url of capturedUrls) {
      const parsed = new URL(url);
      const size = Number(parsed.searchParams.get("size") ?? "0");
      expect(size).toBeLessThanOrEqual(100);
    }

    // 2. Module Launcher header should NOT contain a Profile button
    await page.goto("/workspaces");
    await expect(
      page.getByRole("link", { name: /My Profile|^Profile$/i }),
    ).toHaveCount(0);

    // 3. Navigate via Account menu inside /admin -> My Profile (/admin/profile)
    await page.goto("/admin");
    await page.getByRole("button", { name: "Account menu" }).click();
    await expect(page.getByRole("menuitem", { name: /Change Password/i })).toBeVisible();
    await page.getByRole("menuitem", { name: /My Profile/i }).click();
    await expect(page).toHaveURL(/\/admin\/profile/);
    await expect(page.getByRole("heading", { name: "My Profile" })).toBeVisible();
    await expect(page.getByText("EMP-001").first()).toBeVisible();

    // Edit Personal Info including phone + Employee ID
    await page.getByRole("button", { name: /^Edit$/i }).click();
    await page.getByLabel(/Last Name/i).fill("Updated");
    await page.getByLabel(/Phone Number/i).fill("+251911223344");
    await page.getByLabel(/Employee ID/i).fill("EMP-777");
    await page.getByRole("button", { name: /Save Changes/i }).click();
    await expect(page.getByText("Profile updated").first()).toBeVisible();

    // Open Edit Profile Picture dialog, upload image, and verify avatar renders across dashboards
    await page.getByRole("button", { name: "Edit Profile Picture" }).first().click();
    const uploadDialog = page.getByRole("dialog");
    await expect(uploadDialog).toBeVisible();
    await uploadDialog.locator("#avatar-file-input").setInputFiles({
      name: "avatar.png",
      mimeType: "image/png",
      buffer: Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO7+X78AAAAASUVORK5CYII=",
        "base64",
      ),
    });
    await uploadDialog.getByRole("button", { name: /Upload Picture/i }).click();
    await expect(page.getByText("Profile picture updated").first()).toBeVisible();
    await expect(page.locator("header img[src*='/api/profile/avatar']").first()).toBeVisible();

    // Open in-app Change Password dialog and submit
    await page.getByRole("button", { name: /Change Password/i }).click();
    const pwDialog = page.getByRole("dialog");
    await expect(pwDialog.getByLabel(/Current Password/i)).toBeVisible();
    await pwDialog.getByLabel(/Current Password/i).fill("AdminPass123!");
    await pwDialog.getByLabel(/^New Password/i).fill("NewAdminPass123!");
    await pwDialog.getByLabel(/Confirm New Password/i).fill("NewAdminPass123!");
    await pwDialog.getByRole("button", { name: /Update Password/i }).click();
    await expect(page.getByText("Password updated").first()).toBeVisible();

    // 4. Verify custodian routes from /custodian Account menu -> /custodian/profile with no 320px overflow
    await page.setViewportSize({ width: 320, height: 640 });
    await authenticateTestSession(context, ["DEPARTMENT_CUSTODIAN"], "cust.profile");
    await page.goto("/custodian");
    await expect(
      page.getByRole("heading", { name: "Department Custodian Workspace" }),
    ).toBeVisible();
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: "Account menu" }).click();
    await page.getByRole("menuitem", { name: /My Profile/i }).click();
    await expect(page).toHaveURL(/\/custodian\/profile/);
    await expect(page.getByRole("heading", { name: "My Profile" })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflow).toBe(false);

    expect(pageErrors).toEqual([]);
    await context.close();
  });
});
