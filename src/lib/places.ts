import rows from "../data/places.json";
import { haversineKm } from "./geo";
import { SpatialGrid } from "./spatial-grid";

// Datos de GeoNames (CC BY 4.0), ordenados por población. Ver scripts/generar-lugares.mjs.
type Row = [
  id: number,
  name: string,
  region: string,
  countryCode: string,
  lat: number,
  lon: number,
  population: number,
  otherNames: string,
];

export type Place = {
  id: string;
  name: string;
  region: string;
  countryCode: string;
  /** [lon, lat] */
  coords: [number, number];
};

export type Nearest = { place: Place; distanceKm: number };

type Entry = { place: Place; population: number; names: string[] };

export type Resolution =
  | { kind: "found"; place: Place }
  | { kind: "ambiguous"; candidates: Place[] }
  | { kind: "unknown" };

const MAX_RESULTS = 8;
const MAX_CANDIDATES = 5;
// Con menos de una décima parte de la población del mayor, no hay duda de cuál es.
const AMBIGUOUS_RATIO = 0.1;

/** Igual que en scripts/generar-lugares.mjs. */
function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

let cache: { entries: Entry[]; byId: Map<string, Entry> } | null = null;

function data() {
  if (cache) return cache;
  const entries = (rows as unknown as Row[]).map(([id, name, region, countryCode, lat, lon, population, others]) => ({
    place: { id: String(id), name, region, countryCode, coords: [lon, lat] as [number, number] },
    population,
    names: [normalize(name), ...(others ? others.split("|") : [])],
  }));
  cache = { entries, byId: new Map(entries.map((entry) => [entry.place.id, entry])) };
  return cache;
}

// Formas habituales que no son ni el código ni el nombre oficial.
const COUNTRY_ALIASES: Record<string, string> = { uk: "GB", usa: "US" };
const countryNames = ["es", "en"].map((lang) => new Intl.DisplayNames([lang], { type: "region" }));

function inArea({ place }: Entry, area: string): boolean {
  if (COUNTRY_ALIASES[area] === place.countryCode) return true;
  const names = [place.region, place.countryCode, ...countryNames.map((n) => n.of(place.countryCode) ?? "")];
  return names.some((name) => normalize(name) === area);
}

/** «Valencia, Venezuela» busca «valencia» y exige que la región o el país sea «venezuela». */
function match(query: string): { exact: Entry[]; partial: Entry[] } {
  const [name, ...rest] = query.split(",").map(normalize);
  const areas = rest.filter(Boolean);
  const exact: Entry[] = [];
  const partial: Entry[] = [];
  if (!name) return { exact, partial };
  for (const entry of data().entries) {
    const isExact = entry.names.includes(name);
    if (!isExact && !entry.names.some((n) => n.startsWith(name))) continue;
    if (!areas.every((area) => inArea(entry, area))) continue;
    (isExact ? exact : partial).push(entry);
  }
  return { exact, partial };
}

export function searchPlaces(query: string): Place[] {
  const { exact, partial } = match(query);
  return [...exact, ...partial].slice(0, MAX_RESULTS).map((entry) => entry.place);
}

export function findPlaceById(id: string): Place | null {
  return data().byId.get(id)?.place ?? null;
}

/** Un único lugar para un nombre o un id, o los candidatos si no está claro. */
export function resolvePlace(query: string): Resolution {
  const byId = findPlaceById(query.trim());
  if (byId) return { kind: "found", place: byId };
  const [largest, ...others] = match(query).exact;
  if (!largest) return { kind: "unknown" };
  const rivals = others.filter((other) => other.population >= largest.population * AMBIGUOUS_RATIO);
  if (rivals.length === 0) return { kind: "found", place: largest.place };
  return { kind: "ambiguous", candidates: [largest, ...rivals].slice(0, MAX_CANDIDATES).map((entry) => entry.place) };
}

const NEAR_KM = 100;
// En zonas despobladas: evita recorrer todo el listado por cada incendio.
const FAR_KM = 1000;
const grids = new Map<string, SpatialGrid<Entry>>();

function gridFor(cellKm: number, countryCode = ""): SpatialGrid<Entry> {
  const key = `${cellKm}${countryCode}`;
  let grid = grids.get(key);
  if (!grid) {
    const entries = data().entries.filter((e) => !countryCode || e.place.countryCode === countryCode);
    grid = new SpatialGrid(entries, ({ place: { coords } }) => ({ lat: coords[1], lon: coords[0] }), cellKm);
    grids.set(key, grid);
  }
  return grid;
}

/** Población más cercana, esté donde esté. */
export function nearestPlace(lat: number, lon: number): Nearest | null {
  const close = nearestWithin(lat, lon, NEAR_KM) ?? nearestWithin(lat, lon, FAR_KM);
  if (close) return close;
  let best: Nearest | null = null;
  for (const { place } of data().entries) {
    const distanceKm = haversineKm({ lat, lon }, { lat: place.coords[1], lon: place.coords[0] });
    if (distanceKm < (best?.distanceKm ?? Infinity)) best = { place, distanceKm };
  }
  return best;
}

/** Población más cercana a `radiusKm` o menos (1.000 como máximo), de un país si se indica. */
export function nearestWithin(
  lat: number,
  lon: number,
  radiusKm: number,
  countryCode?: string,
): Nearest | null {
  let best: Nearest | null = null;
  for (const { item, distanceKm } of gridFor(radiusKm <= NEAR_KM ? NEAR_KM : FAR_KM, countryCode).within({ lat, lon }, radiusKm)) {
    if (!best || distanceKm < best.distanceKm) best = { place: item.place, distanceKm };
  }
  return best;
}
