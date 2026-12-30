import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { approximate, checkFires, nearestFires } from "../../../public/agentes/incendios.js";
import { parseHocon } from "../../../public/agentes/runtime/hocon.js";

const NOW = new Date("2027-01-05T12:00:00Z");
const HOME: [number, number] = [-3.7038, 40.4168];
const MADRID = { id: "3117735", name: "Madrid", region: "Madrid", countryCode: "ES", coords: HOME };
const CARACAS = { id: "3646738", name: "Caracas", region: "Capital", countryCode: "VE", coords: [-66.87919, 10.48801] };

function fire(municipality: string, lon: number, lat: number, status = "active") {
  return {
    type: "Feature",
    geometry: { type: "Point", coordinates: [lon, lat] },
    properties: { municipality, province: "X", countryCode: "ES", status, lastDetectedAt: "2027-01-05T06:00:00Z" },
  };
}

const collection = {
  type: "FeatureCollection",
  meta: { latestDetectionAt: "2027-01-05T06:30:00Z", countryCode: "ES" },
  features: [
    fire("Lejos", 2.17, 41.38),
    fire("Cerca", -3.7, 40.5),
    fire("Media", -4.0, 40.0),
    fire("Muy lejos", -16.25, 28.46),
  ],
};

const json = (body: unknown) => new Response(JSON.stringify(body));

/** API simulada: guarda las direcciones pedidas. */
function api({
  places = async () => json({ kind: "found", place: MADRID }),
  fires = async () => json(collection),
}: { places?: () => Promise<Response>; fires?: () => Promise<Response> } = {}) {
  const urls: string[] = [];
  const fetchFn = async (url: string) => {
    urls.push(url);
    return url.startsWith("/api/places") ? places() : fires();
  };
  return { urls, fetchFn };
}

describe("FOCOS-2: cálculo de incendios cercanos", () => {
  it("ordena por distancia y devuelve como máximo 3", () => {
    const names = nearestFires(collection.features, HOME).map((f) => f.municipality);
    expect(names).toEqual(["Cerca", "Media", "Lejos"]);
  });

  it("redondea la ubicación que ve el asistente", () => {
    expect(approximate([-3.70379, 40.41678])).toEqual([-3.7, 40.4]);
    expect(approximate(null)).toBeNull();
  });

  it("con un incendio mal formado no lanza ni inventa", async () => {
    const { fetchFn } = api({ fires: async () => json({ ...collection, features: [{ type: "Feature" }] }) });
    const result = await checkFires({ place: "Madrid", fetchFn, now: NOW });
    expect(result).toMatchObject({ ok: false, code: "data" });
    expect(result.fires).toBeUndefined();
  });

  it("calcula la antigüedad del dato en horas enteras", async () => {
    const result = await checkFires({ place: "Madrid", fetchFn: api().fetchFn, now: NOW });
    expect(result.dataAgeHours).toBe(5);
    const { fetchFn } = api({ fires: async () => json({ ...collection, meta: { latestDetectionAt: null } }) });
    expect((await checkFires({ place: "Madrid", fetchFn, now: NOW })).dataAgeHours).toBeNull();
    const early = new Date("2027-01-05T06:29:00Z");
    expect((await checkFires({ place: "Madrid", fetchFn: api().fetchFn, now: early })).dataAgeHours).toBe(0);
  });

  it.each(["incendios", "lugares"])("si fallan los datos de %s no inventa incendios", async (which) => {
    const broken = [
      async () => new Response("no", { status: 500 }),
      async () => json({ hola: 1 }),
      async () => json(null),
      async () => new Response("<html>"),
      async () => Promise.reject(new Error("offline")),
    ];
    for (const reply of broken) {
      const { fetchFn } = api(which === "lugares" ? { places: reply } : { fires: reply });
      const result = await checkFires({ place: "Madrid", fetchFn, now: NOW });
      expect(result).toMatchObject({ ok: false, code: "data", reason: expect.any(String) });
      expect(result.fires).toBeUndefined();
    }
  });

  it("con incendios pasados pide status=all y lo marca", async () => {
    const { fetchFn, urls } = api();
    const result = await checkFires({ place: "Madrid", includePast: true, fetchFn, now: NOW });
    expect(urls.at(-1)).toContain("status=all");
    expect(result.includesPast).toBe(true);
    await checkFires({ place: "Madrid", fetchFn, now: NOW });
    expect(urls.at(-1)).not.toContain("status=all");
  });
});

