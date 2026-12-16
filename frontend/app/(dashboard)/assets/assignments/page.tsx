import { AssignmentsWorkspace } from "@/features/asset-assignment/assignments-workspace";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function AssetAssignmentsPage() {
  await requireAuthorizedRoles(
    ["ASSET_OFFICER", "SYSTEM_ADMIN"],
    "/assets/assignments",
  );

  return (
    <PageContainer>
      <PageHeader
        title="Asset Custody Assignments"
        badge="ASSET_OFFICER"
        description="Issue assignments to department custodians and end active assignments when returning assets to the pool."
      />
      <AssignmentsWorkspace />
    </PageContainer>
  );
}
