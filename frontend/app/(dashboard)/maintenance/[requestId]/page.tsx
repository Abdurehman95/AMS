import { notFound } from "next/navigation";
import { MaintenanceRequestDetail } from "@/features/maintenance-work-orders/maintenance-request-detail";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function MaintenanceOrderDetailPage({
  params,
}: {
  params: Promise<{ requestId: string }>;
}) {
  await requireAuthorizedRoles(
    ["WORKSHOP_TECHNICIAN", "ASSET_OFFICER", "SYSTEM_ADMIN"],
    "/maintenance",
  );
  const { requestId } = await params;
  const parsed = Number.parseInt(requestId, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    notFound();
  }

  return (
    <PageContainer>
      <PageHeader
        title={`Workshop Order #${parsed}`}
        badge="WORKSHOP_TECHNICIAN"
        description="Step-by-step internal inspection, diagnosis, major repair approval, work log, and spare part consumption."
      />
      <MaintenanceRequestDetail requestId={parsed} />
    </PageContainer>
  );
}
