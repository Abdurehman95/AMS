import { NextResponse, type NextRequest } from "next/server";
import {
  handleKeycloakAdminError,
  requireSystemAdminApi,
} from "@/app/api/admin/keycloak/guard";
import { deleteKeycloakRealmRole } from "@/services/keycloak-admin/client";

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ roleName: string }> },
) {
  const auth = await requireSystemAdminApi(request);
  if (auth instanceof NextResponse) {
    return auth;
  }

  try {
    const { roleName } = await context.params;
    await deleteKeycloakRealmRole(roleName);
    return NextResponse.json({ deleted: true });
  } catch (error) {
    return handleKeycloakAdminError(error);
  }
}

