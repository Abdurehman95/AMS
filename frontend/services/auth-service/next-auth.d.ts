import type { ApplicationRole } from "@/shared/constants/roles";
import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      name: string | null;
      username: string | null;
      email: string | null;
      roles: ApplicationRole[];
      assignedRoles?: string[];
      permissions?: string[];
    } & DefaultSession["user"];
    error?: "RefreshAccessTokenError";
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    sub?: string;
    name?: string | null;
    email?: string | null;
    preferredUsername?: string | null;
    roles?: ApplicationRole[];
    assignedRoles?: string[];
    permissions?: string[];
    accessToken?: string;
    refreshToken?: string;
    idToken?: string;
    expiresAt?: number;
    error?: "RefreshAccessTokenError";
  }
}

