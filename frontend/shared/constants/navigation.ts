import type { LucideIcon } from "lucide-react";
import {
  Activity,
  AlertTriangle,
  ArrowLeftRight,
  Boxes,
  Building2,
  CheckSquare,
  ClipboardCheck,
  Cpu,
  Database,
  FilePlus2,
  FileSearch,
  History,
  KeyRound,
  LayoutDashboard,
  LayoutGrid,
  MapPin,
  Package,
  PackageCheck,
  PackagePlus,
  ScrollText,
  Shield,
  Tags,
  Trash2,
  UserCheck,
  UserCog,
  Users,
  Wrench,
} from "lucide-react";
import {
  hasAnyRole,
  hasPermission,
} from "@/features/authentication/utils/roles";
import type { ApplicationPermission } from "@/shared/constants/permissions";
import type { ApplicationRole } from "@/shared/constants/roles";

export interface NavSubItemConfig {
  id: string;
  label: string;
  href: string;
  allowedRoles?: readonly ApplicationRole[];
  requiredPermission?: ApplicationPermission;
}

export interface NavItemConfig {
  id: string;
  label: string;
  href: string;
  icon: LucideIcon;
  allowedRoles: readonly ApplicationRole[];
  requiredPermission?: ApplicationPermission;
  description?: string;
  children?: readonly NavSubItemConfig[];
}

export interface NavGroupConfig {
  id: string;
  label: string;
  defaultOpen?: boolean;
  items: readonly NavItemConfig[];
}

export type WorkspaceNavigationId =
  | "admin"
  | "store"
  | "assets"
  | "custodian"
  | "maintenance"
  | "manager"
  | "auditor";

export interface WorkspaceNavigation {
  id: WorkspaceNavigationId;
  /** Exact actor role that owns this workspace. */
  role: ApplicationRole;
  title: string;
  description: string;
  /** Workspace dashboard route. */
  href: string;
  /** Route prefix used to resolve this workspace from a pathname. */
  pathPrefix: string;
  /** Workspace-specific sidebar groups — never shared across workspaces. */
  groups: readonly NavGroupConfig[];
}

const ALL_WORKSPACES_ITEM: NavItemConfig = {
  id: "all-workspaces",
  label: "All Workspaces",
  href: "/workspaces",
  icon: LayoutGrid,
  allowedRoles: [
    "SYSTEM_ADMIN",
    "STORE_OFFICER",
    "ASSET_OFFICER",
    "DEPARTMENT_CUSTODIAN",
    "WORKSHOP_TECHNICIAN",
    "AUTHORIZED_MANAGER",
    "AUDITOR",
  ],
  description: "Back to the ITAM module launcher",
};

function workspaceGroup(
  id: WorkspaceNavigationId,
  items: readonly NavItemConfig[],
): NavGroupConfig {
  return {
    id: `${id}-navigation`,
    label: "Navigation",
    defaultOpen: true,
    items: [...items, ALL_WORKSPACES_ITEM],
  };
}

const ADMIN_ROLES = ["SYSTEM_ADMIN"] as const;
const STORE_ROLES = ["STORE_OFFICER", "SYSTEM_ADMIN"] as const;
const ASSET_ROLES = ["ASSET_OFFICER", "SYSTEM_ADMIN"] as const;
const CUSTODIAN_ROLES = ["DEPARTMENT_CUSTODIAN"] as const;
const MAINTENANCE_ROLES = [
  "WORKSHOP_TECHNICIAN",
  "ASSET_OFFICER",
  "SYSTEM_ADMIN",
] as const;
const MANAGER_ROLES = ["AUTHORIZED_MANAGER", "SYSTEM_ADMIN"] as const;
const AUDITOR_ROLES = [
  "AUDITOR",
  "AUTHORIZED_MANAGER",
  "ASSET_OFFICER",
  "SYSTEM_ADMIN",
] as const;

/**
 * Seven independent workspace navigation configurations.
 * Every `href` maps to a real implemented page under `app/(dashboard)`;
 * `allowedRoles` mirrors each page's `requireAuthorizedRoles` guard.
 */
