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

// Formas habituales que no son ni el código ni el nombre oficial, ya normalizadas.
const COUNTRY_ALIASES: Record<string, string> = {
  uk: "GB", usa: "US", "u s a": "US", eeuu: "US", "ee uu": "US", "united states of america": "US",
  turkey: "TR", "czech republic": "CZ", "republica checa": "CZ", uae: "AE", eau: "AE",
  "ivory coast": "CI", korea: "KR", holland: "NL", holanda: "NL", burma: "MM", birmania: "MM",
  "cape verde": "CV", macedonia: "MK", swaziland: "SZ",
};
const MAX_AREAS = 3;
const countryNames = ["es", "en"].map((lang) => new Intl.DisplayNames([lang], { type: "region" }));
const areasByCountry = new Map<string, Set<string>>();

function countryAreas(code: string): Set<string> {
  let areas = areasByCountry.get(code);
  if (!areas) {
    areas = new Set([code, ...countryNames.map((names) => names.of(code) ?? "")].map(normalize));
    areasByCountry.set(code, areas);
  }
  return areas;
}

function inArea({ place }: Entry, area: string): boolean {
  if (Object.hasOwn(COUNTRY_ALIASES, area) && COUNTRY_ALIASES[area] === place.countryCode) return true;
  return countryAreas(place.countryCode).has(area) || normalize(place.region) === area;
}

/** «Valencia, Venezuela» busca «valencia» y pide que la región o el país sea «venezuela». */
function parse(query: string): { name: string; areas: string[] } {
  const [name, ...rest] = query.split(",").map(normalize);
  return { name, areas: [...new Set(rest.filter(Boolean))] };
}

export function searchPlaces(query: string): Place[] {
  const { name, areas } = parse(query);
  if (!name || areas.length > MAX_AREAS) return [];
  const exact: Entry[] = [];
  const partial: Entry[] = [];
  for (const entry of data().entries) {
    const isExact = entry.names.includes(name);
    if (!isExact && !entry.names.some((n) => n.startsWith(name))) continue;
    if (areas.every((area) => inArea(entry, area))) (isExact ? exact : partial).push(entry);
  }
  return [...exact, ...partial].slice(0, MAX_RESULTS).map((entry) => entry.place);
}

export function findPlaceById(id: string): Place | null {
  return data().byId.get(id)?.place ?? null;
}

/**
 * Lugares que comparten nombre de verdad. GeoNames mezcla traducciones («Londres»)
 * con nombres antiguos o parecidos: Tijuana figura también como «Zaragoza».
 */
function sameName(name: string, matches: Entry[]): Entry[] {
  const inTitle = (entry: Entry) => ` ${entry.names[0]} `.includes(` ${name} `);
  const largest = (entries: Entry[]) => entries.filter((e) => e.population >= entries[0].population * AMBIGUOUS_RATIO);

  const own = matches.filter(inTitle);
  const other = matches.filter((entry) => !inTitle(entry));
  if (own.length === 0) return largest(other);

  const looksAlike = (entry: Entry) => entry.names[0].slice(0, 3) === name.slice(0, 3);
  const muchLarger = (entry: Entry) => own[0].population < entry.population * AMBIGUOUS_RATIO;
  // «Roma» es la de Italia aunque haya otra Roma pequeña.
  const translated = other.filter((entry) => looksAlike(entry) && muchLarger(entry));
  if (translated.length > 0) return largest(translated);
  const rivals = other.filter((entry) => muchLarger(entry) || (looksAlike(entry) && entry.population >= own[0].population * AMBIGUOUS_RATIO));
  return [...largest(own), ...rivals];
}

/** Un único lugar para un nombre o un id, o los candidatos si no está claro. */
export function resolvePlace(query: string): Resolution {
  const byId = findPlaceById(query.trim());
  if (byId) return { kind: "found", place: byId };
  const { name, areas } = parse(query);
  if (!name || areas.length > MAX_AREAS) return { kind: "unknown" };

  const named = data().entries.filter((entry) => entry.names.includes(name));
  const inAreas = named.filter((entry) => areas.every((area) => inArea(entry, area)));
  if (named.length === 0) return { kind: "unknown" };
  // El nombre existe, pero no en esa región o país: se pregunta, no se elige.
  const matches = sameName(name, inAreas.length > 0 ? inAreas : named).map((entry) => entry.place);
  if (inAreas.length > 0 && matches.length === 1) return { kind: "found", place: matches[0] };

  const labels = new Set<string>();
  const candidates = matches.filter(({ name: title, region, countryCode }) => {
    const label = `${title}|${region}|${countryCode}`;
    return !labels.has(label) && labels.add(label);
  });
  return { kind: "ambiguous", candidates: candidates.slice(0, MAX_CANDIDATES) };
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
