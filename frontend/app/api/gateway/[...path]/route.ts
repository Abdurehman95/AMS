import { NextResponse, type NextRequest } from "next/server";
import { isSameOriginMutation } from "@/services/auth-service/csrf";
import { getServerAuthEnv } from "@/services/auth-service/env.server";
import {
  clearAuthSessionCookies,
  forceRefreshServerAccessToken,
  persistRefreshedSessionCookie,
  resolveServerAccessToken,
} from "@/services/auth-service/session";

const MAX_GATEWAY_BODY_BYTES = 15 * 1024 * 1024;

function buildProblemResponse(params: {
  status: number;
  title: string;
  detail: string;
  errorCode: string;
  instance?: string;
}): NextResponse {
  return NextResponse.json(
    {
      type: "about:blank",
      title: params.title,
      status: params.status,
      detail: params.detail,
      instance: params.instance,
      errorCode: params.errorCode,
    },
    {
      status: params.status,
      headers: {
        "Content-Type": "application/problem+json",
      },
    },
  );
}

export function normalizeGatewayApiPath(
  segments: string[] | undefined,
): string | null {
  if (!segments || segments.length === 0) {
    return null;
  }

  for (const segment of segments) {
    if (!segment) {
      return null;
    }
    let decoded = segment;
    try {
      for (let i = 0; i < 2; i++) {
        const next = decodeURIComponent(decoded);
        if (next === decoded) break;
        decoded = next;
      }
    } catch {
      return null;
    }
    if (
      decoded === "." ||
      decoded === ".." ||
      decoded.includes("/") ||
      decoded.includes("\\") ||
      decoded.includes("\0") ||
      decoded.includes("://") ||
      segment.includes("\\") ||
      segment.includes("://")
    ) {
      return null;
    }
  }

  const joined = segments.join("/");
  if (joined.startsWith("api/v1/") || joined === "api/v1") {
    return `/${joined}`;
  }
  if (joined.startsWith("v1/") || joined === "v1") {
    return `/api/${joined}`;
  }

  return null;
}

function passesCsrfOriginCheck(request: NextRequest): boolean {
  return isSameOriginMutation(request);
}

async function forwardGatewayRequest(params: {
  request: NextRequest;
  targetUrl: string;
  accessToken: string;
  bodyBuffer?: ArrayBuffer;
}): Promise<Response> {
  const headers = new Headers();
  headers.set("Authorization", `Bearer ${params.accessToken}`);

  const accept = params.request.headers.get("accept");
  if (accept) {
    headers.set("Accept", accept);
  }
  const contentType = params.request.headers.get("content-type");
  if (contentType) {
    headers.set("Content-Type", contentType);
  }
  const correlationId = params.request.headers.get("x-correlation-id");
  if (correlationId) {
    headers.set("X-Correlation-Id", correlationId);
  }

  // Never forward browser cookies to downstream gateway (gateway strips cookies and enforces Bearer auth)
  return fetch(params.targetUrl, {
    method: params.request.method,
    headers,
    body:
      params.bodyBuffer && params.bodyBuffer.byteLength > 0
        ? params.bodyBuffer
        : undefined,
    cache: "no-store",
  });
}

async function toProxyResponse(upstream: Response): Promise<NextResponse> {
  const responseHeaders = new Headers();
  const contentType = upstream.headers.get("content-type");
  if (contentType) {
    responseHeaders.set("Content-Type", contentType);
  }
  const contentDisposition = upstream.headers.get("content-disposition");
  if (contentDisposition) {
    responseHeaders.set("Content-Disposition", contentDisposition);
  }
  const correlationId = upstream.headers.get("x-correlation-id");
  if (correlationId) {
    responseHeaders.set("X-Correlation-Id", correlationId);
  }
  responseHeaders.set("X-Content-Type-Options", "nosniff");
  responseHeaders.set("Cache-Control", "private, no-store, max-age=0");

  const body =
    upstream.status === 204 ? null : await upstream.arrayBuffer();

  return new NextResponse(body, {
    status: upstream.status,
    headers: responseHeaders,
  });
}

async function handleGatewayProxy(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
): Promise<NextResponse> {
  const resolvedParams = await context.params;
  const targetPath = normalizeGatewayApiPath(resolvedParams.path);
  if (!targetPath) {
    return buildProblemResponse({
      status: 400,
      title: "Invalid API gateway target path",
      detail: "Only relative /api/v1/* endpoints are permitted via the BFF gateway.",
      errorCode: "VALIDATION_ERROR",
      instance: request.nextUrl.pathname,
    });
  }

  if (!passesCsrfOriginCheck(request)) {
    return buildProblemResponse({
      status: 403,
      title: "Access denied",
      detail: "Cross-origin state-changing request was blocked.",
      errorCode: "ACCESS_DENIED",
      instance: request.nextUrl.pathname,
    });
  }

  const tokenState = await resolveServerAccessToken(request);
  if (tokenState.expired || !tokenState.accessToken) {
    const unauth = buildProblemResponse({
      status: 401,
      title: "Authentication required",
      detail: "Your session has expired. Sign in with Keycloak to continue.",
      errorCode: "UNAUTHENTICATED",
      instance: targetPath,
    });
    clearAuthSessionCookies(unauth, request);
    return unauth;
  }

  const env = getServerAuthEnv();
  const targetUrl = `${env.apiBaseUrl}${targetPath}${request.nextUrl.search}`;
  const method = request.method.toUpperCase();
  const bodyBuffer =
    method === "GET" || method === "HEAD"
      ? undefined
      : await request.arrayBuffer();

  if (bodyBuffer && bodyBuffer.byteLength > MAX_GATEWAY_BODY_BYTES) {
    return buildProblemResponse({
      status: 413,
      title: "Payload too large",
      detail: "Request body exceeds the maximum allowed size of 15 MB.",
      errorCode: "VALIDATION_ERROR",
      instance: targetPath,
    });
  }

  try {
    let upstream = await forwardGatewayRequest({
      request,
      targetUrl,
      accessToken: tokenState.accessToken,
      bodyBuffer,
    });
    let latestJwt = tokenState.refreshedJwt;

    if (upstream.status === 401) {
      const renewed = await forceRefreshServerAccessToken(request);
      if (renewed.accessToken && !renewed.expired) {
        latestJwt = renewed.refreshedJwt;
        upstream = await forwardGatewayRequest({
          request,
          targetUrl,
          accessToken: renewed.accessToken,
          bodyBuffer,
        });
      }
    }

    const proxied = await toProxyResponse(upstream);
    if (upstream.status === 401) {
      clearAuthSessionCookies(proxied, request);
      return proxied;
    }

    if (latestJwt) {
      await persistRefreshedSessionCookie(proxied, latestJwt, request);
    }
    return proxied;
  } catch {
    return buildProblemResponse({
      status: 503,
      title: "Service unavailable",
      detail: "Unable to communicate with the Assetra API Gateway.",
      errorCode: "SERVICE_UNAVAILABLE",
      instance: targetPath,
    });
  }
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  return handleGatewayProxy(request, context);
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  return handleGatewayProxy(request, context);
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  return handleGatewayProxy(request, context);
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  return handleGatewayProxy(request, context);
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  return handleGatewayProxy(request, context);
}

