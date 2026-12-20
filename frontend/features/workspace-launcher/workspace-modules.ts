import type { LucideIcon } from "lucide-react";
import {
  ArrowLeftRight,
  Boxes,
  CheckSquare,
  ClipboardCheck,
  FileSearch,
  PackageCheck,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import { canAccessRoute } from "@/features/authentication/utils/roles";
import type { ApplicationRole } from "@/shared/constants/roles";

export interface WorkspaceModuleDefinition {
  id: string;
  role: ApplicationRole;
  title: string;
  href: string;
  icon: LucideIcon;
  description: string;
  keyResponsibilities: readonly string[];
}

export const WORKSPACE_MODULES: readonly WorkspaceModuleDefinition[] = [
  {
    id: "admin",
    role: "SYSTEM_ADMIN",
    title: "System Administration",
    href: "/admin",
    icon: ShieldCheck,
    description:
      "Manage departments, employees, users, roles & permissions, IT classifications, and audit oversight.",
    keyResponsibilities: [
      "Departments, custodians & IT categories",
      "Cross-service ITAM analytics",
      "Audit logs & system health oversight",
    ],
  },
  {
    id: "store",
    role: "STORE_OFFICER",
    title: "IT Receiving",
    href: "/store",
    icon: PackageCheck,
    description:
      "Record IT hardware and software license intake, verify receipts, and maintain spare parts stock.",
    keyResponsibilities: [
      "Record hardware & software purchase receipts",
      "Verify intake & capture serial/license specs",
      "Maintain IT spare parts stock",
    ],
  },
  {
    id: "assets",
    role: "ASSET_OFFICER",
    title: "IT Asset Management",
    href: "/assets",
    icon: Boxes,
    description:
      "Qualify verified items, register IT hardware specs, manage software licenses, assignments, returns, transfers, and disposals.",
    keyResponsibilities: [
      "Qualify items & register IT hardware",
      "Manage software licenses & seat allocations",
      "Assignments, returns, transfers & disposals",
    ],
  },
  {
    id: "custodian",
    role: "DEPARTMENT_CUSTODIAN",
    title: "Department Custodian",
    href: "/custodian",
    icon: ClipboardCheck,
    description:
      "Review assigned IT hardware and software allocations, confirm receipts, request asset returns, and report IT issues.",
    keyResponsibilities: [
      "Confirm hardware & transfer receipts",
      "View assigned devices & software seats",
      "Request asset returns & IT support",
    ],
  },
  {
    id: "maintenance",
    role: "WORKSHOP_TECHNICIAN",
    title: "IT Support & Maintenance",
    href: "/maintenance",
    icon: Wrench,
    description:
      "Inspect hardware in IT support, record fault diagnoses, log repairs & software installations, and complete orders.",
    keyResponsibilities: [
      "Record hardware inspections & diagnoses",
      "Track manual software installations",
      "Complete IT support & repair work orders",
    ],
  },
  {
    id: "manager",
    role: "AUTHORIZED_MANAGER",
    title: "IT Approvals",
    href: "/manager",
    icon: CheckSquare,
    description:
      "Review and decide pending IT transfers, disposal authorizations, major maintenance, and license renewals.",
    keyResponsibilities: [
      "Approve or reject asset transfers",
      "Decide disposal & major repair requests",
      "Approve software license renewals",
    ],
  },
  {
    id: "auditor",
    role: "AUDITOR",
    title: "IT Audit & Oversight",
    href: "/auditor",
    icon: FileSearch,
    description:
      "Inspect read-only hardware registers, software license compliance & utilization, lifecycle histories, and audit logs.",
    keyResponsibilities: [
      "Read-only IT hardware & lifecycle trace",
      "Software license utilization & expirations",
      "Immutable cross-service audit logs",
    ],
  },
];

export type ModuleAccessLevel = "FULL" | "OVERSIGHT" | "ROLE_REQUIRED";

export interface ResolvedWorkspaceModule extends WorkspaceModuleDefinition {
  accessLevel: ModuleAccessLevel;
  canEnterRoute: boolean;
}

export function resolveVisibleWorkspaceModules(
  roles: readonly ApplicationRole[],
): ResolvedWorkspaceModule[] {
  if (roles.length === 0) {
    return [];
  }

  const isSystemAdmin = roles.includes("SYSTEM_ADMIN");
  const candidates = isSystemAdmin
    ? WORKSPACE_MODULES
    : WORKSPACE_MODULES.filter((mod) => roles.includes(mod.role));

  return candidates.map((mod) => {
    const holdsRole = roles.includes(mod.role);
    const canEnterRoute = canAccessRoute(roles, mod.href);
    const accessLevel: ModuleAccessLevel = holdsRole
      ? "FULL"
      : canEnterRoute
        ? "OVERSIGHT"
        : "ROLE_REQUIRED";

    return {
      ...mod,
      accessLevel,
      canEnterRoute,
    };
  });
}

export const MODULE_WORKFLOW_ICON = ArrowLeftRight;
