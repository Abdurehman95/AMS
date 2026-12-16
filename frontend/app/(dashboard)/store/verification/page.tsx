import { VerificationQueue } from "@/features/receiving/verification-queue";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function StoreVerificationPage() {
  await requireAuthorizedRoles(
    ["STORE_OFFICER", "SYSTEM_ADMIN"],
    "/store/verification",
  );

  return (
    <PageContainer>
      <PageHeader
        title="Received Item Verification Queue"
        badge="STORE_OFFICER"
        description="Verify or reject received store items prior to Asset Officer qualification."
      />
      <VerificationQueue />
    </PageContainer>
  );
}
