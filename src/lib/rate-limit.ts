import { and, lt, notLike, or, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { rateLimitBuckets } from "@/db/schema";

const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 60;
const KEEP_IPS_MS = 60 * 60_000;
const KEEP_DAILY_MS = 24 * 60 * 60_000;

export type RateLimitResult = { allowed: boolean; count: number };

/**
 * Fixed-window rate limit backed by Neon (rate_limit_buckets) — no external
 * service needed. Atomic upsert: resets the counter once the window has
 * elapsed, otherwise increments it, in a single round trip.
 */
export async function checkRateLimit(
  key: string,
  max = MAX_REQUESTS_PER_WINDOW,
  windowMs = WINDOW_MS,
): Promise<RateLimitResult> {
  const windowStartThreshold = new Date(Date.now() - windowMs).toISOString();

  const result = await db.execute<{ count: number }>(sql`
    INSERT INTO rate_limit_buckets (key, count, window_start)
    VALUES (${key}, 1, now())
    ON CONFLICT (key) DO UPDATE SET
      count = CASE
        WHEN rate_limit_buckets.window_start < ${windowStartThreshold}::timestamptz
        THEN 1
        ELSE rate_limit_buckets.count + 1
      END,
      window_start = CASE
        WHEN rate_limit_buckets.window_start < ${windowStartThreshold}::timestamptz
        THEN now()
        ELSE rate_limit_buckets.window_start
      END
    RETURNING count
  `);

  const count = Number(result.rows[0]?.count ?? 0);
  return { allowed: count <= max, count };
}

/**
 * Borra las IP que ya no hacen falta. La ingesta la llama cada 3-8 h: con una
 * hora de margen, ninguna pasa de las 24 h que indica el aviso legal. Los
 * contadores diarios (`day:`) se quedan 24 h, porque borrarlos antes pondría a
 * cero el límite: esas IP duran menos de las 48 h del aviso legal.
 */
export async function deleteOldIps(): Promise<void> {
  const startedBefore = (ms: number) => lt(rateLimitBuckets.windowStart, new Date(Date.now() - ms));
  await db
    .delete(rateLimitBuckets)
    .where(or(startedBefore(KEEP_DAILY_MS), and(startedBefore(KEEP_IPS_MS), notLike(rateLimitBuckets.key, "day:%"))));
}

export function clientIp(req: Request): string {
  // x-real-ip is set by Vercel's edge and cannot be spoofed by clients.
  // x-forwarded-for is client-controlled (clients prepend their own values),
  // so it's only used as a last resort.
  return (
    req.headers.get("x-real-ip") ??
    req.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() ??
    "unknown"
  );
}
