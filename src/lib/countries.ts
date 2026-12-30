import boxes from "../data/country-bounds.json";
import type { Bounds } from "./fire-view";

/** Encuadre de un país, sin sus territorios lejanos. Ver scripts/generar-paises.mjs. */
export function countryBounds(code: string | null): Bounds | null {
  if (!code || !Object.hasOwn(boxes, code)) return null;
  const [west, south, east, north] = (boxes as Record<string, number[]>)[code];
  return { west, south, east, north };
}
