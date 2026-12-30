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
  ])("«%s» usa el país o la región para decidir", (query, countryCode) => {
    expect(resolvePlace(query)).toMatchObject({ kind: "found", place: { countryCode } });
  });

  it("no da por bueno un nombre a medias ni una región que no encaja", () => {
    expect(resolvePlace("Madr").kind).toBe("unknown");
    expect(resolvePlace("Madrid, Japón").kind).toBe("unknown");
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
