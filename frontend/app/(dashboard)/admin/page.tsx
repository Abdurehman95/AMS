import { PlaceholderPageShell } from "@/shared/components/PlaceholderPageShell";

export default function AdminDashboardPage() {
  return (
    <PlaceholderPageShell
      title="System Administration Workspace"
      role="SYSTEM_ADMIN"
      route="/admin"
      description="System configuration, departments, asset categories, spare parts catalog, and audit oversight."
    />
  );
}

