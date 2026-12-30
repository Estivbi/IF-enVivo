import { describe, expect, it } from "vitest";
import { MESSAGES, pickLocale } from "@/lib/i18n";

const shape = (value: unknown): unknown =>
  Array.isArray(value)
    ? value.map(shape)
    : value && typeof value === "object"
      ? Object.fromEntries(Object.entries(value).map(([key, v]) => [key, shape(v)]))
      : typeof value;

const texts = (value: unknown): string[] =>
  typeof value === "string"
    ? [value]
    : typeof value === "function"
      ? [String((value as (...args: string[]) => unknown)("1", "2", "3"))]
      : value && typeof value === "object"
        ? Object.values(value).flatMap(texts)
        : [];

describe("FOCOS-6: idioma", () => {
  it("manda ?lang=, después lo elegido antes y después el navegador", () => {
    expect(pickLocale("en", "es", "es-ES")).toBe("en");
    expect(pickLocale(null, "es", "en-US")).toBe("es");
    expect(pickLocale("fr", undefined, "es-MX,es;q=0.9,en;q=0.8")).toBe("es");
  });

  it("usa el inglés si el navegador no está en español", () => {
    expect(pickLocale(null, undefined, "hi-IN,hi;q=0.9,es;q=0.5")).toBe("en");
    expect(pickLocale(null, undefined, null)).toBe("en");
  });

  it("los dos idiomas tienen los mismos textos", () => {
    expect(shape(MESSAGES.en)).toEqual(shape(MESSAGES.es));
  });

  it("no queda español en los textos en inglés", () => {
    for (const text of texts(MESSAGES.en)) {
      expect(text).not.toMatch(/[áéíóúñ¿¡]|\b(incendios?|satélite|mapa|lugar|está|datos)\b/i);
    }
  });
});
