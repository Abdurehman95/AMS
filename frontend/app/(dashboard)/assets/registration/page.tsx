import { RegistrationWorkspace } from "@/features/asset-registration/registration-workspace";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function AssetRegistrationPage() {
  await requireAuthorizedRoles(["ASSET_OFFICER"], "/assets/registration");

  return (
    <PageContainer>
      <PageHeader
        title="Item Qualification & Asset Registration"
        badge="ASSET_OFFICER"
        description="Qualify verified store items and register qualified FIXED_ASSET entries into the Asset Register."
      />
      <RegistrationWorkspace />
    </PageContainer>
  );
}
