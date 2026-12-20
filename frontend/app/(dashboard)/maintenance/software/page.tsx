import { TechnicianInstallationsWorkspace } from "@/features/software/technician-installations-workspace";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function MaintenanceSoftwarePage() {
  await requireAuthorizedRoles(
    ["WORKSHOP_TECHNICIAN", "ASSET_OFFICER", "SYSTEM_ADMIN"],
    "/maintenance/software",
  );

  return (
    <PageContainer>
      <PageHeader
        title="Hardware Software Installations"
        badge="WORKSHOP_TECHNICIAN"
        description="Track software installed or removed during IT servicing and flag unlinked commercial software for license review."
      />
      <TechnicianInstallationsWorkspace />
    </PageContainer>
  );
}