describe("FOCOS-7: check_fires en cualquier lugar", () => {
  it("resuelve el nombre, pide los incendios cercanos y dice qué lugar ha usado", async () => {
    const { fetchFn, urls } = api({ places: async () => json({ kind: "found", place: CARACAS }) });
    const result = await checkFires({ place: "Caracas, Venezuela", fetchFn, now: NOW });
    expect(urls).toEqual(["/api/places?resolve=1&q=Caracas%2C%20Venezuela", "/api/fires?near=-66.9,10.5"]);
    expect(result.resolvedPlace).toEqual({ name: "Caracas", region: "Capital", countryCode: "VE" });
    expect(result.fires[0].countryCode).toBe("ES");
  });

  it("con un nombre ambiguo da los candidatos y no consulta incendios", async () => {
    const candidates = [MADRID, CARACAS];
    const { fetchFn, urls } = api({ places: async () => json({ kind: "ambiguous", candidates }) });
    const result = await checkFires({ place: "Valencia", fetchFn, now: NOW });
    expect(result).toMatchObject({ ok: false, code: "ambiguous" });
    expect(result.candidates[1]).toEqual({ id: "3646738", name: "Caracas", region: "Capital", countryCode: "VE" });
    expect(result.fires).toBeUndefined();
    expect(urls).toHaveLength(1);
  });

  it("con un lugar desconocido lo dice y no consulta incendios", async () => {
    const { fetchFn, urls } = api({ places: async () => json({ kind: "unknown" }) });
    expect(await checkFires({ place: "Xqzwkjh", fetchFn, now: NOW })).toMatchObject({ ok: false, code: "place" });
    expect(urls).toHaveLength(1);
  });

  it("con un país o una región pide una población y no consulta incendios", async () => {
    const { fetchFn, urls } = api({ places: async () => json({ kind: "area" }) });
    expect(await checkFires({ place: "Grecia", fetchFn, now: NOW })).toMatchObject({ ok: false, code: "area" });
    expect(urls).toHaveLength(1);
  });

  it.each([undefined, "", " a ", "a".repeat(81), "mi-ubicacion", "40.41678,-3.70379", "40.4N 3.7W", "40°25' N", "40, -3", "40º N", "40º25'12\" N 3º42'13\" W", "40 25 12 N 3 42 13 W", "lat 40 41678 lon 3 70379", "404167800370379", "8CGRCP8W+XX", "C7XQ+XF Madrid", "https://maps.app.goo.gl/x", "⁴⁰·⁴¹⁶⁸", "maps.app.goo.gl/AbC", "filled.count.soap"])("con el lugar «%s» no pide nada", async (place) => {
    const { fetchFn, urls } = api();
    expect(await checkFires({ place, fetchFn, now: NOW })).toMatchObject({ ok: false, code: "place" });
    expect(urls).toEqual([]);
  });

  it("con mi-ubicacion ninguna petición lleva más de un decimal ni busca el lugar", async () => {
    const exact: [number, number] = [-3.70379, 40.41678];
    const { fetchFn, urls } = api();
    const result = await checkFires({ place: "mi-ubicacion", location: exact, fetchFn, now: NOW });
    expect(urls).toEqual(["/api/fires?near=-3.7,40.4"]);
    expect(result.resolvedPlace).toEqual({ name: "mi-ubicacion", region: null, countryCode: "ES" });
  });

  it("la página mide desde el punto exacto y el asistente desde el redondeado", async () => {
    const location: [number, number] = [-3.7499, 40.4499];
    const fires = async () => json({ ...collection, features: [fire("Aquí", -3.7499, 40.4499)] });
    const ask = (coarse: boolean) =>
      checkFires({ place: "mi-ubicacion", location, coarse, fetchFn: api({ fires }).fetchFn, now: NOW });
    expect((await ask(false)).fires[0].distanceKm).toBe(0);
    expect((await ask(true)).fires[0].distanceKm).toBe(7);
  });

  it("no devuelve coordenadas y remite al número de emergencias local", async () => {
    const result = await checkFires({ place: "Madrid", fetchFn: api().fetchFn, now: NOW });
    expect(JSON.stringify(result)).not.toMatch(/coord|40\.4|-3\.7/);
    expect(result.notice).toMatch(/no es un aviso oficial.*número de emergencias local.*112 en España y el resto de la UE/i);
  });
});

