import { HardwareModelsWorkspace } from "@/features/itam-ops/hardware-models-workspace";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function AdminHardwareModelsPage() {
  await requireAuthorizedRoles(["SYSTEM_ADMIN"], "/admin/hardware-models");

  return (
    <PageContainer>
      <PageHeader
        title="Hardware Models Master Data"
        badge="SYSTEM_ADMIN"
        description="Maintain reusable IT hardware model templates referenced during physical asset registration."
      />
      <HardwareModelsWorkspace />
    </PageContainer>
  );
}

