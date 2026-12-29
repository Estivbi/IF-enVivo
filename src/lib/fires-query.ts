import { and, asc, between, desc, eq, gte, lte, or, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { fireEvents, type Database } from "../db/schema";

const MAX_IN_AREA = 1000;
const MAX_NEAR = 50;

export type Scope =
  | { kind: "spain" }
  | { kind: "bbox"; west: number; south: number; east: number; north: number }
  | { kind: "near"; lon: number; lat: number };

export type FiresQuery = { status: "active" | "all"; scope: Scope };

const longitude = z.number().min(-180).max(180);
const latitude = z.number().min(-90).max(90);

const numbers = (pattern: RegExp) => (value: string) =>
  value.split(",").map((part) => (pattern.test(part) ? Number(part) : NaN));

const bboxSchema = z
  .string()
  .transform(numbers(/^-?\d{1,3}(\.\d+)?$/))
  .pipe(z.tuple([longitude, latitude, longitude, latitude]))
  .refine(([, south, , north]) => south < north)
  .transform(([west, south, east, north]) => ({
    kind: "bbox" as const,
    west: Math.floor(west),
    south: Math.floor(south),
    east: Math.ceil(east),
    north: Math.ceil(north),
  }));

// Un decimal son unos 10 km: así ningún cliente puede enviar una posición exacta.
const nearSchema = z
  .string()
  .transform(numbers(/^-?\d{1,3}(\.\d)?$/))
  .pipe(z.tuple([longitude, latitude]))
  .transform(([lon, lat]) => ({ kind: "near" as const, lon, lat }));

const querySchema = z
  .object({
    status: z.enum(["active", "all"]).default("active"),
    bbox: bboxSchema.optional(),
    near: nearSchema.optional(),
  })
  .refine(({ bbox, near }) => !(bbox && near));

export function parseFiresQuery(
  params: URLSearchParams,
): { ok: true; query: FiresQuery } | { ok: false; error: string } {
  const parsed = querySchema.safeParse({
    status: params.get("status") ?? undefined,
    bbox: params.get("bbox") ?? undefined,
    near: params.get("near") ?? undefined,
  });
  if (!parsed.success) {
    return {
      ok: false,
      error:
        "Invalid query params. Use status=active|all and either bbox=west,south,east,north or near=lon,lat with at most one decimal.",
    };
  }
  const { status, bbox, near } = parsed.data;
  return { ok: true, query: { status, scope: bbox ?? near ?? { kind: "spain" } } };
}

function inScope(scope: Scope): SQL | undefined {
  if (scope.kind === "spain") return eq(fireEvents.countryCode, "ES");
  if (scope.kind === "near") return undefined;
  const { west, south, east, north } = scope;
  const lon = fireEvents.centroidLon;
  return and(
    between(fireEvents.centroidLat, south, north),
    west <= east ? between(lon, west, east) : or(gte(lon, west), lte(lon, east)),
  );
}

/** Crece con la distancia (haversine sin la parte que no cambia el orden). */
function distanceOrder({ lon, lat }: { lon: number; lat: number }): SQL {
  return sql`power(sin(radians(${fireEvents.centroidLat} - ${lat}::float8) / 2), 2)
    + cos(radians(${lat}::float8)) * cos(radians(${fireEvents.centroidLat}))
    * power(sin(radians(${fireEvents.centroidLon} - ${lon}::float8) / 2), 2)`;
}

export async function findFires(db: Database, { status, scope }: FiresQuery) {
  const where = and(status === "active" ? eq(fireEvents.status, "active") : undefined, inScope(scope));
  const query = db.select().from(fireEvents).where(where).$dynamic();

  if (scope.kind === "spain") {
    const rows = await query;
    return { rows, total: rows.length, truncated: false };
  }

  const limit = scope.kind === "near" ? MAX_NEAR : MAX_IN_AREA;
  const order = scope.kind === "near" ? asc(distanceOrder(scope)) : sql`${desc(fireEvents.sumFrp)} NULLS LAST`;
  const [rows, total] = await Promise.all([query.orderBy(order).limit(limit), db.$count(fireEvents, where)]);
  return { rows, total, truncated: total > rows.length };
}
