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

type Entry = { place: Place; population: number; names: string[]; region: string };

export type Resolution =
  | { kind: "found"; place: Place }
  | { kind: "ambiguous"; candidates: Place[] }
  /** Un país o una región: hace falta una población. */
  | { kind: "area" }
  | { kind: "unknown" };

const MAX_RESULTS = 8;
const MAX_CANDIDATES = 5;
// Con menos de una décima parte de la población del mayor, no hay duda de cuál es.
const AMBIGUOUS_RATIO = 0.1;
// En España, una veinticincoava parte: «León», «Cuenca» o «Mérida» también son las de aquí.
const SPAIN_RATIO = 0.04;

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
    region: normalize(region),
    names: [normalize(name), ...(others ? others.split("|") : [])],
  }));
  cache = { entries, byId: new Map(entries.map((entry) => [entry.place.id, entry])) };
  return cache;
}

// Formas habituales que no son ni el código ni el nombre oficial, ya normalizadas.
const COUNTRY_ALIASES: Record<string, string[]> = {
  uk: ["GB"], "great britain": ["GB"], "gran bretana": ["GB"], usa: ["US"], "u s a": ["US"], eeuu: ["US"], "ee uu": ["US"], "united states of america": ["US"],
  turkey: ["TR"], "czech republic": ["CZ"], "republica checa": ["CZ"], uae: ["AE"], eau: ["AE"],
  "ivory coast": ["CI"], korea: ["KR"], holland: ["NL"], holanda: ["NL"], "cape verde": ["CV"],
  macedonia: ["MK"], swaziland: ["SZ"], myanmar: ["MM"], burma: ["MM"], birmania: ["MM"],
  "hong kong": ["HK"], macau: ["MO"], macao: ["MO"], palestine: ["PS"], palestina: ["PS"],
  congo: ["CD", "CG"], "russian federation": ["RU"], "bosnia and herzegovina": ["BA"],
  "trinidad and tobago": ["TT"], "antigua and barbuda": ["AG"],
};
const US_STATES: Record<string, string> = {
  al: "alabama", ak: "alaska", az: "arizona", ar: "arkansas", ca: "california", co: "colorado", ct: "connecticut",
  de: "delaware", dc: "district of columbia", fl: "florida", ga: "georgia", hi: "hawaii", id: "idaho", il: "illinois",
  in: "indiana", ia: "iowa", ks: "kansas", ky: "kentucky", la: "louisiana", me: "maine", md: "maryland",
  ma: "massachusetts", mi: "michigan", mn: "minnesota", ms: "mississippi", mo: "missouri", mt: "montana",
  ne: "nebraska", nv: "nevada", nh: "new hampshire", nj: "new jersey", nm: "new mexico", ny: "new york",
  nc: "north carolina", nd: "north dakota", oh: "ohio", ok: "oklahoma", or: "oregon", pa: "pennsylvania",
  ri: "rhode island", sc: "south carolina", sd: "south dakota", tn: "tennessee", tx: "texas", ut: "utah",
  vt: "vermont", va: "virginia", wa: "washington", wv: "west virginia", wi: "wisconsin", wy: "wyoming",
};
// Los nombres en español de las regiones y las islas que GeoNames da en inglés.
const SPANISH_REGIONS: Record<string, string> = {
  andalucia: "andalusia", aragon: "aragon", baleares: "balearic islands", "islas baleares": "balearic islands",
  mallorca: "balearic islands", menorca: "balearic islands", canarias: "canary islands", "islas canarias": "canary islands",
  tenerife: "canary islands", "gran canaria": "canary islands", lanzarote: "canary islands", fuerteventura: "canary islands",
  "la palma": "canary islands", "la gomera": "canary islands", formentera: "balearic islands", "el hierro": "canary islands", "castilla la mancha": "castille la mancha",
  "castilla y leon": "castille and leon", cataluna: "catalonia", catalunya: "catalonia", "pais vasco": "basque country",
  euskadi: "basque country", navarra: "navarre", "comunidad valenciana": "valencia", "comunitat valenciana": "valencia",
  "comunidad de madrid": "madrid", "region de murcia": "murcia",
};
const CONTINENTS = new Set(["africa", "america", "asia", "europa", "europe", "oceania"]);
const MAX_AREAS = 3;
const countryNames = ["es", "en"].map((lang) => new Intl.DisplayNames([lang], { type: "region" }));
const areasByCountry = new Map<string, Set<string>>();
const own = <T>(record: Record<string, T>, key: string): T | undefined => (Object.hasOwn(record, key) ? record[key] : undefined);

