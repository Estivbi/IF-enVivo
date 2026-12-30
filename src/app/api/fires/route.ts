import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db/client";
import { fireEvents } from "@/db/schema";
import { countryAt } from "@/lib/country-at";
import { findFiresCached, parseFiresQuery } from "@/lib/fires-query";
import { checkRateLimit, clientIp } from "@/lib/rate-limit";

// Public, read-only, no auth — cache aggressively so a traffic spike can't
// hammer Neon directly (see .claude/agents/seguridad.md). Cache-Control
// covers repeat requests for the same URL; checkRateLimit below covers the
// case where a client varies the query string to dodge that cache.
export const revalidate = 300;

function describe(event: typeof fireEvents.$inferSelect): string {
  const parts = [`${event.pointCount} focos activos`];
  if (event.maxFrp != null) parts.push(`FRP máx ${event.maxFrp.toFixed(1)} MW`);
  parts.push(`detectado desde ${event.firstDetectedAt.toISOString()}`);
  return parts.join(" · ");
}

export async function GET(req: NextRequest) {
  const { allowed } = await checkRateLimit(`fires:${clientIp(req)}`);
  if (!allowed) {
    return NextResponse.json(
      { error: "Too many requests" },
      { status: 429, headers: { "Retry-After": "60" } },
    );
  }

  const parsed = parseFiresQuery(req.nextUrl.searchParams);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const { rows, total, truncated, latestDetectionAt } = await findFiresCached(db, parsed.query);

  const { scope } = parsed.query;
  const geojson = {
    type: "FeatureCollection" as const,
    meta: {
      generatedAt: new Date().toISOString(),
      latestDetectionAt: latestDetectionAt?.toISOString() ?? null,
      total,
      truncated,
      ...(scope.kind === "near" && { countryCode: countryAt(scope.lat, scope.lon) }),
    },
    features: rows.map((event) => ({
      type: "Feature" as const,
      geometry: {
        type: "Point" as const,
        coordinates: [event.centroidLon, event.centroidLat],
      },
      properties: {
        id: event.id,
        name: event.name,
        municipality: event.municipality,
        province: event.province,
        countryCode: event.countryCode,
        status: event.status,
        pointCount: event.pointCount,
        maxFrp: event.maxFrp,
        sumFrp: event.sumFrp,
        estHectares: event.estHectares,
        firstDetectedAt: event.firstDetectedAt.toISOString(),
        lastDetectedAt: event.lastDetectedAt.toISOString(),
        updatedAt: event.updatedAt.toISOString(),
        desc: describe(event),
      },
    })),
  };

  return NextResponse.json(geojson, {
    headers: {
      "Cache-Control": "public, s-maxage=300, stale-while-revalidate=300",
    },
  });
}
