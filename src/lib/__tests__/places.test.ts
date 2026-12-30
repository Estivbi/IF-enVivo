import { describe, expect, it } from "vitest";
import rows from "../../data/places.json";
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
    ["Yangon, Myanmar", "MM"],
    ["Gaza, Palestine", "PS"],
    ["Kinshasa, Congo", "CD"],
    ["Sarajevo, Bosnia and Herzegovina", "BA"],
    ["Moscow, Russian Federation", "RU"],
    ["Los Angeles, CA", "US"],
    ["Portland, OR", "US"],
    ["Washington, DC", "US"],
    ["Kowloon, Hong Kong", "HK"],
    ["Toledo, Castilla-La Mancha, España", "ES"],
    ["Córdoba, Andalucía, España", "ES"],
    ["Lexington, Kentucky", "US"],
    ["Sevilla, Andalucía", "ES"],
    ["Perth Australia", "AU"],
    ["Valencia (Venezuela)", "VE"],
    ["San José Costa Rica", "CR"],
  ])("«%s» usa el país o la región para decidir", (query, countryCode) => {
    expect(resolvePlace(query)).toMatchObject({ kind: "found", place: { countryCode } });
  });

  it("no da por bueno un nombre a medias", () => {
    expect(resolvePlace("Madr").kind).toBe("unknown");
  });

  it.each([["Madrid, Japón", "ES"], ["Sevilla, Andaluzia", "ES"]])(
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

  it.each([
    ["Gerona", ["PH", "ES"]],
    ["Lérida", ["CO", "ES"]],
    ["Paradise, CA", ["CA", "US"]],
    ["Salem, IN", ["IN", "US"]],
    ["Berga", ["ES", "NO"]],
    ["Monterey", ["MX", "US"]],
  ])("«%s» puede ser de dos países: pregunta", (query, countries) => {
    const result = resolvePlace(query);
    if (result.kind !== "ambiguous") throw new Error(result.kind);
    expect(result.candidates.map((c) => c.countryCode)).toEqual(expect.arrayContaining(countries));
  });

  it.each(["Canadá", "Grecia", "Greece", "Australia", "Chile", "Ucrania", "India", "Marruecos", "Portugal", "UK", "Andalucía", "Asturias", "Arizona", "Florida", "Colombia", "Cataluña", "La Gomera", "La Palma", "La Palma, España", "La Palma, Canarias", "Formentera", "Ruanda", "Benín", "Tonga", "Aruba", "the Netherlands", "Great Britain", "África", "Andalucía, España", "Galicia, Spain", "Sicily, Italy", "California, USA"])(
    "«%s» es un país o una región: pide una población en vez de elegir un pueblo de otro sitio",
    (query) => expect(resolvePlace(query)).toEqual({ kind: "area" }),
  );

  it.each([["México", "MX"], ["Panamá", "PA"], ["Singapur", "SG"], ["Túnez", "TN"], ["Luxemburgo", "LU"], ["Washington", "US"], ["Murcia", "ES"], ["Madrid", "ES"], ["Buenos Aires", "AR"], ["Kuwait", "KW"], ["New York", "US"], ["Quebec", "CA"]])(
    "«%s» también es una ciudad de ese país o región",
    (query, countryCode) => expect(resolvePlace(query)).toMatchObject({ kind: "found", place: { countryCode } }),
  );

  // «Santa Elena» es el nombre corriente de muchas poblaciones, además del de la isla.
  it("ningún país, en español ni en inglés, da un lugar de otro país", () => {
    const codes = new Set((rows as unknown as [number, string, string, string][]).map((row) => row[3]));
    const wrong = ["es", "en"].flatMap((lang) => {
      const names = new Intl.DisplayNames([lang], { type: "region" });
      return [...codes].filter((code) => {
        const result = resolvePlace(names.of(code) ?? "");
        return result.kind === "found" && result.place.countryCode !== code;
      }).map((code) => names.of(code));
    });
    expect(wrong).toEqual(["Santa Elena"]);
  }, 30_000);

  it.each([["New York, USA", "New York City"], ["Madrid, Spain", "Madrid"], ["Florida, Uruguay", "Florida"], ["Córdoba, Argentina", "Córdoba"], ["Ibiza, Baleares", "Ibiza"]])(
    "«%s» es la ciudad, aunque la región se llame igual",
    (query, name) => expect(resolvePlace(query)).toMatchObject({ kind: "found", place: { name } }),
  );

  it("«Granada» es la ciudad, no el país del Caribe", () => {
    const result = resolvePlace("Granada");
    expect(result.kind === "ambiguous" && result.candidates[0].countryCode).toBe("ES");
  });

  it.each(["León", "Guadalajara", "Cuenca", "Mérida"])("«%s» pregunta y ofrece la de España", (query) => {
    const result = resolvePlace(query);
    if (result.kind !== "ambiguous") throw new Error(result.kind);
    expect(result.candidates.map((c) => c.countryCode)).toContain("ES");
  });

  it.each([["Sevilla", "ES"], ["Madrid", "ES"], ["London", "GB"], ["Paris", "FR"], ["Perth", "AU"], ["Los Angeles", "US"], ["Boston", "US"], ["San Francisco", "US"], ["Zaragoza", "ES"]])(
    "«%s» sigue sin preguntar",
    (query, countryCode) => expect(resolvePlace(query)).toMatchObject({ kind: "found", place: { countryCode } }),
  );

  it("la ciudad mucho mayor sale entre los candidatos", () => {
    const result = resolvePlace("Filadelfia");
    if (result.kind !== "ambiguous") throw new Error(result.kind);
    expect(result.candidates.map((c) => c.name)).toContain("Philadelphia");
  });

  // El asistente repite la consulta con el nombre, la región y el país del candidato elegido.
  it("un lugar con su región y su país se resuelve sin volver a preguntar", () => {
    const country = new Intl.DisplayNames(["en"], { type: "region" });
    const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "");
    const stuck = (rows as unknown as [number, string, string, string][])
      .filter((_, i) => i % 40 === 0)
      .map(([, name, region, code]) => ({ query: [name, region, country.of(code)].filter(Boolean).join(", "), name, region, code }))
      .filter(({ query, name, region, code }) => {
        const result = resolvePlace(query);
        return result.kind !== "found" || plain(result.place.name) !== plain(name) || result.place.region !== region || result.place.countryCode !== code;
      });
    expect(stuck).toEqual([]);
  }, 30_000);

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
