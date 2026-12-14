import type { LucideIcon } from "lucide-react";
import {
  Boxes,
  CheckSquare,
  ClipboardCheck,
  FileSearch,
  PackageCheck,
  Settings,
  Wrench,
} from "lucide-react";
import type { ApplicationRole } from "@/shared/constants/roles";

export interface NavItemConfig {
  id: string;
  label: string;
  href: string;
  icon: LucideIcon;
  allowedRoles: readonly ApplicationRole[];
  description?: string;
}

export interface NavGroupConfig {
  id: string;
  label: string;
  defaultOpen?: boolean;
  items: readonly NavItemConfig[];
}

export const NAVIGATION_GROUPS: readonly NavGroupConfig[] = [
  {
    id: "operations",
    label: "Asset Operations",
    defaultOpen: true,
    items: [
      {
        id: "store",
        label: "Store & Receiving",
        href: "/store",
        icon: PackageCheck,
        allowedRoles: ["STORE_OFFICER", "SYSTEM_ADMIN"],
        description: "Receiving records, item verification, and stock overview",
      },
      {
        id: "assets",
        label: "Fixed Assets",
        href: "/assets",
        icon: Boxes,
        allowedRoles: ["ASSET_OFFICER", "SYSTEM_ADMIN"],
        description: "Asset register, qualification, assignments, transfers, disposals",
      },
      {
        id: "custodian",
        label: "Custodian Desk",
        href: "/custodian",
        icon: ClipboardCheck,
        allowedRoles: ["DEPARTMENT_CUSTODIAN"],
        description: "Pending custody confirmations and transfer receipts",
      },
    ],
  },
  {
    id: "workshop",
    label: "Workshop & Approvals",
    defaultOpen: true,
    items: [
      {
        id: "maintenance",
        label: "Internal Workshop",
        href: "/maintenance",
        icon: Wrench,
        allowedRoles: ["WORKSHOP_TECHNICIAN", "ASSET_OFFICER", "SYSTEM_ADMIN"],
        description: "Maintenance requests, inspections, diagnoses, work records",
      },
      {
        id: "manager",
        label: "Approvals & Summary",
        href: "/manager",
        icon: CheckSquare,
        allowedRoles: ["AUTHORIZED_MANAGER", "SYSTEM_ADMIN"],
        description: "Transfer, maintenance, and disposal approvals",
      },
    ],
  },
  {
    id: "governance",
    label: "Governance & System",
    defaultOpen: true,
    items: [
      {
        id: "auditor",
        label: "Audit & Reports",
        href: "/auditor",
        icon: FileSearch,
        allowedRoles: [
          "AUDITOR",
          "AUTHORIZED_MANAGER",
          "ASSET_OFFICER",
          "SYSTEM_ADMIN",
        ],
        description: "Audit trail logs and operational lifecycle reports",
      },
      {
        id: "admin",
        label: "Administration",
        href: "/admin",
        icon: Settings,
        allowedRoles: ["SYSTEM_ADMIN"],
        description: "Departments, asset categories, and system configuration",
      },
    ],
  },
];

export function getNavigationForRoles(
  roles: readonly ApplicationRole[],
): NavGroupConfig[] {
  if (roles.length === 0) {
    return [];
  }

  return NAVIGATION_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) =>
      item.allowedRoles.some((role) => roles.includes(role)),
    ),
  })).filter((group) => group.items.length > 0);
}

export function getRouteBreadcrumbLabel(pathname: string): string {
  for (const group of NAVIGATION_GROUPS) {
    for (const item of group.items) {
      if (pathname === item.href || pathname.startsWith(`${item.href}/`)) {
        return item.label;
      }
    }
  }
  return "Dashboard";
}

