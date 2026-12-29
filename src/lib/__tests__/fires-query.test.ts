import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { findFires, parseFiresQuery } from "../fires-query";
import { fireEvents } from "../../db/schema";
import { createTestDb, type TestDb } from "./helpers/db";

const parse = (query: string) => parseFiresQuery(new URLSearchParams(query));

describe("FOCOS-7: parámetros de /api/fires", () => {
  it("sin zona ni punto es España", () => {
    expect(parse("")).toEqual({ ok: true, query: { status: "active", scope: { kind: "spain" } } });
  });

  it("redondea la zona hacia fuera a grados enteros", () => {
    expect(parse("bbox=-9.8,35.2,4.4,43.9&status=all")).toEqual({
      ok: true,
      query: { status: "all", scope: { kind: "bbox", west: -10, south: 35, east: 5, north: 44 } },
    });
  });

  it("una zona que da casi toda la vuelta al mundo sigue siendo el mundo tras redondear", () => {
    expect(parse("bbox=10.9,0,10.1,5")).toMatchObject({ query: { scope: { west: -180, east: 180 } } });
  });

  it.each([
    "near=-3.70,40.41", "near=-3.7,40.42", "near=-3.7", "near=181,0", "near=0,91", "near=a,b", "near=1e1,2",
    "near=,", "near=",
    "bbox=1,2,3", "bbox=0,10,5,5", "bbox=-200,0,5,5", "bbox=0,0,5,95", "bbox=a,b,c,d", "bbox=,,,", "bbox=",
    "near=1,1&bbox=0,0,5,5", "status=otro",
  ])("rechaza %s", (query) => {
    expect(parse(query).ok).toBe(false);
  });

  it("admite un punto con un decimal", () => {
    expect(parse("near=-3.7,40")).toEqual({
      ok: true,
      query: { status: "active", scope: { kind: "near", lon: -3.7, lat: 40 } },
    });
  });
});

describe("FOCOS-7: consulta de incendios", () => {
  let db: TestDb["db"];
  let close: TestDb["close"];

  beforeAll(async () => {
    ({ db, close } = await createTestDb());
    const now = new Date();
    const base = { firstDetectedAt: now, lastDetectedAt: now, status: "active" };
    await db.insert(fireEvents).values([
      { ...base, name: "madrid", countryCode: "ES", centroidLat: 40.4, centroidLon: -3.7 },
      { ...base, name: "lisboa", countryCode: "PT", centroidLat: 38.7, centroidLon: -9.1 },
      { ...base, name: "pasado", countryCode: "ES", centroidLat: 40.5, centroidLon: -3.7, status: "inactive" },
      { ...base, name: "fiyi-este", countryCode: "FJ", centroidLat: -17, centroidLon: 179.9 },
      { ...base, name: "fiyi-oeste", countryCode: "FJ", centroidLat: -17, centroidLon: -179.8 },
      ...Array.from({ length: 1005 }, (_, i) => ({
        ...base, name: `africa-${i}`, countryCode: "AO", centroidLat: -12, centroidLon: 18, sumFrp: i,
      })),
    ]);
  });
  afterAll(() => close());

  const names = async (query: string) => {
    const parsed = parse(query);
    if (!parsed.ok) throw new Error(parsed.error);
    const result = await findFires(db, parsed.query);
    return { ...result, names: result.rows.map((r) => r.name) };
  };

  it("sin zona ni punto solo devuelve España", async () => {
    expect((await names("")).names).toEqual(["madrid"]);
    expect((await names("status=all")).names.sort()).toEqual(["madrid", "pasado"]);
  });

  it("filtra por zona, también cruzando el meridiano 180", async () => {
    expect((await names("bbox=-10,36,-8,42")).names).toEqual(["lisboa"]);
    expect((await names("bbox=178,-20,-178,-15")).names.sort()).toEqual(["fiyi-este", "fiyi-oeste"]);
  });

  it("corta en 1.000, primero los de mayor potencia, y lo avisa", async () => {
    const result = await names("bbox=10,-20,30,0");
    expect(result.names).toHaveLength(1000);
    expect(result.names[0]).toBe("africa-1004");
    expect(result).toMatchObject({ total: 1005, truncated: true });
    expect(await names("bbox=-10,36,-8,42")).toMatchObject({ total: 1, truncated: false });
  });

  it("ordena por distancia desde el punto, también cruzando el meridiano 180", async () => {
    expect((await names("near=-9.1,38.7")).names.slice(0, 2)).toEqual(["lisboa", "madrid"]);
    const fiji = await names("near=-179.9,-17");
    expect(fiji.names.slice(0, 2)).toEqual(["fiyi-oeste", "fiyi-este"]);
    expect(fiji.names).toHaveLength(50);
  });
});

describe("FOCOS-7: migración", () => {
  it("marca como España los incendios que ya existían y no borra ninguno", async () => {
    const client = new PGlite();
    const files = readdirSync("drizzle").filter((f) => f.endsWith(".sql")).sort();
    for (const file of files.filter((f) => f < "0004")) await client.exec(readFileSync(`drizzle/${file}`, "utf8"));
    await client.exec(
      "INSERT INTO fire_events (centroid_lat, centroid_lon, first_detected_at, last_detected_at) VALUES (40, -4, now(), now())",
    );
    for (const file of files.filter((f) => f >= "0004")) await client.exec(readFileSync(`drizzle/${file}`, "utf8"));
    const { rows } = await client.query("SELECT country_code FROM fire_events");
    expect(rows).toEqual([{ country_code: "ES" }]);
    await client.close();
  });
});
