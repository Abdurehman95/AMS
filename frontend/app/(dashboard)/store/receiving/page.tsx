import { ReceivingWorkspace } from "@/features/receiving/receiving-workspace";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function StoreReceivingPage() {
  await requireAuthorizedRoles(
    ["STORE_OFFICER", "SYSTEM_ADMIN"],
    "/store/receiving",
  );

  return (
    <PageContainer>
      <PageHeader
        title="Store Receiving & Intake"
        badge="STORE_OFFICER"
        description="Record incoming purchase and donation receipts and manage received item lines before verification."
      />
      <ReceivingWorkspace />
    </PageContainer>
  );
}
