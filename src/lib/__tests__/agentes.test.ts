import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { approximate, checkFires, nearestFires } from "../../../public/agentes/incendios.js";

const NOW = new Date("2027-01-05T12:00:00Z");
const HOME: [number, number] = [-3.7038, 40.4168];

function fire(municipality: string, lon: number, lat: number, status = "active") {
  return {
    type: "Feature",
    geometry: { type: "Point", coordinates: [lon, lat] },
    properties: { municipality, province: "X", status, lastDetectedAt: "2027-01-05T06:00:00Z" },
  };
}

const collection = {
  type: "FeatureCollection",
  meta: { latestDetectionAt: "2027-01-05T06:30:00Z" },
  features: [
    fire("Lejos", 2.17, 41.38),
    fire("Cerca", -3.7, 40.5),
    fire("Media", -4.0, 40.0),
    fire("Muy lejos", -16.25, 28.46),
  ],
};

const ok = (body: unknown) => async () => new Response(JSON.stringify(body));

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
    const broken = { ...collection, features: [{ type: "Feature" }] };
    const result = await checkFires({ origin: HOME, fetchFn: ok(broken), now: NOW });
    expect(result.ok).toBe(false);
    expect(result.fires).toBeUndefined();
  });

  it("calcula la antigüedad del dato en horas enteras", async () => {
    const result = await checkFires({ origin: HOME, fetchFn: ok(collection), now: NOW });
    expect(result.dataAgeHours).toBe(5);
    const empty = { ...collection, meta: { latestDetectionAt: null } };
    const without = await checkFires({ origin: HOME, fetchFn: ok(empty), now: NOW });
    expect(without.dataAgeHours).toBeNull();
  });

  it("no devuelve coordenadas y remite al 112", async () => {
    const result = await checkFires({ origin: HOME, fetchFn: ok(collection), now: NOW });
    expect(JSON.stringify(result)).not.toMatch(/coordinates|40\.4168|-3\.70/);
    expect(result.notice).toContain("112");
  });

  it.each([
    ["error HTTP", async () => new Response("no", { status: 500 })],
    ["otra forma", ok({ hola: 1 })],
    ["red caída", async () => Promise.reject(new Error("offline"))],
  ])("con %s no inventa incendios", async (_name, fetchFn) => {
    const result = await checkFires({ origin: HOME, fetchFn, now: NOW });
    expect(result.ok).toBe(false);
    expect(result.reason).toBeTruthy();
    expect(result.fires).toBeUndefined();
  });

  it("sin ubicación no consulta", async () => {
    let calls = 0;
    const fetchFn = async () => {
      calls += 1;
      return new Response("{}");
    };
    const result = await checkFires({ origin: null, fetchFn, now: NOW });
    expect(result.ok).toBe(false);
    expect(calls).toBe(0);
  });

  it("con incendios pasados pide status=all y lo marca", async () => {
    let url = "";
    const fetchFn = async (input: string) => {
      url = input;
      return new Response(JSON.stringify(collection));
    };
    const result = await checkFires({ origin: HOME, includePast: true, fetchFn, now: NOW });
    expect(url).toContain("status=all");
    expect(result.includesPast).toBe(true);
  });
});

describe("FOCOS-2: acción del sitio", () => {
  it("exige el lugar y pide la ubicación redondeada", async () => {
    const query = vi.fn(async () => ({ ok: true }));
    vi.doMock("../../../public/agentes/script.js", () => ({ App: { page: { query } } }));
    const { registerActions } = await import("../../../public/agentes/site-actions.js");
    let action!: { inputSchema: { required: string[] }; execute: (args: object) => Promise<unknown> };
    registerActions({ register: (definition: typeof action) => (action = definition) });
    expect(action.inputSchema.required).toEqual(["place"]);
    await action.execute({ place: "mi-ubicacion" });
    expect(query).toHaveBeenCalledWith({ place: "mi-ubicacion", coarse: true });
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
});
