import axios, {
  AxiosError,
  type AxiosInstance,
  type InternalAxiosRequestConfig,
} from "axios";
import { sanitizeRedirectPath } from "@/features/authentication/utils/redirect";
import { frontendEnv } from "@/shared/constants/env";
import type { ApiErrorCode, ProblemDetail } from "@/services/types/api.types";

export class ApiClientError extends Error {
  readonly status: number;
  readonly errorCode: ApiErrorCode | string;
  readonly correlationId?: string;
  readonly fieldErrors?: Record<string, string>;

  constructor(problem: ProblemDetail, fallbackMessage = "Request failed") {
    super(problem.detail ?? problem.title ?? fallbackMessage);
    this.name = "ApiClientError";
    this.status = problem.status;
    this.errorCode = problem.errorCode ?? "INTERNAL_ERROR";
    this.correlationId = problem.correlationId;
    this.fieldErrors = problem.fieldErrors;
  }
}

type TokenProvider = () => string | null | Promise<string | null>;
type UnauthorizedHandler = () => void;

let accessTokenProvider: TokenProvider | null = null;
let unauthorizedRedirectDispatched = false;

const defaultBrowserUnauthorizedHandler: UnauthorizedHandler = () => {
  if (typeof window === "undefined") {
    return;
  }

  const pathname = window.location.pathname;
  if (pathname === "/login" || unauthorizedRedirectDispatched) {
    return;
  }

  unauthorizedRedirectDispatched = true;
  const safeCallback = sanitizeRedirectPath(
    `${window.location.pathname}${window.location.search}`,
    "/",
  );
  const loginPath = `/login?error=SessionExpired&callbackUrl=${encodeURIComponent(safeCallback)}`;
  window.location.assign(new URL(loginPath, window.location.origin).toString());
};

let unauthorizedHandler: UnauthorizedHandler = defaultBrowserUnauthorizedHandler;

export function registerAccessTokenProvider(provider: TokenProvider | null): void {
  accessTokenProvider = provider;
}

export function registerUnauthorizedHandler(
  handler: UnauthorizedHandler | null,
): void {
  unauthorizedHandler = handler ?? defaultBrowserUnauthorizedHandler;
}

export function resetUnauthorizedRedirectState(): void {
  unauthorizedRedirectDispatched = false;
}

export function createCorrelationId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `fe-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function normalizeApiError(error: unknown): ApiClientError {
  if (error instanceof ApiClientError) {
    return error;
  }

  if (axios.isAxiosError(error)) {
    const axiosError = error as AxiosError<ProblemDetail>;
    const status = axiosError.response?.status ?? 503;
    const payload = axiosError.response?.data;

    if (payload && typeof payload === "object") {
      return new ApiClientError({
        status,
        title: payload.title,
        detail: payload.detail ?? "Request could not be completed.",
        errorCode: payload.errorCode,
        correlationId: payload.correlationId,
        fieldErrors: payload.fieldErrors,
      });
    }

    return new ApiClientError({
      status,
      title: status === 503 ? "Service unavailable" : "Network error",
      detail:
        status === 401
          ? "Authentication is required to access this resource."
          : status === 403
            ? "You do not have permission to perform this operation."
            : "Unable to complete request to Assetra API Gateway.",
      errorCode:
        status === 401
          ? "UNAUTHENTICATED"
          : status === 403
            ? "ACCESS_DENIED"
            : status === 503
              ? "SERVICE_UNAVAILABLE"
              : "INTERNAL_ERROR",
    });
  }

  return new ApiClientError({
    status: 500,
    title: "Unexpected error",
    detail: error instanceof Error ? error.message : "An unexpected error occurred.",
    errorCode: "INTERNAL_ERROR",
  });
}

function resolveDefaultBaseUrl(): string {
  // Browser calls go through the same-origin Next.js BFF proxy (/api/gateway)
  // so access tokens stay server-side in HttpOnly cookies and avoid CORS blocks.
  if (typeof window !== "undefined") {
    return "/api/gateway";
  }
  return frontendEnv.apiBaseUrl;
}

function attachInterceptors(instance: AxiosInstance): AxiosInstance {
  instance.interceptors.request.use(
    async (config: InternalAxiosRequestConfig) => {
      if (!config.headers.has("X-Correlation-Id")) {
        config.headers.set("X-Correlation-Id", createCorrelationId());
      }

      if (
        typeof FormData !== "undefined" &&
        config.data instanceof FormData &&
        config.headers
      ) {
        if (typeof config.headers.delete === "function") {
          config.headers.delete("Content-Type");
        } else {
          delete config.headers["Content-Type"];
        }
      }

      // Only attach Bearer header when an explicit server-side provider is supplied;
      // browser requests rely on the HttpOnly BFF session cookie.
      if (
        typeof window === "undefined" &&
        accessTokenProvider &&
        !config.headers.has("Authorization")
      ) {
        const token = await accessTokenProvider();
        if (token) {
          config.headers.set("Authorization", `Bearer ${token}`);
        }
      }

      return config;
    },
  );

  instance.interceptors.response.use(
    (response) => {
      unauthorizedRedirectDispatched = false;
      return response;
    },
    (error) => {
      const normalized = normalizeApiError(error);
      if (normalized.status === 401 && typeof window !== "undefined") {
        unauthorizedHandler();
      }
      // Note: 403 ACCESS_DENIED intentionally preserves the session and rejects cleanly.
      return Promise.reject(normalized);
    },
  );

  return instance;
}

export const apiClient: AxiosInstance = attachInterceptors(
  axios.create({
    baseURL: resolveDefaultBaseUrl(),
    timeout: 15_000,
    withCredentials: true,
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
  }),
);

export function createServerApiClient(accessToken: string): AxiosInstance {
  const client = axios.create({
    baseURL: frontendEnv.apiBaseUrl,
    timeout: 15_000,
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
  });
  return attachInterceptors(client);
}

/**
 * Fetches a binary file through the authenticated same-origin BFF gateway proxy.
 */
export async function fetchGatewayDocumentBlob(apiPath: string): Promise<Blob> {
  const response = await apiClient.get<Blob>(apiPath, {
    responseType: "blob",
  });
  return response.data;
}

/**
 * Downloads a binary file through the authenticated same-origin BFF gateway proxy.
 */
export async function downloadGatewayDocument(
  apiPath: string,
  fallbackFileName: string,
): Promise<void> {
  const blob = await fetchGatewayDocumentBlob(apiPath);
  const blobUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = blobUrl;
  anchor.download = fallbackFileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(blobUrl);
}
