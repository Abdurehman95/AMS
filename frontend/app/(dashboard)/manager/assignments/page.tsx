import { AssignmentExceptionsWorkspace } from "@/features/approvals/assignment-exceptions-workspace";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function ManagerAssignmentExceptionsPage() {
  await requireAuthorizedRoles(
    ["AUTHORIZED_MANAGER", "SYSTEM_ADMIN"],
    "/manager/assignments",
  );

  return (
    <PageContainer>
      <PageHeader
        title="Assignment Exceptions"
        badge="AUTHORIZED_MANAGER"
        description="Approve or reject requests to assign additional restricted assets beyond default category limits."
      />
      <AssignmentExceptionsWorkspace />
    </PageContainer>
  );
}