function countryAreas(code: string): Set<string> {
  let areas = areasByCountry.get(code);
  if (!areas) {
    areas = new Set([code, ...countryNames.map((names) => names.of(code) ?? "")].map(normalize));
    areasByCountry.set(code, areas);
  }
  return areas;
}

function inCountry({ place }: Entry, area: string): boolean {
  return countryAreas(place.countryCode).has(area) || !!own(COUNTRY_ALIASES, area)?.includes(place.countryCode);
}

function inRegion({ place, region }: Entry, area: string): boolean {
  return (
    region === area ||
    (place.countryCode === "US" && own(US_STATES, area) === region) ||
    (place.countryCode === "ES" && own(SPANISH_REGIONS, area) === region)
  );
}

const inArea = (entry: Entry, area: string) => inCountry(entry, area) || inRegion(entry, area);

let areaIndex: { countries: Set<string>; regions: Set<string> } | null = null;

function knownAreas() {
  if (!areaIndex) {
    const { entries } = data();
    const codes = new Set(entries.map((entry) => entry.place.countryCode));
    areaIndex = {
      countries: new Set([...Object.keys(COUNTRY_ALIASES), ...[...codes].flatMap((code) => [...countryAreas(code)])]),
      regions: new Set([
        ...Object.keys(US_STATES),
        ...Object.keys(SPANISH_REGIONS),
        ...entries.map((entry) => entry.region).filter(Boolean),
      ]),
    };
  }
  return areaIndex;
}

const isKnownArea = (area: string) => knownAreas().countries.has(area) || knownAreas().regions.has(area);

const areasOf = (parts: string[]) => [...new Set(parts.filter(Boolean))];

export function searchPlaces(query: string): Place[] {
  const [name, ...rest] = query.split(",").map(normalize);
  const areas = areasOf(rest);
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

/** Letras que hay que cambiar para pasar de una palabra a otra (Levenshtein). */
function editDistance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length];
}

/**
 * Lugares que comparten nombre de verdad, por población. GeoNames mezcla traducciones
 * («Londres») con nombres antiguos o parecidos: Tijuana figura también como «Zaragoza».
 */
function sameName(name: string, matches: Entry[]): Entry[] {
  const inTitle = (entry: Entry) => ` ${entry.names[0]} `.includes(` ${name} `);
  const largest = (entries: Entry[]) =>
    entries.filter((e) => {
      const isSpanish = e.place.countryCode === "ES" && e.names[0] === name;
      return e.population >= entries[0].population * (isSpanish ? SPAIN_RATIO : AMBIGUOUS_RATIO);
    });

  const titled = matches.filter(inTitle);
  const other = matches.filter((entry) => !inTitle(entry));
  if (titled.length === 0) return largest(other);

  const top = titled[0].population;
  const muchLarger = (entry: Entry) => top < entry.population * AMBIGUOUS_RATIO;
  const samePrefix = (entry: Entry) => entry.names[0].slice(0, 3) === name.slice(0, 3);
  const rivals = other.filter(
    (entry) =>
      (samePrefix(entry) && entry.population >= top * AMBIGUOUS_RATIO) ||
      // «Gerona» también es Girona, mayor que la Gerona de Filipinas.
      (entry.population > top && editDistance(entry.names[0], name) <= 2),
  );
  // Delante, las mucho mayores: «Roma» y «Filadelfia» suelen ser las famosas.
  const famous = other.filter(muchLarger);
  return [...new Set([...famous.filter(samePrefix), titled[0], ...famous, ...largest(titled), ...rivals])];
}

/** Quita los que se leen igual: ni una persona ni el asistente podrían distinguirlos. */
function distinct(entries: Entry[]): Place[] {
  const byLabel = new Map<string, Place>();
  for (const { place } of entries) {
    const label = `${normalize(place.name)}|${place.region}|${place.countryCode}`;
    if (!byLabel.has(label)) byLabel.set(label, place);
  }
  return [...byLabel.values()];
}

