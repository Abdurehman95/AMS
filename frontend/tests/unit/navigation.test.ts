import { describe, expect, it } from "vitest";
import {
  getNavigationForRoles,
  getRouteBreadcrumbLabel,
} from "@/shared/constants/navigation";

describe("role-based navigation configuration", () => {
  it("returns empty navigation for unauthenticated/empty role sets", () => {
    expect(getNavigationForRoles([])).toEqual([]);
  });

  it("restricts DEPARTMENT_CUSTODIAN strictly to custodian workspace", () => {
    const groups = getNavigationForRoles(["DEPARTMENT_CUSTODIAN"]);
    const hrefs = groups.flatMap((g) => g.items.map((i) => i.href));
    expect(hrefs).toEqual(["/custodian"]);
  });

  it("merges multi-role items cleanly for ASSET_OFFICER + AUTHORIZED_MANAGER", () => {
    const groups = getNavigationForRoles(["ASSET_OFFICER", "AUTHORIZED_MANAGER"]);
    const hrefs = groups.flatMap((g) => g.items.map((i) => i.href));
    expect(hrefs).toContain("/assets");
    expect(hrefs).toContain("/maintenance");
    expect(hrefs).toContain("/manager");
    expect(hrefs).toContain("/auditor");
    expect(hrefs).not.toContain("/admin");
    expect(hrefs).not.toContain("/store");
  });

  it("resolves breadcrumb labels for known and fallback routes", () => {
    expect(getRouteBreadcrumbLabel("/maintenance")).toBe("Internal Workshop");
    expect(getRouteBreadcrumbLabel("/auditor")).toBe("Audit & Reports");
    expect(getRouteBreadcrumbLabel("/unknown")).toBe("Dashboard");
  });
});

