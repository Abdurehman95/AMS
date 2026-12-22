import { LocationsWorkspace } from "@/features/itam-ops/locations-workspace";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function AdminLocationsPage() {
  await requireAuthorizedRoles(["SYSTEM_ADMIN"], "/admin/locations");

  return (
    <PageContainer>
      <PageHeader
        title="Locations Master Data & History"
        badge="SYSTEM_ADMIN"
        description="Maintain physical campuses, buildings, rooms, and stores separately from organizational departments."
      />
      <LocationsWorkspace />
    </PageContainer>
  );
}

