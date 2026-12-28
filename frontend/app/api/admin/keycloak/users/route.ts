import { NextResponse, type NextRequest } from "next/server";
import { isSameOriginMutation } from "@/services/auth-service/csrf";
import {
  handleKeycloakAdminError,
  requireSystemAdminApi,
} from "@/app/api/admin/keycloak/guard";
import {
  createKeycloakActorUser,
  listKeycloakActorUsers,
} from "@/services/keycloak-admin/client";

export async function GET(request: NextRequest) {
  const auth = await requireSystemAdminApi(request);
  if (auth instanceof NextResponse) {
    return auth;
  }

  try {
    const search = request.nextUrl.searchParams.get("search") ?? undefined;
    const users = await listKeycloakActorUsers(search);
    return NextResponse.json({ users });
  } catch (error) {
    return handleKeycloakAdminError(error);
  }
}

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
      username?: string;
      firstName?: string;
      lastName?: string;
      email?: string;
      password?: string;
      enabled?: boolean;
      roles?: string[];
    };

    const created = await createKeycloakActorUser({
      username: body.username ?? "",
      firstName: body.firstName,
      lastName: body.lastName,
      email: body.email,
      password: body.password ?? "",
      enabled: body.enabled ?? true,
      roles: Array.isArray(body.roles) ? body.roles : [],
    });

    return NextResponse.json({ user: created }, { status: 201 });
  } catch (error) {
    return handleKeycloakAdminError(error);
  }
}

