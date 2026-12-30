import { describe, expect, it } from "vitest";
import { findPlaceById, nearestPlace, resolvePlace, searchPlaces } from "../places";

describe("FOCOS-7: búsqueda de lugares", () => {
  it.each([
    ["Londres", "London", "GB"],
    ["london", "London", "GB"],
    ["sao paulo", "São Paulo", "BR"],
    ["  SÃO   Paulo ", "São Paulo", "BR"],
    ["Sevilla", "Sevilla", "ES"],
    ["tokio", "Tokyo", "JP"],
  ])("«%s» encuentra %s", (query, name, countryCode) => {
    expect(searchPlaces(query)[0]).toMatchObject({ name, countryCode });
  });

  it("devuelve como máximo 8 lugares, con id, región y coordenadas", () => {
    const places = searchPlaces("san");
    expect(places).toHaveLength(8);
    expect(places[0]).toEqual({
      id: expect.stringMatching(/^\d+$/),
      name: expect.any(String),
      region: expect.any(String),
      countryCode: expect.stringMatching(/^[A-Z]{2}$/),
      coords: [expect.any(Number), expect.any(Number)],
    });
  });

  it("no inventa lugares", () => {
    expect(searchPlaces("xqzwkjh")).toEqual([]);
    expect(searchPlaces("   ")).toEqual([]);
  });

  it("resuelve sin preguntar cuando un lugar es claramente el mayor", () => {
    expect(resolvePlace("Paris")).toMatchObject({ kind: "found", place: { countryCode: "FR" } });
    expect(resolvePlace("Madrid")).toMatchObject({ kind: "found", place: { countryCode: "ES" } });
  });

  it("pide elegir cuando el nombre es ambiguo", () => {
    const result = resolvePlace("Valencia");
    if (result.kind !== "ambiguous") throw new Error(result.kind);
    expect(result.candidates.length).toBeLessThanOrEqual(5);
    expect(result.candidates.map((c) => c.countryCode)).toEqual(expect.arrayContaining(["ES", "VE"]));
  });

  it.each([
    ["Valencia, Venezuela", "VE"],
    ["Valencia, España", "ES"],
    ["Valencia, Spain", "ES"],
    ["Valencia, es", "ES"],
    ["Paris, Texas", "US"],
    ["Paris, Texas, USA", "US"],
    ["London, UK", "GB"],
    ["Istanbul, Turkey", "TR"],
    ["Prague, Czech Republic", "CZ"],
    ["Praga, República Checa", "CZ"],
    ["Dubai, UAE", "AE"],
    ["Abidjan, Ivory Coast", "CI"],
    ["Seoul, South Korea", "KR"],
    ["Nueva York, EE. UU.", "US"],
  ])("«%s» usa el país o la región para decidir", (query, countryCode) => {
    expect(resolvePlace(query)).toMatchObject({ kind: "found", place: { countryCode } });
  });

  it("no da por bueno un nombre a medias", () => {
    expect(resolvePlace("Madr").kind).toBe("unknown");
  });

  it.each([["Madrid, Japón", "ES"], ["Los Angeles, CA", "US"], ["Sevilla, Andalucía", "ES"]])(
    "«%s»: si la región o el país no encaja, da candidatos en vez de elegir",
    (query, countryCode) => {
      const result = resolvePlace(query);
      if (result.kind !== "ambiguous") throw new Error(result.kind);
      expect(result.candidates[0].countryCode).toBe(countryCode);
    },
  );

  it.each([["Zaragoza", "ES"], ["Tortosa", "ES"], ["Rome", "IT"], ["Roma", "IT"], ["Londres", "GB"], ["New York", "US"]])(
    "«%s» no se confunde con una ciudad que solo lo tiene como nombre alternativo",
    (query, countryCode) => {
      const result = resolvePlace(query);
      expect(result.kind === "found" ? result.place.countryCode : result.kind === "ambiguous" && result.candidates[0].countryCode).toBe(countryCode);
      if (result.kind === "ambiguous") expect(result.candidates.map((c) => c.name)).not.toContain("Tijuana");
    },
  );

  it.each([["Arrecife", ["Arrecife", "Recife"]], ["Pekin", ["Pekin", "Beijing"]], ["Florencia", ["Florencia", "Florence"]]])(
    "«%s» pregunta si también es el nombre de una ciudad mucho mayor",
    (query, names) => {
      const result = resolvePlace(query);
      if (result.kind !== "ambiguous") throw new Error(result.kind);
      expect(result.candidates.map((c) => c.name)).toEqual(expect.arrayContaining(names));
    },
  );

  it("no da dos candidatos que se leen igual", () => {
    for (const query of ["Tabuk", "Springfield", "San Isidro", "Santa Cruz"]) {
      const result = resolvePlace(query);
      const labels = result.kind === "ambiguous" ? result.candidates.map((c) => [c.name, c.region, c.countryCode].join()) : [];
      expect(new Set(labels).size).toBe(labels.length);
    }
  });

  it("no se atasca con muchas zonas repetidas", () => {
    expect(resolvePlace("Madrid,es,es,es,es,es")).toMatchObject({ kind: "found", place: { countryCode: "ES" } });
    expect(resolvePlace("Madrid,a,b,c,d").kind).toBe("unknown");
  });

  it("acepta un id", () => {
    const [valencia] = searchPlaces("Valencia, España");
    expect(findPlaceById(valencia.id)).toEqual(valencia);
    expect(resolvePlace(valencia.id)).toEqual({ kind: "found", place: valencia });
    expect(findPlaceById("0")).toBeNull();
  });

  it("encuentra la población más cercana, también junto al meridiano 180", () => {
    expect(nearestPlace(-33.9, 151.2)?.place.countryCode).toBe("AU");
    expect(nearestPlace(-16.8, -179.99)?.place.countryCode).toBe("FJ");
  });
});
