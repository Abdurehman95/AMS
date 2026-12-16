import { NextResponse, type NextRequest } from "next/server";
import {
  handleKeycloakAdminError,
  requireSystemAdminApi,
} from "@/app/api/admin/keycloak/guard";
import { setKeycloakUserEnabled } from "@/services/keycloak-admin/client";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ userId: string }> },
) {
  const auth = await requireSystemAdminApi(request);
  if (auth instanceof NextResponse) {
    return auth;
  }

  try {
    const { userId } = await context.params;
    const body = (await request.json()) as { enabled?: boolean };
    if (typeof body.enabled !== "boolean") {
      return NextResponse.json(
        { detail: "Boolean `enabled` field is required." },
        { status: 400 },
      );
    }

    const updated = await setKeycloakUserEnabled(userId, body.enabled);
    return NextResponse.json({ user: updated });
  } catch (error) {
    return handleKeycloakAdminError(error);
  }
}

