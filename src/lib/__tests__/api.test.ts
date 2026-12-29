import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvents } from "@/db/schema";
import { createTestDb } from "./helpers/db";

const { db } = vi.hoisted(() => ({ db: { current: undefined as unknown } }));
vi.mock("@/db/client", () => ({
  get db() {
    return db.current;
  },
}));

const { clearFiresCache } = await import("@/lib/fires-query");
const { GET: getFires } = await import("@/app/api/fires/route");
const { GET: getPlaces } = await import("@/app/api/places/route");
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
