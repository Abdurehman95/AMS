import { expect, test } from "@playwright/test";

test("root page renders foundation heading", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /Asset-ERP/i }),
  ).toBeVisible();
});

