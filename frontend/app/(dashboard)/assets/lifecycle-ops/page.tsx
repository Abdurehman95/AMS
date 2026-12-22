import { AssetLifecycleOpsView } from "@/features/itam-ops/itam-ops-tabs";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function AssetLifecycleOpsPage() {
  await requireAuthorizedRoles(
    ["ASSET_OFFICER", "SYSTEM_ADMIN"],
    "/assets/lifecycle-ops",
  );

  return (
    <PageContainer>
      <PageHeader
        title="Onboarding Kits, Employee Summaries & Offboarding"
        badge="ASSET_OFFICER"
        description="Issue onboarding kits with traceable assignments, inspect consolidated employee holdings, and coordinate offboarding returns."
      />
      <AssetLifecycleOpsView />
    </PageContainer>
  );
}

