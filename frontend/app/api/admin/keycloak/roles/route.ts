import { NextResponse, type NextRequest } from "next/server";
import { isSameOriginMutation } from "@/services/auth-service/csrf";
import {
  handleKeycloakAdminError,
  requireSystemAdminApi,
} from "@/app/api/admin/keycloak/guard";
import { ensureKeycloakRealmRole } from "@/services/keycloak-admin/client";

export async function POST(request: NextRequest) {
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
    const body = (await request.json()) as {
      name?: string;
      description?: string;
    };
    if (!body.name || !body.name.trim()) {
      return NextResponse.json(
        { detail: "Role `name` is required." },
        { status: 400 },
      );
    }

    await ensureKeycloakRealmRole(body.name, body.description);
    return NextResponse.json({ synced: true }, { status: 201 });
  } catch (error) {
    return handleKeycloakAdminError(error);
  }
}