export const WORKSPACE_NAVIGATIONS: readonly WorkspaceNavigation[] = [
  {
    id: "admin",
    role: "SYSTEM_ADMIN",
    title: "System Administration",
    description:
      "Organizational setup, classifications, master data, audit logs, and system health.",
    href: "/admin",
    pathPrefix: "/admin",
    groups: [
      {
        id: "admin-workspace",
        label: "Workspace",
        defaultOpen: true,
        items: [
          {
            id: "admin-dashboard",
            label: "Dashboard",
            href: "/admin",
            icon: LayoutDashboard,
            allowedRoles: ADMIN_ROLES,
          },
          {
            id: "admin-maintenance",
            label: "Maintenance Requests",
            href: "/admin/maintenance",
            icon: Wrench,
            allowedRoles: ADMIN_ROLES,
            requiredPermission: "MAINTENANCE_ASSIGN",
          },
        ],
      },
      {
        id: "admin-organization-mgmt",
        label: "Organization Management",
        defaultOpen: true,
        items: [
          {
            id: "admin-departments",
            label: "Departments",
            href: "/admin/departments",
            icon: Building2,
            allowedRoles: ADMIN_ROLES,
          },
          {
            id: "admin-employees",
            label: "Employees",
            href: "/admin/employees",
            icon: Users,
            allowedRoles: ADMIN_ROLES,
          },
        ],
      },
      {
        id: "admin-access-security",
        label: "Access & Security",
        defaultOpen: true,
        items: [
          {
            id: "admin-users",
            label: "User Accounts",
            href: "/admin/users",
            icon: UserCog,
            allowedRoles: ADMIN_ROLES,
          },
          {
            id: "admin-roles",
            label: "Roles & Permissions",
            href: "/admin/roles",
            icon: Shield,
            allowedRoles: ADMIN_ROLES,
          },
          {
            id: "admin-role-assignments",
            label: "User Role Assignments",
            href: "/admin/role-assignments",
            icon: KeyRound,
            allowedRoles: ADMIN_ROLES,
          },
        ],
      },
      {
        id: "admin-configuration",
        label: "System Configuration",
        defaultOpen: true,
        items: [
          {
            id: "admin-classifications",
            label: "Asset Classifications",
            href: "/admin/classifications",
            icon: Tags,
            allowedRoles: ADMIN_ROLES,
          },
          {
            id: "admin-hardware-models",
            label: "Hardware Models",
            href: "/admin/hardware-models",
            icon: Cpu,
            allowedRoles: ADMIN_ROLES,
            requiredPermission: "HARDWARE_MODEL_READ",
          },
          {
            id: "admin-locations",
            label: "Locations",
            href: "/admin/locations",
            icon: MapPin,
            allowedRoles: ADMIN_ROLES,
            requiredPermission: "LOCATION_READ",
          },
          {
            id: "admin-inventory",
            label: "Inventory Thresholds",
            href: "/admin/inventory",
            icon: AlertTriangle,
            allowedRoles: ADMIN_ROLES,
            requiredPermission: "INVENTORY_READ",
          },
          {
            id: "admin-master-data",
            label: "Master Data",
            href: "/admin/master-data",
            icon: Database,
            allowedRoles: ADMIN_ROLES,
          },
        ],
      },
      {
        id: "admin-governance",
        label: "Governance & Oversight",
        defaultOpen: true,
        items: [
          {
            id: "admin-activity",
            label: "Recent Activity",
            href: "/admin/activity",
            icon: Activity,
            allowedRoles: ADMIN_ROLES,
            requiredPermission: "ACTIVITY_READ",
          },
          {
            id: "admin-audit",
            label: "Audit Logs",
            href: "/admin/audit",
            icon: ScrollText,
            allowedRoles: ADMIN_ROLES,
          },
          {
            id: "admin-system-info",
            label: "System Information",
            href: "/admin/system-info",
            icon: Activity,
            allowedRoles: ADMIN_ROLES,
          },
          ALL_WORKSPACES_ITEM,
        ],
      },
    ],
  },
  {
    id: "store",
    role: "STORE_OFFICER",
    title: "IT Receiving",
    description:
      "Record IT hardware and software license intake, verify received items, and manage spare parts stock.",
    href: "/store",
    pathPrefix: "/store",
    groups: [
      workspaceGroup("store", [
        {
          id: "store-overview",
          label: "Dashboard",
          href: "/store",
          icon: LayoutDashboard,
          allowedRoles: STORE_ROLES,
        },
        {
          id: "store-receiving",
          label: "Receiving & Intake",
          href: "/store/receiving",
          icon: PackagePlus,
          allowedRoles: STORE_ROLES,
        },
        {
          id: "store-verification",
          label: "Item Verification",
          href: "/store/verification",
          icon: ClipboardCheck,
          allowedRoles: STORE_ROLES,
        },
        {
          id: "store-spare-parts",
          label: "Spare Parts Stock",
          href: "/store/spare-parts",
          icon: Package,
          allowedRoles: STORE_ROLES,
        },
        {
          id: "store-inventory",
          label: "Accessories & Alerts",
          href: "/store/inventory",
          icon: AlertTriangle,
          allowedRoles: STORE_ROLES,
          requiredPermission: "INVENTORY_READ",
        },
        {
          id: "store-activity",
          label: "Recent Activity",
          href: "/store/activity",
          icon: Activity,
          allowedRoles: STORE_ROLES,
          requiredPermission: "ACTIVITY_READ",
        },
      ]),
    ],
  },
  {
    id: "assets",
    role: "ASSET_OFFICER",
    title: "IT Asset Management",
    description:
      "Qualify and register IT hardware, manage software licenses, assignments, returns, transfers, and disposals.",
    href: "/assets",
    pathPrefix: "/assets",
    groups: [
      workspaceGroup("assets", [
        {
          id: "assets-overview",
          label: "Dashboard",
          href: "/assets",
          icon: LayoutDashboard,
          allowedRoles: ASSET_ROLES,
        },
        {
          id: "assets-registration",
          label: "Qualify & Register",
          href: "/assets/registration",
          icon: FilePlus2,
          allowedRoles: ["ASSET_OFFICER"],
        },
        {
          id: "assets-register",
          label: "Asset Register",
          href: "/assets/register",
          icon: Boxes,
          allowedRoles: ASSET_ROLES,
        },
        {
          id: "assets-assignments",
          label: "Assignments",
          href: "/assets/assignments",
          icon: UserCheck,
          allowedRoles: ASSET_ROLES,
        },
        {
          id: "assets-transfers",
          label: "Transfers",
          href: "/assets/transfers",
          icon: ArrowLeftRight,
          allowedRoles: ASSET_ROLES,
        },
        {
          id: "assets-disposals",
          label: "Disposals",
          href: "/assets/disposals",
          icon: Trash2,
          allowedRoles: ASSET_ROLES,
        },
        {
          id: "assets-software",
          label: "Software & Licenses",
          href: "/assets/software",
          icon: KeyRound,
          allowedRoles: ASSET_ROLES,
          requiredPermission: "SOFTWARE_READ",
        },
        {
          id: "assets-models-locations",
          label: "Models & Locations",
          href: "/assets/models-locations",
          icon: MapPin,
          allowedRoles: ASSET_ROLES,
          requiredPermission: "HARDWARE_MODEL_READ",
        },
        {
          id: "assets-lifecycle-ops",
          label: "Kits & Offboarding",
          href: "/assets/lifecycle-ops",
          icon: PackageCheck,
          allowedRoles: ASSET_ROLES,
          requiredPermission: "KIT_READ",
        },
        {
          id: "assets-inventory",
          label: "Inventory & Alerts",
          href: "/assets/inventory",
          icon: AlertTriangle,
          allowedRoles: ASSET_ROLES,
          requiredPermission: "INVENTORY_READ",
        },
        {
          id: "assets-activity",
          label: "Recent Activity",
          href: "/assets/activity",
          icon: Activity,
          allowedRoles: ASSET_ROLES,
          requiredPermission: "ACTIVITY_READ",
        },
      ]),
    ],
  },
  {
    id: "custodian",
    role: "DEPARTMENT_CUSTODIAN",
    title: "Department Custodian",
    description:
      "Confirm assigned assets, report problems, and submit transfer requests for your department.",
    href: "/custodian",
    pathPrefix: "/custodian",
    groups: [
      workspaceGroup("custodian", [
        {
          id: "custodian-overview",
          label: "Dashboard",
          href: "/custodian",
          icon: LayoutDashboard,
          allowedRoles: CUSTODIAN_ROLES,
        },
        {
          id: "custodian-my-assets",
          label: "My Assigned Assets",
          href: "/custodian/assets",
          icon: Boxes,
          allowedRoles: CUSTODIAN_ROLES,
        },
        {
          id: "custodian-receipts",
          label: "Confirm Receipts",
          href: "/custodian/receipts",
          icon: ClipboardCheck,
          allowedRoles: CUSTODIAN_ROLES,
        },
        {
          id: "custodian-requests",
          label: "Requests & Returns",
          href: "/custodian/requests",
          icon: FilePlus2,
          allowedRoles: CUSTODIAN_ROLES,
        },
        {
          id: "custodian-software",
          label: "My Software Seats",
          href: "/custodian/software",
          icon: KeyRound,
          allowedRoles: CUSTODIAN_ROLES,
          requiredPermission: "SOFTWARE_READ",
        },
        {
          id: "custodian-summary",
          label: "Asset Summary & Return Checklist",
          href: "/custodian/summary",
          icon: UserCheck,
          allowedRoles: CUSTODIAN_ROLES,
          requiredPermission: "OFFBOARDING_READ",
        },
        {
          id: "custodian-activity",
          label: "Recent Activity",
          href: "/custodian/activity",
          icon: Activity,
          allowedRoles: CUSTODIAN_ROLES,
          requiredPermission: "ACTIVITY_READ",
        },
      ]),
    ],
  },
  {
    id: "maintenance",
    role: "WORKSHOP_TECHNICIAN",
    title: "IT Support & Maintenance",
    description:
      "Internal IT support work orders: inspections, diagnoses, repairs, software installations, and completion.",
    href: "/maintenance",
    pathPrefix: "/maintenance",
    groups: [
      workspaceGroup("maintenance", [
        {
          id: "maintenance-overview",
          label: "Dashboard",
          href: "/maintenance",
          icon: LayoutDashboard,
          allowedRoles: MAINTENANCE_ROLES,
        },
        {
          id: "maintenance-orders",
          label: "Requests & Work Orders",
          href: "/maintenance/orders",
          icon: Wrench,
          allowedRoles: MAINTENANCE_ROLES,
        },
        {
          id: "maintenance-spare-parts",
          label: "Spare Parts & Materials",
          href: "/maintenance/spare-parts",
          icon: Package,
          allowedRoles: MAINTENANCE_ROLES,
        },
        {
          id: "maintenance-software",
          label: "Software Installations",
          href: "/maintenance/software",
          icon: KeyRound,
          allowedRoles: MAINTENANCE_ROLES,
          requiredPermission: "SOFTWARE_READ",
        },
        {
          id: "maintenance-activity",
          label: "Recent Activity",
          href: "/maintenance/activity",
          icon: Activity,
          allowedRoles: MAINTENANCE_ROLES,
          requiredPermission: "ACTIVITY_READ",
        },
      ]),
    ],
  },
  {
    id: "manager",
    role: "AUTHORIZED_MANAGER",
    title: "IT Approvals",
    description:
      "Review and decide pending IT transfers, disposals, major repairs, and software license renewal requests.",
    href: "/manager",
    pathPrefix: "/manager",
    groups: [
      workspaceGroup("manager", [
        {
          id: "manager-overview",
          label: "Dashboard",
          href: "/manager",
          icon: LayoutDashboard,
          allowedRoles: MANAGER_ROLES,
        },
        {
          id: "manager-transfers",
          label: "Transfer Approvals",
          href: "/manager/transfers",
          icon: ArrowLeftRight,
          allowedRoles: MANAGER_ROLES,
        },
        {
          id: "manager-disposals",
          label: "Disposal Approvals",
          href: "/manager/disposals",
          icon: Trash2,
          allowedRoles: MANAGER_ROLES,
        },
        {
          id: "manager-maintenance",
          label: "Maintenance Approvals",
          href: "/manager/maintenance",
          icon: CheckSquare,
          allowedRoles: MANAGER_ROLES,
        },
        {
          id: "manager-licenses",
          label: "License Renewals",
          href: "/manager/licenses",
          icon: KeyRound,
          allowedRoles: MANAGER_ROLES,
          requiredPermission: "SOFTWARE_RENEWAL_APPROVE",
        },
        {
          id: "manager-offboarding",
          label: "Offboarding Exceptions",
          href: "/manager/offboarding",
          icon: ClipboardCheck,
          allowedRoles: MANAGER_ROLES,
          requiredPermission: "OFFBOARDING_EXCEPTION_APPROVE",
        },
        {
          id: "manager-activity",
          label: "Recent Activity",
          href: "/manager/activity",
          icon: Activity,
          allowedRoles: MANAGER_ROLES,
          requiredPermission: "ACTIVITY_READ",
        },
      ]),
    ],
  },
  {
    id: "auditor",
    role: "AUDITOR",
    title: "IT Audit & Oversight",
    description:
      "Read-only IT hardware register, software license utilization, lifecycle histories, reports, and audit trail review.",
    href: "/auditor",
    pathPrefix: "/auditor",
    groups: [
      workspaceGroup("auditor", [
        {
          id: "auditor-overview",
          label: "Dashboard",
          href: "/auditor",
          icon: LayoutDashboard,
          allowedRoles: AUDITOR_ROLES,
        },
        {
          id: "auditor-assets",
          label: "Asset Register",
          href: "/auditor/assets",
          icon: Boxes,
          allowedRoles: AUDITOR_ROLES,
        },
        {
          id: "auditor-histories",
          label: "Operational Histories",
          href: "/auditor/histories",
          icon: History,
          allowedRoles: AUDITOR_ROLES,
        },
        {
          id: "auditor-reports",
          label: "Reports & Audit Logs",
          href: "/auditor/reports",
          icon: FileSearch,
          allowedRoles: AUDITOR_ROLES,
        },
        {
          id: "auditor-software",
          label: "Software & Licenses",
          href: "/auditor/software",
          icon: KeyRound,
          allowedRoles: AUDITOR_ROLES,
          requiredPermission: "SOFTWARE_READ",
        },
        {
          id: "auditor-operations",
          label: "Operations & Activity",
          href: "/auditor/operations",
          icon: Activity,
          allowedRoles: AUDITOR_ROLES,
          requiredPermission: "ACTIVITY_READ",
        },
      ]),
    ],
  },
];

