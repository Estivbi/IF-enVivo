import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvents, rateLimitBuckets } from "@/db/schema";
import { createTestDb } from "./helpers/db";

const { db } = vi.hoisted(() => ({ db: { current: undefined as unknown } }));
vi.mock("@/db/client", () => ({
  get db() {
    return db.current;
  },
}));

const { clearFiresCache } = await import("@/lib/fires-query");
const { GET: getFires } = await import("@/app/api/fires/route");
const { GET: getPoints } = await import("@/app/api/fires/[id]/points/route");
const { GET: getPlaces } = await import("@/app/api/places/route");
const { checkRateLimit } = await import("@/lib/rate-limit");
const { GET: runIngest } = await import("@/app/api/cron/ingest/route");

const request = (path: string, headers = {}) => new NextRequest(`https://focos.test${path}`, { headers });
const authorized = { authorization: "Bearer secreto" };
const long = new Date(Date.now() - 90 * 86_400_000);

let test: Awaited<ReturnType<typeof createTestDb>>;
beforeEach(async () => {
  clearFiresCache();
  test = await createTestDb();
  db.current = test.db;
  vi.stubEnv("CRON_SECRET", "secreto");
  vi.stubEnv("FIRMS_MAP_KEY", "clave");
  await test.db.insert(fireEvents).values([
    { countryCode: "ES", centroidLat: 40, centroidLon: -4, firstDetectedAt: long, lastDetectedAt: long },
    { countryCode: "AO", centroidLat: -12, centroidLon: 18, firstDetectedAt: long, lastDetectedAt: long },
    { countryCode: "AO", centroidLat: -13, centroidLon: 18, firstDetectedAt: long, lastDetectedAt: long, status: "inactive" },
  ]);
});
afterEach(async () => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  await test.close();
});

describe("FOCOS-7: API", () => {
  it("/api/fires conserva España por defecto y añade el país y el total", async () => {
    const body = await (await getFires(request("/api/fires"))).json();
    expect(body.features.map((f: { properties: { countryCode: string } }) => f.properties.countryCode)).toEqual(["ES"]);
    expect(body.meta).toMatchObject({ total: 1, truncated: false, latestDetectionAt: long.toISOString() });
  });

  it("/api/fires busca cerca de un punto y rechaza una posición exacta", async () => {
    const body = await (await getFires(request("/api/fires?near=18,-12"))).json();
    expect(body.features[0].properties.countryCode).toBe("AO");
    expect((await getFires(request("/api/fires?near=18.123,-12.456"))).status).toBe(400);
  });

  it("/api/fires no repite la consulta aunque cambie un parámetro que no usa", async () => {
    await getFires(request("/api/fires?bbox=10,-20,30,0"));
    const select = vi.spyOn(test.db, "select");
    const body = await (await getFires(request("/api/fires?x=1&bbox=10.5,-19.5,29.5,-0.5"))).json();
    expect(body.meta.total).toBe(1);
    expect(select).not.toHaveBeenCalled();
  });

  it("/api/places busca por nombre y valida la entrada", async () => {
    const body = await (await getPlaces(request("/api/places?q=Londres"))).json();
    expect(body.places[0]).toMatchObject({ name: "London", countryCode: "GB" });
    for (const path of ["/api/places", "/api/places?q=a", `/api/places?q=${"a".repeat(81)}`]) {
      expect((await getPlaces(request(path))).status).toBe(400);
    }
  });

  it("/api/places?resolve=1 decide un lugar, da los candidatos o dice que no lo conoce", async () => {
    const resolve = async (q: string) =>
      (await getPlaces(request(`/api/places?resolve=1&q=${encodeURIComponent(q)}`))).json();
    expect(await resolve("Londres")).toMatchObject({ kind: "found", place: { name: "London", countryCode: "GB" } });
    const { kind, candidates } = await resolve("Valencia");
    expect(kind).toBe("ambiguous");
    expect(candidates.length).toBeGreaterThan(1);
    expect((await resolve("xqzwkjh")).kind).toBe("unknown");
    expect((await getPlaces(request("/api/places?resolve=1&q=a"))).status).toBe(400);
  });

  it("la ingesta exige el secreto", async () => {
    expect((await runIngest(request("/api/cron/ingest"))).status).toBe(401);
  });

  it("si FIRMS falla no se cierra ni se borra ningún incendio", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("Invalid MAP_KEY.")));
    await expect(runIngest(request("/api/cron/ingest", authorized))).rejects.toThrow("FIRMS");
    const rows = await test.db.select().from(fireEvents);
    expect(rows.map((r) => r.status).sort()).toEqual(["active", "active", "inactive"]);
  });
});

