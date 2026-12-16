import { NextResponse, type NextRequest } from "next/server";
import {
  handleKeycloakAdminError,
  requireSystemAdminApi,
} from "@/app/api/admin/keycloak/guard";
import {
  createKeycloakActorUser,
  listKeycloakActorUsers,
} from "@/services/keycloak-admin/client";
import type { ApplicationRole } from "@/shared/constants/roles";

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
      roles?: ApplicationRole[];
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