/** Lugares llamados `name` en esas zonas; `fits` es falso si ninguna zona encaja. */
function candidatesIn(name: string, named: Entry[], areas: string[]): { fits: boolean; places: Place[] } {
  // Una región que no se reconoce no estorba si el país sí encaja.
  const recognized = areas.filter(isKnownArea);
  const inside = named.filter((entry) => recognized.every((area) => inArea(entry, area)));
  if (areas.length > 0 && (recognized.length === 0 || inside.length === 0)) {
    return { fits: false, places: distinct(sameName(name, named)) };
  }

  // Con su región (o su país, si no tiene) basta el nombre exacto: «Lexington, Kentucky» no es Lexington-Fayette.
  const located = (entry: Entry) => areas.some((area) => inRegion(entry, area) || (!entry.place.region && inCountry(entry, area)));
  const exact = inside.filter((entry) => entry.names[0] === name && located(entry));
  // «CA» es California y Canadá: se miran por separado y, si hay en los dos, se pregunta.
  const isState = (entry: Entry) => areas.some((area) => own(US_STATES, area) && !inCountry(entry, area));
  const groups = [inside.filter(isState), inside.filter((entry) => !isState(entry))].filter((g) => g.length > 0);
  if (groups.length === 1 && exact.length > 0) return { fits: true, places: distinct(exact) };
  return { fits: true, places: distinct(groups.flatMap((group) => sameName(name, group))) };
}

/**
 * `name` es un país o una región, sola o con su país («Sicilia, Italia»). Devuelve los
 * lugares que se llaman igual («México», «Murcia») o "area" si es la zona entera («Grecia»).
 */
function withinArea(name: string, named: Entry[], areas: string[]): Entry[] | "area" {
  const inside = data().entries.filter((entry) => inArea(entry, name) && areas.every((area) => inArea(entry, area)));
  if (inside.length === 0) return named;
  const isCountry = knownAreas().countries.has(name);
  // Un pueblo de Huila que se llama Colombia no es lo que se pide con «Colombia».
  const isCity = (e: Entry) => e.names[0] === `${name} city` || e.population >= inside[0].population * AMBIGUOUS_RATIO;
  const cities = named.filter((entry) => inside.includes(entry) && isCity(entry));
  if (cities.length > 0) return isCountry ? cities : named;
  // Fuera de la zona solo cuenta quien se llama justo así y es conocido: «Granada» es antes la
  // ciudad que el país; «Washington», antes la capital que el estado. Luanda no es «Ruanda».
  const people = inside.reduce((sum, entry) => sum + entry.population, 0);
  const minimum = isCountry ? people : people * AMBIGUOUS_RATIO;
  return named.some((entry) => entry.names[0] === name && entry.population > minimum) ? named : "area";
}

/** Un único lugar para un nombre o un id, o los candidatos si no está claro. */
export function resolvePlace(query: string): Resolution {
  const byId = findPlaceById(query.trim());
  if (byId) return { kind: "found", place: byId };

  // «Valencia (Venezuela)» y «Perth Australia» valen lo mismo que con coma.
  const text = query.trim().replace(/^the /i, "");
  const attempts = new Set([isKnownArea(normalize(text)) ? text : query, query.replace(/[()]/g, ","), ...splitTail(query)]);
  for (const attempt of attempts) {
    const result = resolveParts(attempt.split(",").map(normalize).filter(Boolean));
    if (result.kind !== "unknown") return result;
  }
  return { kind: "unknown" };
}

/** «San José Costa Rica» → «san jose, costa rica», si el final es un país o una región. */
function splitTail(query: string): string[] {
  const words = normalize(query).split(" ");
  return [1, 2, 3]
    .filter((size) => size < words.length)
    .map((size) => [words.slice(0, -size).join(" "), words.slice(-size).join(" ")])
    .filter(([, tail]) => tail.length > 2 && isKnownArea(tail))
    .map((pair) => pair.join(","));
}

function resolveParts(parts: string[]): Resolution {
  // Algún nombre lleva coma («Mianzhu, Deyang, Sichuan»): se prueba primero sin ella.
  for (let size = 1; size <= Math.min(parts.length, MAX_AREAS); size++) {
    const name = parts.slice(0, size).join(" ").trim();
    const areas = areasOf(parts.slice(size));
    if (!name || areas.length > MAX_AREAS) continue;
    let named = data().entries.filter((entry) => entry.names.includes(name));
    if (size === 1 && areas.length === 0 && CONTINENTS.has(name)) return { kind: "area" };
    const fitsRegion = areas.some((area) => !knownAreas().countries.has(area)) && named.some((e) => areas.every((a) => inArea(e, a)));
    if (size === 1 && (name.length > 2 || own(COUNTRY_ALIASES, name)) && isKnownArea(name) && !fitsRegion) {
      const cities = withinArea(name, named, areas);
      if (cities === "area") return { kind: "area" };
      named = cities;
    }
    if (named.length === 0) continue;
    const { fits, places } = candidatesIn(name, named, areas);
    if (fits && places.length === 1) return { kind: "found", place: places[0] };
    return { kind: "ambiguous", candidates: places.slice(0, MAX_CANDIDATES) };
  }
  return { kind: "unknown" };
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