describe("FOCOS-6: país de la posición", () => {
  it.each([
    ["Las Palmas", "-15.4,28.1", "ES"],
    ["Ceuta", "-5.3,35.9", "ES"],
    ["Ponta Delgada", "-25.7,37.7", "PT"],
    ["Funchal", "-16.9,32.7", "PT"],
    ["Tánger", "-5.8,35.8", "MA"],
    ["Orán", "-0.6,35.7", "DZ"],
  ])("%s", async (_, near, countryCode) => {
    const body = await (await getFires(request(`/api/fires?near=${near}`))).json();
    expect(body.meta.countryCode).toBe(countryCode);
  });

  it("solo sale al preguntar por un punto", async () => {
    const body = await (await getFires(request("/api/fires?bbox=10,-20,30,0"))).json();
    expect(body.meta).not.toHaveProperty("countryCode");
  });
});

describe("FOCOS-6: IP del límite de peticiones", () => {
  const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000);

  it("la ingesta borra las de hace más de una hora, aunque FIRMS falle", async () => {
    await test.db.insert(rateLimitBuckets).values([
      { key: "fires:192.0.2.1", windowStart: minutesAgo(61) },
      { key: "fires:192.0.2.2", windowStart: minutesAgo(5) },
    ]);
    vi.stubGlobal("fetch", vi.fn(async () => new Response("Invalid MAP_KEY.")));
    await expect(runIngest(request("/api/cron/ingest", authorized))).rejects.toThrow("FIRMS");
    expect((await test.db.select().from(rateLimitBuckets)).map((r) => r.key)).toEqual(["fires:192.0.2.2"]);
  });

  it("FOCOS-5: los contadores diarios del asistente duran 24 h y después se borran", async () => {
    await test.db.insert(rateLimitBuckets).values([
      { key: "day:llm:192.0.2.1", count: 40, windowStart: minutesAgo(23 * 60) },
      { key: "day:llm:total", count: 500, windowStart: minutesAgo(23 * 60) },
      { key: "day:llm:192.0.2.2", count: 40, windowStart: minutesAgo(24 * 60 + 1) },
      { key: "llm:ip:192.0.2.1", windowStart: minutesAgo(61) },
    ]);
    vi.stubGlobal("fetch", vi.fn(async () => new Response("Invalid MAP_KEY.")));
    await expect(runIngest(request("/api/cron/ingest", authorized))).rejects.toThrow("FIRMS");
    expect((await test.db.select().from(rateLimitBuckets)).map((r) => r.key).sort()).toEqual(["day:llm:192.0.2.1", "day:llm:total"]);
    expect(await checkRateLimit("day:llm:192.0.2.1", 40, 24 * 60 * 60_000)).toEqual({ allowed: false, count: 41 });
  });

  it("sin el secreto no borra nada", async () => {
    await test.db.insert(rateLimitBuckets).values({ key: "fires:192.0.2.1", windowStart: minutesAgo(61) });
    expect((await runIngest(request("/api/cron/ingest", { authorization: "Bearer otroooo" }))).status).toBe(401);
    expect(await test.db.select().from(rateLimitBuckets)).toHaveLength(1);
  });

  it("a partir de 60 peticiones por minuto responde 429", async () => {
    const ip = "192.0.2.9";
    await test.db.insert(rateLimitBuckets).values(
      ["fires", "fires-points", "places"].map((name) => ({ key: `${name}:${ip}`, count: 60 })),
    );
    const headers = { "x-real-ip": ip };
    const id = "11111111-1111-4111-8111-111111111111";
    const responses = [
      await getFires(request("/api/fires", headers)),
      await getPlaces(request("/api/places?q=Perth", headers)),
      await getPoints(request(`/api/fires/${id}/points`, headers), { params: Promise.resolve({ id }) }),
    ];
    expect(responses.map((r) => r.status)).toEqual([429, 429, 429]);
    expect(responses[0].headers.get("retry-after")).toBe("60");
  });
});
