import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { TransfersWorkspace } from "@/features/asset-transfer/transfers-workspace";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer } from "@/shared/layouts";

export default async function AssetTransfersPage() {
  await requireAuthorizedRoles(
    ["ASSET_OFFICER", "SYSTEM_ADMIN"],
    "/assets/transfers",
  );

  return (
    <PageContainer>
      <div className="space-y-1">
        <div className="flex items-center gap-2.5">
          <Link
            href="/assets"
            aria-label="Back to dashboard"
            className="inline-flex size-8 items-center justify-center rounded-full text-[#04264A] transition-colors hover:bg-[#EEF5FC] dark:text-foreground dark:hover:bg-muted"
          >
            <ArrowLeft className="size-5" aria-hidden="true" />
          </Link>
          <h1 className="text-2xl font-bold tracking-tight text-[#04264A] dark:text-foreground">
            Asset Transfer
          </h1>
        </div>
        <p className="pl-10.5 text-sm text-muted-foreground">
          Submit departmental transfer and process manager-approved transfer for
          custodian receipt
        </p>
      </div>
      <TransfersWorkspace />
    </PageContainer>
  );
}
