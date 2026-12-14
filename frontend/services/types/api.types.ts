export type ApiErrorCode =
  | "VALIDATION_ERROR"
  | "UNAUTHENTICATED"
  | "ACCESS_DENIED"
  | "RESOURCE_NOT_FOUND"
  | "METHOD_NOT_ALLOWED"
  | "RESOURCE_CONFLICT"
  | "UNPROCESSABLE_ENTITY"
  | "INTERNAL_ERROR"
  | "SERVICE_UNAVAILABLE";

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  timestamp: string;
  correlationId: string | null;
}

export interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export interface ProblemDetail {
  type?: string;
  title?: string;
  status: number;
  detail?: string;
  instance?: string;
  errorCode?: ApiErrorCode | string;
  correlationId?: string;
  timestamp?: string;
  fieldErrors?: Record<string, string>;
}

export interface PaginationParams {
  page?: number;
  size?: number;
  sort?: string;
}