/**
 * Resolves the workspace that owns a pathname using longest-prefix matching.
 * Returns `null` for non-workspace routes (e.g. `/workspaces`, `/login`).
 */
export function getWorkspaceForPath(
  pathname: string,
): WorkspaceNavigation | null {
  let match: WorkspaceNavigation | null = null;
  for (const workspace of WORKSPACE_NAVIGATIONS) {
    if (
      pathname === workspace.pathPrefix ||
      pathname.startsWith(`${workspace.pathPrefix}/`)
    ) {
      if (!match || workspace.pathPrefix.length > match.pathPrefix.length) {
        match = workspace;
      }
    }
  }
  return match;
}

function filterNavGroupsForRoles(
  groups: readonly NavGroupConfig[],
  roles: readonly ApplicationRole[],
): NavGroupConfig[] {
  return groups
    .map((group) => ({
      ...group,
      items: group.items
        .filter((item) => {
          if (!hasAnyRole(roles, item.allowedRoles)) {
            return false;
          }
          if (
            item.requiredPermission &&
            !hasPermission(roles, item.requiredPermission)
          ) {
            return false;
          }
          return true;
        })
        .map((item) => ({
          ...item,
          children: item.children?.filter((child) => {
            if (child.allowedRoles && !hasAnyRole(roles, child.allowedRoles)) {
              return false;
            }
            if (
              child.requiredPermission &&
              !hasPermission(roles, child.requiredPermission)
            ) {
              return false;
            }
            return true;
          }),
        })),
    }))
    .filter((group) => group.items.length > 0);
}

