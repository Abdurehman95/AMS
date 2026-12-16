import { notFound } from "next/navigation";
import { AssetDetailView } from "@/features/asset-management/components/asset-detail-view";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function AuditorAssetDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAuthorizedRoles(
    ["AUDITOR", "AUTHORIZED_MANAGER", "ASSET_OFFICER", "SYSTEM_ADMIN"],
    "/auditor/assets",
  );
  const { id } = await params;
  const assetId = Number.parseInt(id, 10);
  if (!Number.isFinite(assetId) || assetId <= 0) {
    notFound();
  }

  return (
    <PageContainer>
      <PageHeader
        title={`Audit Lifecycle Review · Asset #${assetId}`}
        badge="AUDITOR"
        description="Strictly read-only asset metadata, documents download, condition history, and reporting-service lifecycle audit."
      />
      <AssetDetailView
        assetId={assetId}
        mode="auditor"
        backHref="/auditor/assets"
      />
    </PageContainer>
  );
}
