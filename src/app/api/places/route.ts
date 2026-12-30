import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { searchPlaces } from "@/lib/places";
import { checkRateLimit, clientIp } from "@/lib/rate-limit";

const querySchema = z.string().trim().min(2).max(80);

/** Lugares del mundo por nombre. No se guarda lo que se busca. */
export async function GET(req: NextRequest) {
  const { allowed } = await checkRateLimit(`places:${clientIp(req)}`);
  if (!allowed) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429, headers: { "Retry-After": "60" } });
  }

  const query = querySchema.safeParse(req.nextUrl.searchParams.get("q"));
  if (!query.success) {
    return NextResponse.json({ error: "q must have between 2 and 80 characters" }, { status: 400 });
  }

  return NextResponse.json(
    { places: searchPlaces(query.data), attribution: "GeoNames (CC BY 4.0), https://www.geonames.org" },
    { headers: { "Cache-Control": "public, s-maxage=86400" } },
  );
}