describe("FOCOS-7: acción del sitio, sin página", () => {
  type Action = {
    inputSchema: { required: string[]; properties: { place: { enum?: string[] } } };
    execute: (args: object) => Promise<{ ok: boolean; code?: string; fires: { distanceKm: number }[] }>;
  };
  afterEach(() => vi.unstubAllGlobals());

  async function load() {
    vi.resetModules();
    const { state } = await import("../../../public/agentes/estado.js");
    const { registerActions } = await import("../../../public/agentes/site-actions.js");
    let action!: Action;
    registerActions({ register: (definition: Action) => (action = definition) });
    return { state, action };
  }

  it("se carga sin DOM, exige el lugar y no lo limita a una lista", async () => {
    expect(typeof document).toBe("undefined");
    const { action } = await load();
    expect(action.inputSchema.required).toEqual(["place"]);
    expect(action.inputSchema.properties.place.enum).toBeUndefined();
  });

  it("sin ubicación compartida rechaza mi-ubicacion", async () => {
    const { action } = await load();
    expect(await action.execute({ place: "mi-ubicacion" })).toMatchObject({ ok: false, code: "place" });
  });

  it("usa la ubicación redondeada y avisa a la página del resultado", async () => {
    const { state, action } = await load();
    const { fetchFn } = api({ fires: async () => json({ ...collection, features: [fire("Aquí", -3.7499, 40.4499)] }) });
    vi.stubGlobal("fetch", fetchFn);
    state.location = [-3.7499, 40.4499];
    const show = vi.fn();
    state.onQuery = () => show;
    const result = await action.execute({ place: "mi-ubicacion" });
    expect(result.fires[0].distanceKm).toBe(7);
    expect(show).toHaveBeenCalledWith(result);
  });

  it("un fallo al pintar no estropea la respuesta del asistente", async () => {
    const { state, action } = await load();
    vi.stubGlobal("fetch", api().fetchFn);
    vi.spyOn(console, "error").mockImplementation(() => {});
    state.onQuery = () => () => {
      throw new Error("pintar");
    };
    expect(await action.execute({ place: "Madrid" })).toMatchObject({ ok: true });
  });
});

describe("FOCOS-2: manifiesto y red", () => {
  const read = (name: string) => JSON.parse(readFileSync(`public/agentes/${name}`, "utf8"));

  it("publica dos agentes y el analista usa la acción del sitio", () => {
    const manifest = read("agent-manifest.json");
    expect(manifest.actions.agentTools).toEqual(["check_fires"]);
    const agents = read("focos.network.json").tools.filter(
      (tool: { instructions?: string }) => tool.instructions,
    );
    expect(agents.map((a: { name: string }) => a.name)).toEqual(["guia", "analista"]);
    expect(agents[1].tools).toContain("website_check_fires");
  });
  it("FOCOS-7: focos.network.json sale de focos.hocon", () => {
    const source = parseHocon(readFileSync("public/agentes/focos.hocon", "utf8")) as { tools: object[] };
    source.tools.push({ name: "website_check_fires", toolbox: "website_check_fires" });
    expect(read("focos.network.json")).toEqual(source);
  });

  it("FOCOS-7: la red no se limita a España y pide elegir si hay ambigüedad", () => {
    const network = read("focos.network.json");
    const text = JSON.stringify([network, read("agent-manifest.json").networks]);
    expect(text).not.toMatch(/in Spain[.\"]|Spanish|province capital/i);
    expect(text).toMatch(/local emergency number/i);
    const [guia, analista] = network.tools;
    expect(guia.instructions).toMatch(/several places.*ask which one/i);
    expect(guia.instructions).toMatch(/country or a region is not a place/i);
    expect(guia.instructions).toMatch(/name, region and country/);
    expect(analista.instructions).toMatch(/candidates/);
  });
});
