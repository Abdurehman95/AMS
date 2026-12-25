import { describe, expect, it } from "vitest";
import {
  getNavigationForPath,
  getRouteBreadcrumbLabel,
  getWorkspaceForPath,
  WORKSPACE_NAVIGATIONS,
} from "@/shared/constants/navigation";

function hrefsOf(groups: ReturnType<typeof getNavigationForPath>): string[] {
  return groups.flatMap((g) => g.items.map((i) => i.href));
}

describe("workspace navigation configuration", () => {
  it("defines exactly seven independent workspace navigations", () => {
    expect(WORKSPACE_NAVIGATIONS).toHaveLength(7);
    expect(WORKSPACE_NAVIGATIONS.map((w) => w.id)).toEqual([
      "admin",
      "store",
      "assets",
      "custodian",
      "maintenance",
      "manager",
      "auditor",
    ]);
  });

  it("returns empty navigation for empty role sets and non-workspace paths", () => {
    expect(getNavigationForPath("/assets", [])).toEqual([]);
    expect(getNavigationForPath("/workspaces", ["SYSTEM_ADMIN"])).toEqual([]);
    expect(getNavigationForPath("/unknown", ["SYSTEM_ADMIN"])).toEqual([]);
  });

  it("resolves the owning workspace by longest path prefix", () => {
    expect(getWorkspaceForPath("/assets")?.id).toBe("assets");
    expect(getWorkspaceForPath("/assets/assignments")?.id).toBe("assets");
    expect(getWorkspaceForPath("/custodian/assets/12")?.id).toBe("custodian");
    expect(getWorkspaceForPath("/workspaces")).toBeNull();
    expect(getWorkspaceForPath("/login")).toBeNull();
  });

  it("restricts DEPARTMENT_CUSTODIAN sidebar to custodian pages plus All Workspaces", () => {
    const groups = getNavigationForPath("/custodian", ["DEPARTMENT_CUSTODIAN"]);
    const hrefs = hrefsOf(groups);
    expect(hrefs).toEqual([
      "/custodian",
      "/custodian/assets",
      "/custodian/receipts",
      "/custodian/requests",
      "/custodian/software",
      "/custodian/summary",
      "/custodian/activity",
      "/workspaces",
    ]);
    expect(hrefs).not.toContain("/assets");
    expect(hrefs).not.toContain("/admin");
  });

  it("keeps AUDITOR navigation read-only within IT Audit & Oversight", () => {
    const groups = getNavigationForPath("/auditor", ["AUDITOR"]);
    const hrefs = hrefsOf(groups);
    expect(hrefs).toEqual([
      "/auditor",
      "/auditor/assets",
      "/auditor/histories",
      "/auditor/reports",
      "/auditor/software",
      "/auditor/operations",
      "/workspaces",
    ]);
  });

  it("shows SYSTEM_ADMIN inside /assets only pages the route guard admits", () => {
    const groups = getNavigationForPath("/assets", ["SYSTEM_ADMIN"]);
    const hrefs = hrefsOf(groups);
    expect(hrefs).toContain("/assets");
    expect(hrefs).toContain("/assets/register");
    expect(hrefs).toContain("/workspaces");
    // /assets/registration is ASSET_OFFICER-only at the page guard level.
    expect(hrefs).not.toContain("/assets/registration");
  });

  it("never leaks other workspaces' items into a workspace sidebar", () => {
    const storeHrefs = hrefsOf(
      getNavigationForPath("/store", ["STORE_OFFICER", "SYSTEM_ADMIN"]),
    );
    for (const href of storeHrefs) {
      expect(href === "/workspaces" || href.startsWith("/store")).toBe(true);
    }

    const managerHrefs = hrefsOf(
      getNavigationForPath("/manager", ["AUTHORIZED_MANAGER"]),
    );
    for (const href of managerHrefs) {
      expect(href === "/workspaces" || href.startsWith("/manager")).toBe(true);
    }
  });

  it("resolves breadcrumb labels scoped to the owning workspace", () => {
    expect(getRouteBreadcrumbLabel("/maintenance")).toBe(
      "IT Support & Maintenance",
    );
    expect(getRouteBreadcrumbLabel("/maintenance/orders")).toBe(
      "IT Support & Maintenance / Requests & Work Orders",
    );
    expect(getRouteBreadcrumbLabel("/maintenance/software")).toBe(
      "IT Support & Maintenance / Software Installations",
    );
    expect(getRouteBreadcrumbLabel("/auditor")).toBe("IT Audit & Oversight");
    expect(getRouteBreadcrumbLabel("/auditor/software")).toBe(
      "IT Audit & Oversight / Software & Licenses",
    );
    expect(getRouteBreadcrumbLabel("/admin/departments")).toBe(
      "System Administration / Departments",
    );
    expect(getRouteBreadcrumbLabel("/admin/system-info")).toBe(
      "System Administration / System Information",
    );
    expect(getRouteBreadcrumbLabel("/workspaces")).toBe("Module Launcher");
    expect(getRouteBreadcrumbLabel("/unknown")).toBe("Dashboard");
  });

  it("exposes all five structured System Administration sidebar groups and 10 items plus All Workspaces", () => {
    const adminGroups = getNavigationForPath("/admin/departments", [
      "SYSTEM_ADMIN",
    ]);
    expect(adminGroups.map((g) => g.label)).toEqual([
      "Workspace",
      "Organization Management",
      "Access & Security",
      "System Configuration",
      "Governance & Oversight",
    ]);
    const adminHrefs = hrefsOf(adminGroups);
    expect(adminHrefs).toEqual([
      "/admin",
      "/admin/maintenance",
      "/admin/departments",
      "/admin/employees",
      "/admin/users",
      "/admin/roles",
      "/admin/role-assignments",
      "/admin/classifications",
      "/admin/hardware-models",
      "/admin/locations",
      "/admin/inventory",
      "/admin/master-data",
      "/admin/activity",
      "/admin/audit",
      "/admin/system-info",
      "/workspaces",
    ]);
  });
});
