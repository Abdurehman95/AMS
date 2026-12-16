import { notFound } from "next/navigation";
import { AssetDetailView } from "@/features/asset-management/components/asset-detail-view";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function AssetDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAuthorizedRoles(
    ["ASSET_OFFICER", "SYSTEM_ADMIN"],
    "/assets",
  );
  const { id } = await params;
  const assetId = Number.parseInt(id, 10);
  if (!Number.isFinite(assetId) || assetId <= 0) {
    notFound();
  }

  return (
    <PageContainer>
      <PageHeader
        title={`Asset Record #${assetId}`}
        badge="ASSET_OFFICER"
        description="Metadata, condition history, supporting documents, assignments, maintenance history, and consolidated lifecycle timeline."
      />
      <AssetDetailView
        assetId={assetId}
        mode="officer"
        backHref="/assets/register"
      />
    </PageContainer>
  );
}
