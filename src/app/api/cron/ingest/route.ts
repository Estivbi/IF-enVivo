import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db/client";
import { fetchFirmsHotspots, type IngestArea } from "@/lib/firms";
import { reverseGeocode } from "@/lib/geocode";
import { ingest } from "@/lib/ingest";
import { deleteOldIps } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
// Máximo del plan Hobby: descargar el mundo entero y nombrar hasta 40 incendios
// de España a 1 por segundo no cabe en 60 s.
export const maxDuration = 300;

function isAuthorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const authHeader = req.headers.get("authorization");
  if (!authHeader) return false;
  const expected = `Bearer ${secret}`;
  if (authHeader.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(authHeader), Buffer.from(expected));
}

// Vercel Cron Jobs trigger via GET; POST is kept for manual/webhook runs.
export async function GET(req: NextRequest) {
  return runIngest(req);
}

export async function POST(req: NextRequest) {
  return runIngest(req);
}

// Que no haya dos a la vez lo garantiza `concurrency` en cron-ingest.yml: el
// acceso HTTP a Neon no mantiene sesiones y no admite bloqueos.
async function runIngest(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Antes de descargar nada: el borrado no depende de que FIRMS responda.
  try {
    await deleteOldIps();
  } catch (error) {
    console.error("No se han podido borrar las IP antiguas", error);
  }

  const mapKey = process.env.FIRMS_MAP_KEY;
  if (!mapKey) {
    return NextResponse.json({ error: "FIRMS_MAP_KEY is not configured" }, { status: 500 });
  }

  const area: IngestArea = process.env.INGEST_AREA === "es" ? "es" : "world";
  const userAgent = process.env.NOMINATIM_USER_AGENT;
  const summary = await ingest({
    db,
    area,
    hotspots: await fetchFirmsHotspots(mapKey, area),
    geocode: userAgent ? (lat, lon) => reverseGeocode(lat, lon, userAgent) : undefined,
  });
  return NextResponse.json({ area, ...summary });
}
