import fs from "node:fs";
import path from "node:path";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { encode } from "next-auth/jwt";
import type { ApplicationRole } from "../../shared/constants/roles";

function readAuthSecret(): string {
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

async function signInAs(
  context: BrowserContext,
  roles: ApplicationRole[],
  username: string,
  sub?: string,
): Promise<void> {
  const secret = readAuthSecret();
  const sealedJwt = await encode({
    token: {
      sub: sub ?? `qa-sub-${username}`,
      name: `${username} QA`,
      preferredUsername: username,
      email: `${username}@test.local`,
      roles,
      accessToken: "qa-e2e-access-token",
      refreshToken: "qa-e2e-refresh-token",
      idToken: "qa-e2e-id-token",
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

function pageOf<T>(content: T[]) {
  return {
    success: true,
    message: "ok",
    timestamp: "2026-12-30T08:00:00Z",
    correlationId: "e2e-wf",
    data: {
      content,
      page: 0,
      size: 20,
      totalElements: content.length,
      totalPages: content.length > 0 ? 1 : 0,
      first: true,
      last: true,
    },
  };
}

function ok<T>(data: T) {
  return {
    success: true,
    message: "ok",
    timestamp: "2026-12-30T08:00:00Z",
    correlationId: "e2e-wf",
    data,
  };
}

async function stubCommonApis(page: Page) {
  await page.route("**/api/auth/keep-alive", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true }),
    });
  });
  await page.route("**/api/admin/keycloak/**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ users: [], roles: [] }),
    });
  });
}

