"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmployeeSummaryOffboardingWorkspace } from "@/features/itam-ops/employee-summary-offboarding-workspace";
import { HardwareModelsWorkspace } from "@/features/itam-ops/hardware-models-workspace";
import { InventoryAlertsWorkspace } from "@/features/itam-ops/inventory-alerts-workspace";
import { LocationsWorkspace } from "@/features/itam-ops/locations-workspace";
import { OnboardingKitsWorkspace } from "@/features/itam-ops/onboarding-kits-workspace";
import { RecentActivityWorkspace } from "@/features/itam-ops/recent-activity-workspace";

export function AssetModelsLocationsView() {
  return (
    <Tabs defaultValue="models" className="space-y-4">
      <TabsList>
        <TabsTrigger value="models">Hardware Models</TabsTrigger>
        <TabsTrigger value="locations">Locations & Movements</TabsTrigger>
      </TabsList>
      <TabsContent value="models">
        <HardwareModelsWorkspace />
      </TabsContent>
      <TabsContent value="locations">
        <LocationsWorkspace />
      </TabsContent>
    </Tabs>
  );
}

export function AssetLifecycleOpsView() {
  return (
    <Tabs defaultValue="kits" className="space-y-4">
      <TabsList>
        <TabsTrigger value="kits">Onboarding Kits</TabsTrigger>
        <TabsTrigger value="summary-offboarding">
          Employee Summaries & Offboarding Returns
        </TabsTrigger>
      </TabsList>
      <TabsContent value="kits">
        <OnboardingKitsWorkspace />
      </TabsContent>
      <TabsContent value="summary-offboarding">
        <EmployeeSummaryOffboardingWorkspace
          mode="officer"
          defaultTab="summary"
        />
      </TabsContent>
    </Tabs>
  );
}

export function CustodianSummaryView() {
  return (
    <div className="space-y-8">
      <EmployeeSummaryOffboardingWorkspace
        mode="custodian"
        defaultTab="summary"
      />
      <OnboardingKitsWorkspace custodianOnly />
    </div>
  );
}

export function AuditorOperationsView() {
  return (
    <Tabs defaultValue="models" className="space-y-4">
      <TabsList className="flex flex-wrap">
        <TabsTrigger value="models">Hardware Models</TabsTrigger>
        <TabsTrigger value="locations">Locations</TabsTrigger>
        <TabsTrigger value="kits">Onboarding Kits</TabsTrigger>
        <TabsTrigger value="summary-offboarding">
          Summaries & Offboarding
        </TabsTrigger>
        <TabsTrigger value="inventory">Inventory Alerts</TabsTrigger>
        <TabsTrigger value="activity">Recent Activity</TabsTrigger>
      </TabsList>
      <TabsContent value="models">
        <HardwareModelsWorkspace readOnly />
      </TabsContent>
      <TabsContent value="locations">
        <LocationsWorkspace readOnly />
      </TabsContent>
      <TabsContent value="kits">
        <OnboardingKitsWorkspace readOnly />
      </TabsContent>
      <TabsContent value="summary-offboarding">
        <EmployeeSummaryOffboardingWorkspace
          mode="auditor"
          defaultTab="summary"
        />
      </TabsContent>
      <TabsContent value="inventory">
        <InventoryAlertsWorkspace readOnly />
      </TabsContent>
      <TabsContent value="activity">
        <RecentActivityWorkspace includeMaintenance />
      </TabsContent>
    </Tabs>
  );
}

