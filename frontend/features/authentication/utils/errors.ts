import type {
  AuthErrorCode,
  LoginLocale,
} from "@/features/authentication/types/auth.types";

export interface AuthErrorMessage {
  code: AuthErrorCode;
  title: string;
  description: string;
}

const MESSAGES_EN: Record<AuthErrorCode, Omit<AuthErrorMessage, "code">> = {
  SessionExpired: {
    title: "Session expired",
    description:
      "Your Keycloak session has expired or could not be renewed. Please sign in again.",
  },
  RefreshAccessTokenError: {
    title: "Session renewal failed",
    description:
      "Your access token could not be refreshed. Sign in with Keycloak to continue.",
  },
  AccessDenied: {
    title: "Authentication cancelled or denied",
    description:
      "Sign-in was cancelled or Keycloak declined access for your account.",
  },
  InvalidCredentials: {
    title: "Invalid username or password",
    description:
      "The username or password could not be verified. Check your credentials and try again, or use Sign in with Keycloak.",
  },
  AccountSetupRequired: {
    title: "Password update required",
    description:
      "Your account requires a first-login setup step (such as updating your temporary password). Please click Sign in with Keycloak to complete it.",
  },
  AccountTemporarilyLocked: {
    title: "Account temporarily locked",
    description:
      "Too many unsuccessful login attempts have been detected. Please wait before trying again.",
  },
  CredentialsSignin: {
    title: "Invalid username or password",
    description:
      "The username or password could not be verified. Check your credentials and try again.",
  },
  OAuthCallbackError: {
    title: "Invalid authentication callback",
    description:
      "The OIDC callback state, nonce, or PKCE verification could not be validated. Try signing in again.",
  },
  CallbackRouteError: {
    title: "Authentication callback failed",
    description:
      "The response from Keycloak could not be verified. Please retry login.",
  },
  OAuthSignin: {
    title: "Unable to start Keycloak sign-in",
    description:
      "Could not reach the Keycloak authorization endpoint. Verify Keycloak is running and retry.",
  },
  Configuration: {
    title: "Authentication configuration error",
    description:
      "Server authentication settings are incomplete or invalid. Contact your system administrator.",
  },
  NoAssignedRole: {
    title: "No application role assigned",
    description:
      "Your Keycloak account authenticated successfully, but no Assetra role is mapped.",
  },
  KeycloakUnavailable: {
    title: "Keycloak server unavailable",
    description:
      "Unable to communicate with the identity provider right now. Try again shortly.",
  },
  InvalidRedirect: {
    title: "Invalid destination blocked",
    description:
      "The requested return URL was rejected because it pointed outside the application.",
  },
  Default: {
    title: "Authentication failed",
    description:
      "An unexpected error occurred while signing in. Please try again.",
  },
};