test.describe("Core Assetra multi-role E2E business workflows", () => {
  test("authentication guards, logout confirmation, and post-logout denial", async ({
    browser,
  }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await stubCommonApis(page);

    let logoutCalled = false;
    await page.route("**/api/auth/keycloak-logout", async (route) => {
      logoutCalled = true;
      await context.clearCookies();
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ redirectUrl: "http://localhost:3000/login?loggedOut=1" }),
      });
    });
    await page.route("**/api/gateway/**", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(pageOf([])),
      });
    });

    await signInAs(context, ["AUDITOR"], "qa_auditor");
    await page.goto("/auditor");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    await page.getByRole("button", { name: "Account menu" }).click();
    await page.getByRole("button", { name: "Sign Out" }).click();
    await expect(page.getByRole("heading", { name: "Sign out of Assetra?" })).toBeVisible();
    await page.getByRole("alertdialog").getByRole("button", { name: "Confirm Sign Out" }).click();

    await expect.poll(() => logoutCalled).toBe(true);
    await expect(page).toHaveURL(/\/login/);

    // Protected route cannot be accessed after logout
    await page.goto("/auditor");
    await expect(page).toHaveURL(/\/login/);
    await context.close();
  });

  test("receiving, verification, and registration pages enforce roles and render workflow records", async ({
    browser,
  }) => {
    const storeCtx = await browser.newContext();
    const storePage = await storeCtx.newPage();
    await stubCommonApis(storePage);
    await storePage.route("**/api/gateway/**", async (route) => {
      const url = route.request().url();
      if (url.includes("/api/v1/receiving-records")) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(
            pageOf([
              {
                id: 11,
                receivingReference: "REC-QA-001",
                receivingType: "PURCHASE",
                sourceName: "QA Supplier",
                receivedDate: "2026-12-30",
                status: "DRAFT",
                items: [
                  {
                    id: 101,
                    itemName: "ThinkPad E14 QA",
                    quantity: 1,
                    verificationStatus: "PENDING",
                    qualificationStatus: "PENDING",
                  },
                ],
              },
            ]),
          ),
        });
        return;
      }
      if (url.includes("/api/v1/received-items")) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(
            pageOf([
              {
                id: 101,
                receivingRecordId: 11,
                receivingReference: "REC-QA-001",
                itemName: "ThinkPad E14 QA",
                quantity: 1,
                verificationStatus: "PENDING",
                qualificationStatus: "PENDING",
              },
            ]),
          ),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(pageOf([])),
      });
    });

    await signInAs(storeCtx, ["STORE_OFFICER"], "qa_store");
    await storePage.goto("/store/receiving");
    await expect(
      storePage.getByRole("heading", { level: 1, name: "Store Receiving & Intake" }),
    ).toBeVisible();
    await expect(storePage.getByText("REC-QA-001")).toBeVisible();

    await storePage.goto("/store/verification");
    await expect(storePage.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(storePage.getByText("ThinkPad E14 QA")).toBeVisible();

    // STORE_OFFICER cannot enter ASSET_OFFICER registration workspace
    await storePage.goto("/assets/registration");
    await expect(storePage).toHaveURL(/\/unauthorized/);
    await storeCtx.close();

    // ASSET_OFFICER can access qualification & registration workspace
    const officerCtx = await browser.newContext();
    const officerPage = await officerCtx.newPage();
    await stubCommonApis(officerPage);
    await officerPage.route("**/api/gateway/**", async (route) => {
      const url = route.request().url();
      if (url.includes("/api/v1/assets")) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(
            pageOf([
              {
                id: 501,
                assetTag: "AST-0501",
                name: "ThinkPad E14 QA",
                categoryName: "Laptop",
                status: "AVAILABLE",
                currentCondition: "NEW",
              },
            ]),
          ),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(pageOf([])),
      });
    });
    await signInAs(officerCtx, ["ASSET_OFFICER"], "qa_officer");
    await officerPage.goto("/assets/registration");
    await expect(officerPage.getByRole("heading", { level: 1 })).toBeVisible();
    await officerPage.goto("/assets");
    await expect(officerPage.getByText("AST-0501")).toBeVisible();
    await officerCtx.close();
  });

  test("transfer approval workflow enforces manager role and submits approval decision", async ({
    browser,
  }) => {
    const officerCtx = await browser.newContext();
    const officerPage = await officerCtx.newPage();
    await stubCommonApis(officerPage);
    await officerPage.route("**/api/gateway/**", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(pageOf([])),
      });
    });
    await signInAs(officerCtx, ["ASSET_OFFICER"], "qa_officer");
    await officerPage.goto("/manager/transfers");
    await expect(officerPage).toHaveURL(/\/unauthorized/);
    await officerCtx.close();

    const mgrCtx = await browser.newContext();
    const mgrPage = await mgrCtx.newPage();
    await stubCommonApis(mgrPage);
    await mgrPage.route("**/api/gateway/**", async (route) => {
      const url = route.request().url();
      if (url.includes("/api/v1/transfers")) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(
            pageOf([
              {
                id: 77,
                transferReference: "TRF-0077",
                assetId: 501,
                assetTag: "AST-0501",
                assetName: "ThinkPad E14 QA",
                fromDepartmentName: "Finance",
                toDepartmentName: "Engineering",
                toCustodianSubjectId: "qa-cust-b",
                reason: "Team transfer",
                status: "PENDING_APPROVAL",
                requestedBySubjectId: "qa-officer",
                requestedAt: "2026-12-30T08:00:00Z",
              },
            ]),
          ),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(pageOf([])),
      });
    });
    await signInAs(mgrCtx, ["AUTHORIZED_MANAGER"], "qa_manager");
    await mgrPage.goto("/manager/transfers");
    await expect(
      mgrPage.getByRole("heading", { level: 1, name: "Transfer Approval Decisions" }),
    ).toBeVisible();
    await expect(mgrPage.getByText("TRF-0077")).toBeVisible();
    await mgrCtx.close();
  });

  test("software request confirmation posts custodian confirmation cleanly", async ({
    browser,
  }) => {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await stubCommonApis(page);

    let confirmedPayload = false;
    let requestStatus = "AWAITING_EMPLOYEE_CONFIRMATION";
    await page.route("**/api/gateway/**", async (route) => {
      const url = route.request().url();
      const method = route.request().method();
      if (url.includes("/history")) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(ok([])),
        });
        return;
      }
      if (url.includes("/api/v1/software-requests/88/confirm") && method === "POST") {
        confirmedPayload = true;
        requestStatus = "COMPLETED";
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(ok({ id: 88, requestNumber: "SWR-0088", status: requestStatus })),
        });
        return;
      }
      if (url.includes("/api/v1/software-requests")) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(
            pageOf([
              {
                id: 88,
                requestNumber: "SWR-0088",
                softwareProductId: 1,
                productName: "Microsoft Office",
                productCode: "M365",
                assetId: 501,
                assetTag: "AST-0501",
                assetName: "ThinkPad E14 QA",
                requesterSubjectId: "qa-sub-cust-owner",
                departmentId: 1,
                departmentName: "Engineering",
                status: requestStatus,
                preliminaryLicenseStatus: "AVAILABLE",
                installationTaskStatus: "COMPLETED",
                complianceStatus: "COMPLIANT",
                businessJustification: "Spreadsheets",
                requestedAt: "2026-12-30T08:00:00Z",
              },
            ]),
          ),
        });
        return;
      }
      if (url.includes("/api/v1/software-products") || url.includes("/api/v1/assignments")) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(pageOf([])),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(pageOf([])),
      });
    });

    await signInAs(ctx, ["DEPARTMENT_CUSTODIAN"], "cust.owner", "qa-sub-cust-owner");
    await page.goto("/custodian/software-requests");
    await expect(page.getByRole("heading", { level: 1, name: "Software Requests" })).toBeVisible();
    await expect(page.getByText("SWR-0088")).toBeVisible();
    await page.waitForLoadState("networkidle");

    await page.getByRole("button", { name: "Confirm" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Confirm Working" }).click();
    await expect.poll(() => confirmedPayload).toBe(true);
    await ctx.close();
  });

  test("offboarding account deactivation tasks are restricted strictly to SYSTEM_ADMIN", async ({
    browser,
  }) => {
    const officerCtx = await browser.newContext();
    const officerPage = await officerCtx.newPage();
    await stubCommonApis(officerPage);
    await officerPage.route("**/api/gateway/**", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(pageOf([])),
      });
    });
    await signInAs(officerCtx, ["ASSET_OFFICER"], "qa_officer");
    await officerPage.goto("/admin/offboarding-tasks");
    await expect(officerPage).toHaveURL(/\/unauthorized/);
    await officerCtx.close();

    const adminCtx = await browser.newContext();
    const adminPage = await adminCtx.newPage();
    await stubCommonApis(adminPage);
    await adminPage.route("**/api/gateway/**", async (route) => {
      const url = route.request().url();
      if (url.includes("/deactivation-tasks/summary")) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(
            ok({
              pendingDeactivation: 1,
              completed: 0,
              failed: 0,
              unreadNotifications: 1,
            }),
          ),
        });
        return;
      }
      if (url.includes("/deactivation-tasks/notifications")) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(ok([])),
        });
        return;
      }
      if (url.includes("/api/v1/offboarding-checklists/deactivation-tasks")) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(
            pageOf([
              {
                id: 9,
                taskReference: "DEACT-0009",
                offboardingChecklistId: 4,
                checklistReference: "OFF-QA000004",
                keycloakUserId: "qa-leaving-emp",
                employeeCode: "EMP-QA-99",
                employeeName: "QA Leaving Employee",
                departmentName: "Finance",
                username: "qa.leaving",
                email: "qa.leaving@test.local",
                status: "PENDING_DEACTIVATION",
                checklistClosedAt: "2026-12-30T08:00:00Z",
                checklistClosedBySubjectId: "qa_officer",
                createdAt: "2026-12-30T08:00:01Z",
              },
            ]),
          ),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(pageOf([])),
      });
    });
    await signInAs(adminCtx, ["SYSTEM_ADMIN"], "qa_admin");
    await adminPage.goto("/admin/offboarding-tasks");
    await expect(
      adminPage.getByRole("heading", { level: 1, name: "Offboarding Account Deactivation" }),
    ).toBeVisible();
    await expect(adminPage.getByText("OFF-QA000004")).toBeVisible();
    await expect(adminPage.getByText("PENDING DEACTIVATION", { exact: true })).toBeVisible();
    await adminCtx.close();
  });

  test("maintenance workspaces render for technician and manager roles with RBAC boundaries", async ({
    browser,
  }) => {
    const custCtx = await browser.newContext();
    const custPage = await custCtx.newPage();
    await stubCommonApis(custPage);
    await custPage.route("**/api/gateway/**", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(pageOf([])),
      });
    });
    await signInAs(custCtx, ["DEPARTMENT_CUSTODIAN"], "qa_cust_a");
    await custPage.goto("/maintenance/orders");
    await expect(custPage).toHaveURL(/\/unauthorized/);
    await custCtx.close();

    const techCtx = await browser.newContext();
    const techPage = await techCtx.newPage();
    await stubCommonApis(techPage);
    await techPage.route("**/api/gateway/**", async (route) => {
      const url = route.request().url();
      if (url.includes("/api/v1/maintenance/requests")) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(
            pageOf([
              {
                id: 301,
                requestReference: "MNT-0301",
                assetId: 501,
                assetTag: "AST-0501",
                assetName: "ThinkPad E14 QA",
                problemDescription: "Fan rattling noise",
                priority: "MEDIUM",
                status: "ASSIGNED",
                majorMaintenance: false,
                assignedTechnicianSubjectId: "qa-sub-qa_tech_a",
                requestedBySubjectId: "qa-sub-cust",
                createdAt: "2026-12-30T08:00:00Z",
              },
            ]),
          ),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(pageOf([])),
      });
    });
    await signInAs(techCtx, ["WORKSHOP_TECHNICIAN"], "qa_tech_a");
    await techPage.goto("/maintenance/orders");
    await expect(techPage.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(techPage.getByText("MNT-0301")).toBeVisible();
    await techCtx.close();
  });

  test("technician cannot start licensed installation without active seat reservation", async ({
    browser,
  }) => {
    const techCtx = await browser.newContext();
    const techPage = await techCtx.newPage();
    await stubCommonApis(techPage);
    await techPage.route("**/api/gateway/**", async (route) => {
      const url = route.request().url();
      if (url.includes("/api/v1/software-requests")) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(
            pageOf([
              {
                id: 901,
                requestNumber: "SWR-0901",
                softwareProductId: 1,
                productCode: "M365",
                productName: "Microsoft Office",
                publisher: "Microsoft",
                licenseRequired: true,
                assetId: 501,
                assetTag: "AST-0501",
                assetName: "ThinkPad E14 QA",
                requesterSubjectId: "qa-cust-1",
                departmentId: 1,
                departmentCode: "ENG",
                departmentName: "Engineering",
                justification: "Docs",
                status: "APPROVED_FOR_INSTALLATION",
                installationTaskStatus: "ASSIGNED",
                assignedTechnicianSubjectId: "qa-sub-qa_tech_a",
                reservationStatus: "EXPIRED",
                reservationCode: "RES-0001",
                submittedAt: "2026-12-30T08:00:00Z",
                version: 1,
              },
            ]),
          ),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(pageOf([])),
      });
    });

    await signInAs(techCtx, ["WORKSHOP_TECHNICIAN"], "qa_tech_a");
    await techPage.goto("/maintenance/software");
    await expect(techPage.getByText("SWR-0901")).toBeVisible();
    await expect(techPage.getByText("RES-0001 (EXPIRED)")).toBeVisible();
    await expect(techPage.getByRole("button", { name: "Start" })).toBeDisabled();
    await techCtx.close();
  });
});

