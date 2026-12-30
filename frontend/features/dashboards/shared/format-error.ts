import { ApiClientError } from "@/services/api-client";

export function formatQueryError(error: unknown): string | null {
  if (!error) {
    return null;
  }
  if (error instanceof ApiClientError) {
    if (error.status === 403) {
      const detail = error.message?.trim();
      if (detail && detail.toLowerCase() !== "forbidden" && detail.toLowerCase() !== "access denied") {
        return detail;
      }
      return "Access denied by backend security policy (403 ACCESS_DENIED).";
    }
    return error.message;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return "Unable to load data from backend service.";
}

export function resolveErrorMessage(error: unknown): string {
  return formatQueryError(error) ?? "Unable to load data from backend service.";
}

export function formatTimestamp(iso: string | null | undefined): string {
  if (!iso) {
    return "—";
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return date.toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