/**
 * Returns the sidebar navigation for the workspace that owns `pathname`,
 * filtered to items the given roles may open. Returns `[]` for routes that do
 * not belong to any workspace or when the user holds no recognized role.
 */
export function getNavigationForPath(
  pathname: string,
  roles: readonly ApplicationRole[],
): NavGroupConfig[] {
  if (roles.length === 0) {
    return [];
  }
  const workspace = getWorkspaceForPath(pathname);
  if (!workspace) {
    return [];
  }
  return filterNavGroupsForRoles(workspace.groups, roles);
}

export function getRouteBreadcrumbLabel(pathname: string): string {
  if (pathname === "/workspaces") {
    return "Module Launcher";
  }

  const workspace = getWorkspaceForPath(pathname);
  if (!workspace) {
    return "Dashboard";
  }

  if (pathname === `${workspace.href}/profile`) {
    return `${workspace.title} / My Profile`;
  }

  const allItems = workspace.groups.flatMap((group) => group.items);

  // Prefer an exact page match before falling back to prefix matching so a
  // dashboard item at the workspace root does not shadow deeper pages.
  const exactItem = allItems.find((item) => item.href === pathname);
  if (exactItem) {
    return exactItem.href === workspace.href
      ? workspace.title
      : `${workspace.title} / ${exactItem.label}`;
  }

  for (const item of allItems) {
    if (item.children) {
      const exactChild = item.children.find(
        (child) => child.href === pathname && child.href !== item.href,
      );
      if (exactChild) {
        return `${workspace.title} / ${item.label} / ${exactChild.label}`;
      }
    }
    if (pathname.startsWith(`${item.href}/`)) {
      return `${workspace.title} / ${item.label}`;
    }
  }
  return workspace.title;
}
