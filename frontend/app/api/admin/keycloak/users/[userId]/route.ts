import { NextResponse, type NextRequest } from "next/server";
import { isSameOriginMutation } from "@/services/auth-service/csrf";
import {
  handleKeycloakAdminError,
  requireSystemAdminApi,
} from "@/app/api/admin/keycloak/guard";
import {
  setKeycloakUserEnabled,
  updateKeycloakActorUser,
} from "@/services/keycloak-admin/client";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ userId: string }> },
) {
  if (!isSameOriginMutation(request)) {
    return NextResponse.json(
      { detail: "Cross-origin state-changing request was blocked." },
      { status: 403 },
    );
  }
  const auth = await requireSystemAdminApi(request);
  if (auth instanceof NextResponse) {
    return auth;
  }

  try {
    const { userId } = await context.params;
    const body = (await request.json()) as {
      enabled?: boolean;
      firstName?: string;
      lastName?: string;
      email?: string;
    };

    const hasProfileFields =
      body.firstName !== undefined ||
      body.lastName !== undefined ||
      body.email !== undefined;

    if (!hasProfileFields && typeof body.enabled !== "boolean") {
      return NextResponse.json(
        {
          detail:
            "At least one updatable field (`enabled`, `firstName`, `lastName`, `email`) is required.",
        },
        { status: 400 },
      );
    }

    const updated = hasProfileFields
      ? await updateKeycloakActorUser(userId, body)
      : await setKeycloakUserEnabled(userId, body.enabled as boolean);
    return NextResponse.json({ user: updated });
  } catch (error) {
    return handleKeycloakAdminError(error);
  }
}