const MESSAGES_AM: Record<AuthErrorCode, Omit<AuthErrorMessage, "code">> = {
  SessionExpired: {
    title: "ክፍለ ጊዜዎ አብቅቷል",
    description:
      "የKeycloak መግቢያ ጊዜዎ አብቅቷል ወይም ሊታደስ አልቻለም። እባክዎ እንደገና ይግቡ።",
  },
  RefreshAccessTokenError: {
    title: "ማረጋገጫውን ማደስ አልተቻለም",
    description:
      "የመዳረሻ ቶከንዎን ማደስ አልተቻለም። ለመቀጠል በKeycloak ይግቡ።",
  },
  AccessDenied: {
    title: "መግቢያው ተሰርዟል ወይም ተከልክሏል",
    description:
      "የመግባት ሂደቱ ተሰርዟል ወይም Keycloak መዳረሻውን ከልክሏል።",
  },
  InvalidCredentials: {
    title: "የተሳሳተ የተጠቃሚ ስም ወይም የይለፍ ቃል",
    description:
      "የተጠቃሚ ስምዎ ወይም የይለፍ ቃልዎ ሊረጋገጥ አልቻለም። እባክዎ ትክክለኛነቱን አረጋግጠው እንደገና ይሞክሩ።",
  },
  AccountSetupRequired: {
    title: "የይለፍ ቃል መቀየር ያስፈልጋል",
    description:
      "መለያዎ የመጀመሪያ መግቢያ ማጠናቀቂያ (የይለፍ ቃል መቀየር) ይፈልጋል። እባክዎ «በKeycloak ይግቡ» የሚለውን ይጫኑ።",
  },
  AccountTemporarilyLocked: {
    title: "መለያው ለጊዜው ታግዷል",
    description:
      "በጣም ብዙ ያልተሳኩ የመግቢያ ሙከራዎች ተገኝተዋል። እባክዎ ትንሽ ቆይተው እንደገና ይሞክሩ።",
  },
  CredentialsSignin: {
    title: "የተሳሳተ የተጠቃሚ ስም ወይም የይለፍ ቃል",
    description:
      "የተጠቃሚ ስምዎ ወይም የይለፍ ቃልዎ ሊረጋገጥ አልቻለም። እባክዎ እንደገና ይሞክሩ።",
  },
  OAuthCallbackError: {
    title: "ልክ ያልሆነ የማረጋገጫ ምላሽ",
    description:
      "የOIDC ምላሽ (state/nonce/PKCE) ማረጋገጥ አልተቻለም። እንደገና ይሞክሩ።",
  },
  CallbackRouteError: {
    title: "የማረጋገጫ መመለሻ ስህተት",
    description:
      "ከKeycloak የተላከውን ምላሽ ማረጋገጥ አልተቻለም። እባክዎ እንደገና ይግቡ።",
  },
  OAuthSignin: {
    title: "የKeycloak መግቢያን መጀመር አልተቻለም",
    description:
      "ወደ Keycloak መድረስ አልተቻለም። አገልጋዩ መስራቱን ያረጋግጡና እንደገና ይሞክሩ።",
  },
  Configuration: {
    title: "የማረጋገጫ ቅንብር ስህተት",
    description:
      "የአገልጋዩ የማረጋገጫ ቅንብሮች ሙሉ አይደሉም። የስርዓት አስተዳዳሪዎን ያነጋግሩ።",
  },
  NoAssignedRole: {
    title: "የተመደበ ሚና የለም",
    description:
      "መለያዎ ተረጋግጧል ነገር ግን ምንም የAssetra ሚና አልተሰጠውም።",
  },
  KeycloakUnavailable: {
    title: "Keycloak አገልጋይ አይገኝም",
    description:
      "ከማንነት አገልጋዩ ጋር መገናኘት አልተቻለም። እባክዎ ትንሽ ቆይተው ይሞክሩ።",
  },
  InvalidRedirect: {
    title: "ልክ ያልሆነ መድረሻ ታግዷል",
    description:
      "የተጠየቀው የመመለሻ አድራሻ ከመተግበሪያው ውጭ ስለሆነ ተከልክሏል።",
  },
  Default: {
    title: "መግባት አልተቻለም",
    description: "በመግባት ላይ ያልተጠበቀ ስህተት ተከስቷል። እባክዎ እንደገና ይሞክሩ።",
  },
};

export function resolveAuthError(
  rawError: string | null | undefined,
  locale: LoginLocale = "en",
): AuthErrorMessage | null {
  if (!rawError) {
    return null;
  }

  const normalized = rawError.trim();
  const table = locale === "am" ? MESSAGES_AM : MESSAGES_EN;

  const knownKey = (
    Object.keys(table) as AuthErrorCode[]
  ).find((key) => key.toLowerCase() === normalized.toLowerCase());

  if (knownKey) {
    return {
      code: knownKey,
      ...table[knownKey],
    };
  }

  if (normalized.toLowerCase().includes("callback")) {
    return { code: "OAuthCallbackError", ...table.OAuthCallbackError };
  }

  return {
    code: "Default",
    ...table.Default,
  };
}

