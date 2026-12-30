import type { ApplicationRole } from "@/shared/constants/roles";

export type AuthErrorCode =
  | "SessionExpired"
  | "RefreshAccessTokenError"
  | "AccessDenied"
  | "InvalidCredentials"
  | "AccountSetupRequired"
  | "AccountTemporarilyLocked"
  | "CredentialsSignin"
  | "OAuthSignin"
  | "OAuthCallbackError"
  | "CallbackRouteError"
  | "Configuration"
  | "NoAssignedRole"
  | "KeycloakUnavailable"
  | "InvalidRedirect"
  | "Default";

export interface AuthenticatedUser {
  id: string;
  name: string | null;
  username: string | null;
  email: string | null;
  roles: readonly ApplicationRole[];
  assignedRoles?: readonly string[];
  permissions?: readonly string[];
}

export interface AppSession {
  user: AuthenticatedUser;
  expires: string;
  error?: "RefreshAccessTokenError";
}

export type LoginLocale = "en" | "am";

