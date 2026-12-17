import { AdminDashboard } from "@/features/dashboards/admin/admin-dashboard";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function AdminDashboardPage() {
  const session = await requireAuthorizedRoles(["SYSTEM_ADMIN"], "/admin");
  const displayName =
    session.user.name ?? session.user.username ?? "System Administrator";
  const currentDateLabel = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(new Date());

  return (
    <PageContainer>
      <PageHeader
        title="System Administration Dashboard"
        badge="SYSTEM_ADMIN"
        breadcrumbs={[
          { label: "Asset-ERP", href: "/" },
          { label: "System Administration" },
        ]}
        description={`Welcome back, ${displayName}! Here's what's happening across your organization today (${currentDateLabel}).`}
      />
      <AdminDashboard currentDateLabel={currentDateLabel} />
    </PageContainer>
  );
}
