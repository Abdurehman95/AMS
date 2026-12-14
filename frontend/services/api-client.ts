import axios, { AxiosError, type AxiosInstance, type InternalAxiosRequestConfig } from "axios";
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

let accessTokenProvider: TokenProvider | null = null;

export function registerAccessTokenProvider(provider: TokenProvider | null): void {
  accessTokenProvider = provider;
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
        detail: payload.detail ?? axiosError.message,
        errorCode: payload.errorCode,
        correlationId: payload.correlationId,
        fieldErrors: payload.fieldErrors,
      });
    }

    return new ApiClientError({
      status,
      title: status === 503 ? "Service unavailable" : "Network error",
      detail: axiosError.message,
      errorCode: status === 503 ? "SERVICE_UNAVAILABLE" : "INTERNAL_ERROR",
    });
  }

  return new ApiClientError({
    status: 500,
    title: "Unexpected error",
    detail: error instanceof Error ? error.message : "An unexpected error occurred.",
    errorCode: "INTERNAL_ERROR",
  });
}

export const apiClient: AxiosInstance = axios.create({
  baseURL: frontendEnv.apiBaseUrl,
  timeout: 15_000,
  headers: {
    Accept: "application/json",
    "Content-Type": "application/json",
  },
});

apiClient.interceptors.request.use(
  async (config: InternalAxiosRequestConfig) => {
    if (!config.headers.has("X-Correlation-Id")) {
      config.headers.set("X-Correlation-Id", createCorrelationId());
    }

    if (accessTokenProvider && !config.headers.has("Authorization")) {
      const token = await accessTokenProvider();
      if (token) {
        config.headers.set("Authorization", `Bearer ${token}`);
      }
    }

    return config;
  },
);

apiClient.interceptors.response.use(
  (response) => response,
  (error) => Promise.reject(normalizeApiError(error)),
);

