import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { RawHotspot } from "../firms";
import { ingest, type IngestOptions } from "../ingest";
import { fireEvents, hotspotPoints } from "../../db/schema";
import { createTestDb, type TestDb } from "./helpers/db";

const NOW = new Date("2026-12-28T12:00:00Z");
const hoursAgo = (hours: number) => new Date(NOW.getTime() - hours * 3_600_000);

function fire(lat: number, lon: number, hours = 2): RawHotspot[] {
  return [0, 0.002, 0.004].map((d) => ({
    lat: lat + d, lon, brightness: 320, confidence: "h", acqAt: hoursAgo(hours), frp: 5, satellite: "VIIRS",
  }));
}

const inSpain = () =>
  vi.fn(async () => ({ name: "Incendio de Burgohondo (Ávila)", municipality: "Burgohondo", province: "Ávila", countryCode: "es" }));

let db: TestDb["db"];
let close: TestDb["close"];
beforeAll(async () => ({ db, close } = await createTestDb()));
afterAll(() => close());
beforeEach(() => db.delete(fireEvents));

const run = (hotspots: RawHotspot[], options: Partial<IngestOptions> = {}) =>
  ingest({ db, hotspots, area: "world", geocode: inSpain(), now: NOW, ...options });

const seed = (values: Partial<typeof fireEvents.$inferInsert>) =>
  db.insert(fireEvents).values({
    centroidLat: 10, centroidLon: 10, firstDetectedAt: hoursAgo(900), lastDetectedAt: hoursAgo(900), ...values,
  });

