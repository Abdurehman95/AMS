import { AssetModelsLocationsView } from "@/features/itam-ops/itam-ops-tabs";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function AssetModelsLocationsPage() {
  await requireAuthorizedRoles(
    ["ASSET_OFFICER", "SYSTEM_ADMIN"],
    "/assets/models-locations",
  );

  return (
    <PageContainer>
      <PageHeader
        title="Hardware Models & Physical Locations"
        badge="ASSET_OFFICER"
        description="Maintain reusable hardware model templates, register physical locations, and record asset location movements."
      />
      <AssetModelsLocationsView />
    </PageContainer>
  );
}

