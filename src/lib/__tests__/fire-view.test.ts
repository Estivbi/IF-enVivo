import { describe, expect, it } from "vitest";
import {
  answerFor,
  circle,
  emergencyNumber,
  flameScale,
  nearParam,
  viewParam,
} from "@/lib/fire-view";
import { countryBounds } from "@/lib/countries";
import type { FireEventFeature } from "@/lib/types";

function fire(name: string, lon: number, lat: number, status: "active" | "inactive" = "active"): FireEventFeature {
  return {
    type: "Feature",
    geometry: { type: "Point", coordinates: [lon, lat] },
    properties: {
      id: name, name, municipality: name, province: null, countryCode: "AU", status, pointCount: 3,
      maxFrp: 10, sumFrp: 20, estHectares: null, desc: "",
      firstDetectedAt: "2027-01-05T00:00:00Z", lastDetectedAt: "2027-01-05T06:00:00Z", updatedAt: "2027-01-05T06:00:00Z",
    },
  };
}

const PERTH: [number, number] = [115.8614, -31.9522];

describe("FOCOS-6: magnitud", () => {
  it("la llama crece con las detecciones, entre 3 y 30", () => {
    expect(flameScale(12)).toBeGreaterThan(flameScale(3));
    expect(flameScale(30)).toBeGreaterThan(flameScale(12));
    expect(flameScale(400)).toBe(flameScale(30));
    expect(flameScale(1)).toBe(flameScale(3));
  });
});

describe("FOCOS-6: zona que se pide a la API", () => {
  it("redondea hacia fuera a grados enteros", () => {
    expect(viewParam({ west: -9.4, south: 35.2, east: 4.1, north: 43.9 })).toBe("-10,35,5,44");
  });

  it("pide el mundo entero si se ve la vuelta completa", () => {
    expect(viewParam({ west: -250, south: -89, east: 190, north: 89 })).toBe("-180,-90,180,90");
  });

  it("cruza el meridiano 180", () => {
    expect(viewParam({ west: 170.5, south: -20, east: 185.2, north: -10 })).toBe("170,-20,-174,-10");
  });

  it("no envía más de un decimal de la posición", () => {
    expect(nearParam([-3.70379, 40.41678])).toBe("-3.7,40.4");
  });
});

describe("FOCOS-6: respuesta para un lugar", () => {
  it("da el activo más cercano y el siguiente, con la distancia desde el punto exacto", () => {
    const answer = answerFor(PERTH, [
      fire("Bunbury", 115.64, -33.33),
      fire("Apagado", 115.9, -31.9, "inactive"),
      fire("Northam", 116.67, -31.65),
    ]);
    expect(answer?.nearest.feature.properties.name).toBe("Northam");
    expect(Math.round(answer!.nearest.km)).toBe(83);
    expect(answer?.next?.feature.properties.name).toBe("Bunbury");
    expect(answer?.close).toBe(true);
  });

  it("avisa de que no hay ninguno a menos de 100 km", () => {
    expect(answerFor(PERTH, [fire("Bunbury", 115.64, -33.33)])?.close).toBe(false);
  });

  it("sin incendios activos no inventa ninguno", () => {
    expect(answerFor(PERTH, [fire("Apagado", 115.9, -31.9, "inactive")])).toBeNull();
  });

  it("los anillos miden lo que dicen", () => {
    const ring = circle(PERTH, 100);
    expect(ring).toHaveLength(65);
    const [lon, lat] = ring[0];
    expect(lon).toBeCloseTo(PERTH[0], 5);
    expect((lat - PERTH[1]) * 111.19).toBeCloseTo(100, 0);
  });
});

describe("FOCOS-6: país", () => {
  it("solo cita el 112 en la UE", () => {
    expect(["ES", "GR", "FR"].map(emergencyNumber)).toEqual(["112", "112", "112"]);
    expect(["AU", "US", "GB", null].map(emergencyNumber)).toEqual([null, null, null, null]);
  });

  it("también en los territorios de la UE con código propio donde está comprobado", () => {
    expect(["AX", "GF", "GP", "RE", "YT"].map(emergencyNumber)).toEqual(Array(5).fill("112"));
    // Saint-Martin anuncia el 18 y el 911; de Martinica no hay fuente que lo confirme.
    expect(["MF", "MQ"].map(emergencyNumber)).toEqual([null, null]);
  });

  it("encuadra España sin Canarias y no conoce un código inventado", () => {
    const { west, south, east, north } = countryBounds("ES")!;
    expect(west).toBeGreaterThan(-11);
    expect(south).toBeGreaterThan(34);
    expect(east).toBeLessThan(6);
    expect(north).toBeLessThan(45);
    expect(countryBounds("ZZ")).toBeNull();
    expect(countryBounds(null)).toBeNull();
    expect(countryBounds("toString")).toBeNull();
  });
});