describe("FOCOS-7: ingesta mundial", () => {
  it("crea incendios de varios continentes con su país", async () => {
    const summary = await run([...fire(-33.6, 150.7), ...fire(-3.1, -60.1), ...fire(9.0, 7.4), ...fire(40.36, -4.66)]);
    const rows = await db.select().from(fireEvents);
    expect(rows.map((r) => r.countryCode).sort()).toEqual(["AU", "BR", "ES", "NG"]);
    expect(summary.eventsCreated).toBe(4);
    expect(await db.select().from(hotspotPoints)).toHaveLength(12);
  });

  it("fuera de España usa la población más cercana y no llama a Nominatim", async () => {
    const geocode = inSpain();
    await run(fire(-3.1, -60.1), { geocode });
    const [row] = await db.select().from(fireEvents);
    expect(geocode).not.toHaveBeenCalled();
    expect(row.municipality).toBeTruthy();
    expect(row.name).toMatch(/^Incendio cerca de /);
  });

  it("junto a la frontera decide Nominatim, aunque la población más cercana sea de otro país", async () => {
    // Al lado de Elvas (Portugal) y de Badajoz.
    await run(fire(38.88, -7.1));
    const [row] = await db.select().from(fireEvents);
    expect(row).toMatchObject({ countryCode: "ES", municipality: "Burgohondo" });
  });

  it("nombra 40 incendios de España por ejecución y deja el resto para la siguiente", async () => {
    const hotspots = Array.from({ length: 45 }, (_, i) => fire(38 + Math.floor(i / 9) * 0.5, -6 + (i % 9) * 0.5)).flat();
    const first = await run(hotspots);
    expect(first).toMatchObject({ eventsCreated: 40, eventsPending: 5 });
    const second = await run(hotspots);
    expect(second).toMatchObject({ eventsCreated: 5, eventsPending: 0 });
    expect(await db.select().from(fireEvents)).toHaveLength(45);
  });

  it("pregunta a Nominatim también en aldeas de la frontera con Portugal", async () => {
    // Riomanzanas (Zamora) está a 7 km de Bragança; Fermoselle, junto al Duero.
    const geocode = inSpain();
    await run([...fire(41.86, -6.72), ...fire(41.32, -6.4)], { geocode });
    expect(geocode).toHaveBeenCalledTimes(2);
  });

  it("si Nominatim falla en un punto, lo guarda con la población más cercana y sigue con los demás", async () => {
    const geocode = vi
      .fn(inSpain())
      .mockRejectedValueOnce(new Error("503"));
    const summary = await run([...fire(41.32, -6.4), ...fire(39, -4)], { geocode });
    expect(summary).toMatchObject({ eventsCreated: 2, eventsPending: 0 });
    const rows = await db.select().from(fireEvents);
    expect(rows.map((r) => r.countryCode)).toEqual(["ES", "ES"]);
    expect(rows.map((r) => r.municipality)).toContain("Burgohondo");
  });

  it("si Nominatim no responde nunca, deja de llamarlo y guarda todos los incendios", async () => {
    const geocode = vi.fn(async () => Promise.reject(new Error("503")));
    const hotspots = Array.from({ length: 8 }, (_, i) => fire(38 + i * 0.4, -4)).flat();
    const summary = await run(hotspots, { geocode });
    expect(geocode).toHaveBeenCalledTimes(3);
    expect(summary).toMatchObject({ eventsCreated: 8, eventsPending: 0 });
  });

  it("en modo España, los fuegos de Portugal no gastan consultas a Nominatim", async () => {
    const geocode = inSpain();
    const portugal = Array.from({ length: 45 }, (_, i) => fire(39.5 + (i % 9) * 0.2, -8.3 + Math.floor(i / 9) * 0.1)).flat();
    const summary = await run([...portugal, ...fire(42.34, -7.86)], { area: "es", geocode });
    expect(geocode).toHaveBeenCalledTimes(1);
    expect(summary).toMatchObject({ eventsCreated: 1, eventsSkippedOutsideSpain: 45 });
  });

  it("un incendio que pasa de 50 km conserva su identificador y no queda duplicado", async () => {
    const line = (count: number) =>
      Array.from({ length: count }, (_, i) => ({ ...fire(8, 20 + i * 0.0165)[0], acqAt: hoursAgo(count > 28 ? 1 : 3) }));
    await run(line(28));
    const [before] = await db.select().from(fireEvents);
    await run(line(34));
    const rows = await db.select().from(fireEvents);
    expect(rows.map((r) => r.id)).toContain(before.id);
    expect(rows.reduce((sum, r) => sum + r.pointCount, 0)).toBe(34);
  });

  it("si falla la escritura de las detecciones, la siguiente ejecución las recupera", async () => {
    await run(fire(9, 7.4, 6));
    const broken = new Proxy(db, {
      get: (target, key, receiver) =>
        key === "insert"
          ? (table: unknown) => {
              if (table === hotspotPoints) throw new Error("Neon");
              return target.insert(table as typeof fireEvents);
            }
          : Reflect.get(target, key, receiver),
    });
    const next = [...fire(9, 7.4, 6), ...fire(9.001, 7.4, 1)];
    await expect(run(next, { db: broken })).rejects.toThrow("Neon");
    await run(next);
    expect(await db.select().from(hotspotPoints)).toHaveLength(6);
  });

  it("actualiza el mismo incendio en vez de duplicarlo", async () => {
    await run(fire(9, 7.4, 6));
    const [before] = await db.select().from(fireEvents);
    const summary = await run([...fire(9, 7.4, 6), ...fire(9.001, 7.4, 1)]);
    const rows = await db.select().from(fireEvents);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: before.id, name: before.name, pointCount: 6, lastDetectedAt: hoursAgo(1) });
    expect(rows[0].firstDetectedAt).toEqual(hoursAgo(6));
    expect(summary.eventsUpdated).toBe(1);
    expect(await db.select().from(hotspotPoints)).toHaveLength(6);
  });

  it("no reescribe lo que no ha cambiado", async () => {
    await run(fire(9, 7.4));
    expect(await run(fire(9, 7.4))).toMatchObject({ eventsUpdated: 0, eventsCreated: 0 });
  });

  it("cierra los que llevan 24 h sin detecciones", async () => {
    await seed({ status: "active", countryCode: "AO", lastDetectedAt: hoursAgo(30) });
    expect(await run(fire(9, 7.4))).toMatchObject({ eventsClosed: 1 });
  });

  it("borra los apagados hace más de 30 días, menos los de España", async () => {
    await seed({ status: "inactive", countryCode: "AO", lastDetectedAt: hoursAgo(31 * 24) });
    await seed({ status: "inactive", countryCode: "AO", lastDetectedAt: hoursAgo(29 * 24) });
    await seed({ status: "inactive", countryCode: "ES", lastDetectedAt: hoursAgo(400 * 24) });
    await seed({ status: "inactive", countryCode: null, lastDetectedAt: hoursAgo(400 * 24) });
    expect(await run(fire(9, 7.4))).toMatchObject({ eventsDeleted: 1 });
    expect(await db.select().from(fireEvents)).toHaveLength(4);
  });

  it("con INGEST_AREA=es solo crea en España y no toca lo demás", async () => {
    await seed({ status: "active", countryCode: "AO", lastDetectedAt: hoursAgo(30) });
    await seed({ status: "inactive", countryCode: "AO" });
    const summary = await run([...fire(40.36, -4.66), ...fire(9, 7.4)], { area: "es" });
    expect(summary).toMatchObject({ eventsCreated: 1, eventsClosed: 0, eventsDeleted: 0 });
    const rows = await db.select().from(fireEvents);
    expect(rows.map((r) => `${r.countryCode} ${r.status}`).sort()).toEqual(["AO active", "AO inactive", "ES active"]);
  });
});
