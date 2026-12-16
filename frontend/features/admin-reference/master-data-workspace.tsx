"use client";

import Link from "next/link";
import { Building2, Cog, Database, ListChecks, Tags } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SparePartsManager } from "@/features/receiving/spare-parts-manager";
import { FeedbackBanner } from "@/shared/components/feedback/feedback-banner";
import {
  useCategoriesQuery,
  useDepartmentsQuery,
} from "@/shared/hooks/use-dashboard-queries";
import { StatusBadge } from "@/shared/components/data-display/status-badge";

const DOMAIN_ENUM_REFERENCE: ReadonlyArray<{
  name: string;
  service: string;
  values: readonly string[];
}> = [
  {
    name: "AssetStatus",
    service: "asset-service",
    values: [
      "REGISTERED",
      "AVAILABLE",
      "ASSIGNED",
      "UNDER_MAINTENANCE",
      "UNAVAILABLE",
      "PENDING_DISPOSAL",
      "DISPOSED",
    ],
  },
  {
    name: "AssetCondition",
    service: "asset-service",
    values: ["NEW", "GOOD", "FAIR", "POOR", "DAMAGED"],
  },
  {
    name: "ReceivingType / QualificationStatus",
    service: "asset-service",
    values: ["PURCHASE", "DONATION", "FIXED_ASSET", "INVENTORY_ITEM", "REJECTED"],
  },
  {
    name: "MaintenancePriority",
    service: "maintenance-service",
    values: ["LOW", "MEDIUM", "HIGH", "CRITICAL"],
  },
  {
    name: "MaintenanceStatus",
    service: "maintenance-service",
    values: [
      "REQUESTED",
      "ASSIGNED",
      "INSPECTED",
      "DIAGNOSED",
      "PENDING_APPROVAL",
      "APPROVED",
      "APPROVAL_REJECTED",
      "IN_PROGRESS",
      "COMPLETED",
      "CANCELLED",
    ],
  },
  {
    name: "TransferStatus / DisposalRequestStatus",
    service: "asset-service",
    values: [
      "DRAFT",
      "PENDING_APPROVAL",
      "APPROVED",
      "REJECTED",
      "PROCESSED",
      "RECEIVED",
      "COMPLETED",
      "CANCELLED",
    ],
  },
];

export function MasterDataWorkspace() {
  const departmentsQuery = useDepartmentsQuery({ page: 0, size: 100 });
  const categoriesQuery = useCategoriesQuery({ page: 0, size: 100 });

  const departments = departmentsQuery.data?.content ?? [];
  const categories = categoriesQuery.data?.content ?? [];

  return (
    <div className="space-y-6">
      <FeedbackBanner
        tone="info"
        title="Backend Master Data Scope"
        description="Asset-ERP persists three configurable master-data catalogs: Departments (/api/v1/departments), Asset Classifications (/api/v1/asset-categories), and Workshop Spare Parts (/api/v1/maintenance/spare-parts). System statuses and workflow enums below are fixed backend contracts."
      />

      <Tabs defaultValue="spare-parts" className="space-y-4">
        <TabsList>
          <TabsTrigger value="spare-parts" className="gap-1.5">
            <Cog className="size-4" aria-hidden="true" />
            <span>Spare Parts Catalog</span>
          </TabsTrigger>
          <TabsTrigger value="departments" className="gap-1.5">
            <Building2 className="size-4" aria-hidden="true" />
            <span>Departments ({departments.length})</span>
          </TabsTrigger>
          <TabsTrigger value="categories" className="gap-1.5">
            <Tags className="size-4" aria-hidden="true" />
            <span>Classifications ({categories.length})</span>
          </TabsTrigger>
          <TabsTrigger value="enums" className="gap-1.5">
            <ListChecks className="size-4" aria-hidden="true" />
            <span>Domain Enums (Read-Only)</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="spare-parts">
          <SparePartsManager />
        </TabsContent>

        <TabsContent value="departments">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base">
                  Active & Inactive Departments Reference
                </CardTitle>
                <CardDescription>
                  Create, edit, and deactivate records on the Departments page.
                </CardDescription>
              </div>
              <Link
                href="/admin/departments"
                className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
              >
                Manage Departments
              </Link>
            </CardHeader>
            <CardContent className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {departments.map((d) => (
                <div
                  key={d.id}
                  className="flex items-center justify-between gap-2 rounded-lg border p-3 text-xs"
                >
                  <div>
                    <p className="font-mono font-semibold">{d.code}</p>
                    <p className="text-muted-foreground">{d.name}</p>
                  </div>
                  <StatusBadge
                    label={d.active ? "ACTIVE" : "INACTIVE"}
                    tone={d.active ? "success" : "neutral"}
                  />
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="categories">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base">
                  Asset Classifications Reference
                </CardTitle>
                <CardDescription>
                  Create, edit, and deactivate records on the Asset Classifications page.
                </CardDescription>
              </div>
              <Link
                href="/admin/classifications"
                className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
              >
                Manage Classifications
              </Link>
            </CardHeader>
            <CardContent className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {categories.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-2 rounded-lg border p-3 text-xs"
                >
                  <div>
                    <p className="font-mono font-semibold">{c.code}</p>
                    <p className="text-muted-foreground">{c.name}</p>
                  </div>
                  <StatusBadge
                    label={c.active ? "ACTIVE" : "INACTIVE"}
                    tone={c.active ? "success" : "neutral"}
                  />
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="enums">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Database className="size-4 text-primary" aria-hidden="true" />
                <span>Backend Domain Lookup Constants (Read-Only)</span>
              </CardTitle>
              <CardDescription>
                Authoritative enum constants enforced by Java domain entities; not editable lookup tables.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2">
              {DOMAIN_ENUM_REFERENCE.map((item) => (
                <div key={item.name} className="rounded-lg border p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold">{item.name}</p>
                    <Badge variant="outline" className="font-mono text-[10px]">
                      {item.service}
                    </Badge>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {item.values.map((val) => (
                      <Badge key={val} variant="secondary" className="font-mono text-[10px]">
                        {val}
                      </Badge>
                    ))}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
