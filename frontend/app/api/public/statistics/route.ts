import { NextResponse } from "next/server";
import { getServerAuthEnv } from "@/services/auth-service/env.server";

export const dynamic = "force-dynamic";

export interface PublicStatisticsPayload {
  totalRegisteredAssets: number;
  completedMaintenanceCases: number;
  pendingRequests: number;
}

function toNonNegativeCount(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    return null;
  }
  return Math.floor(value);
}

/**
 * Public BFF endpoint forwarding strictly the three approved aggregate counts
 * from the API Gateway (`GET /api/v1/public/statistics`). Never fabricates numbers.
 */
export async function GET() {
  let apiBaseUrl: string;
  try {
    apiBaseUrl = getServerAuthEnv().apiBaseUrl;
  } catch {
    return NextResponse.json(
      { error: "Statistics service is not configured." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const response = await fetch(`${apiBaseUrl}/api/v1/public/statistics`, {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });

    if (!response.ok) {
      return NextResponse.json(
        { error: "Statistics are currently unavailable." },
        { status: 503, headers: { "Cache-Control": "no-store" } },
      );
    }

    const raw = (await response.json()) as Record<string, unknown>;
    const totalRegisteredAssets = toNonNegativeCount(raw.totalRegisteredAssets);
    const completedMaintenanceCases = toNonNegativeCount(raw.completedMaintenanceCases);
    const pendingRequests = toNonNegativeCount(raw.pendingRequests);

    if (
      totalRegisteredAssets === null ||
      completedMaintenanceCases === null ||
      pendingRequests === null
    ) {
      return NextResponse.json(
        { error: "Invalid statistics response received." },
        { status: 503, headers: { "Cache-Control": "no-store" } },
      );
    }

    const payload: PublicStatisticsPayload = {
      totalRegisteredAssets,
      completedMaintenanceCases,
      pendingRequests,
    };

    return NextResponse.json(payload, {
      status: 200,
      headers: {
        "Cache-Control": "public, max-age=15, s-maxage=15",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Statistics are currently unavailable." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}

