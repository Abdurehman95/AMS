import { NextResponse, type NextRequest } from "next/server";
import {
  handleKeycloakAdminError,
  requireSystemAdminApi,
} from "@/app/api/admin/keycloak/guard";
import { updateKeycloakUserRoles } from "@/services/keycloak-admin/client";
import type { ApplicationRole } from "@/shared/constants/roles";

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ userId: string }> },
) {
  const auth = await requireSystemAdminApi(request);
  if (auth instanceof NextResponse) {
    return auth;
  }

  try {
    const { userId } = await context.params;
    const body = (await request.json()) as { roles?: ApplicationRole[] };
    if (!Array.isArray(body.roles)) {
      return NextResponse.json(
        { detail: "`roles` array is required." },
        { status: 400 },
      );
    }

    const updated = await updateKeycloakUserRoles(userId, body.roles);
    return NextResponse.json({ user: updated });
  } catch (error) {
    return handleKeycloakAdminError(error);
  }
}

