import { notFound } from "next/navigation";
import { AssetDetailView } from "@/features/asset-management/components/asset-detail-view";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function CustodianAssetDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAuthorizedRoles(["DEPARTMENT_CUSTODIAN"], "/custodian/assets");
  const { id } = await params;
  const assetId = Number.parseInt(id, 10);
  if (!Number.isFinite(assetId) || assetId <= 0) {
    notFound();
  }

  return (
    <PageContainer>
      <PageHeader
        title={`Custody Asset #${assetId}`}
        badge="DEPARTMENT_CUSTODIAN"
        description="Inspect details, downloadable documents, condition updates, and maintenance history for your assigned asset."
      />
      <AssetDetailView
        assetId={assetId}
        mode="custodian"
        backHref="/custodian/assets"
      />
    </PageContainer>
  );
}
