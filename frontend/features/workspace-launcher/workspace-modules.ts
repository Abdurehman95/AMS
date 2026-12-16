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
      "Manage departments, asset classifications, operational summaries, and system-wide audit oversight.",
    keyResponsibilities: [
      "Departments & category master data",
      "Cross-service operational metrics",
      "Audit logs & user trail oversight",
    ],
  },
  {
    id: "store",
    role: "STORE_OFFICER",
    title: "Store & Receiving",
    href: "/store",
    icon: PackageCheck,
    description:
      "Record purchase and donation receipts, add received items, verify intake, and maintain spare parts stock.",
    keyResponsibilities: [
      "Create purchase & donation receipts",
      "Verify or reject received items",
      "Register workshop spare parts",
    ],
  },
  {
    id: "assets",
    role: "ASSET_OFFICER",
    title: "Asset Management",
    href: "/assets",
    icon: Boxes,
    description:
      "Qualify verified items, register fixed assets, and manage assignments, transfers, condition, documents, and disposals.",
    keyResponsibilities: [
      "Qualify items & register assets",
      "Issue assignments & process transfers",
      "Submit & finalize approved disposals",
    ],
  },
  {
    id: "custodian",
    role: "DEPARTMENT_CUSTODIAN",
    title: "Department Custodian",
    href: "/custodian",
    icon: ClipboardCheck,
    description:
      "Review assigned accountable assets, confirm receipt of assignments/transfers, and submit transfer or repair requests.",
    keyResponsibilities: [
      "Confirm asset & transfer receipt",
      "Inspect assigned department assets",
      "Report internal maintenance issues",
    ],
  },
  {
    id: "maintenance",
    role: "WORKSHOP_TECHNICIAN",
    title: "Workshop Maintenance",
    href: "/maintenance",
    icon: Wrench,
    description:
      "Inspect assets in the internal workshop, record fault diagnoses, log repair work and parts usage, and complete repairs.",
    keyResponsibilities: [
      "Record inspections & diagnoses",
      "Log repair work & spare parts consumed",
      "Complete internal maintenance orders",
    ],
  },
  {
    id: "manager",
    role: "AUTHORIZED_MANAGER",
    title: "Manager Approvals",
    href: "/manager",
    icon: CheckSquare,
    description:
      "Review and decide on pending asset transfers, disposal authorizations, and major workshop repair approvals.",
    keyResponsibilities: [
      "Approve or reject transfer requests",
      "Decide disposal authorizations",
      "Approve major maintenance plans",
    ],
  },
  {
    id: "auditor",
    role: "AUDITOR",
    title: "Audit & Oversight",
    href: "/auditor",
    icon: FileSearch,
    description:
      "Inspect read-only asset registers, lifecycle histories, operational accountability reports, and immutable audit logs.",
    keyResponsibilities: [
      "Read-only register & lifecycle reports",
      "Assignments, transfers, & disposals trace",
      "Immutable cross-service audit trail",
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
