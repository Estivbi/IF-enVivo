// Genera src/data/country-bounds.json: [oeste, sur, este, norte] de cada país,
// a partir de las poblaciones de src/data/places.json (GeoNames, CC BY 4.0).
// Uso: node scripts/generar-paises.mjs
import { readFileSync, writeFileSync } from "node:fs";

const LINK_KM = 400;
// Un territorio separado cuenta si tiene al menos este porcentaje de la población.
const MIN_SHARE = 0.05;
const MARGIN = 0.5;

const rad = (deg) => (deg * Math.PI) / 180;
function km(a, b) {
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
}

const countries = new Map();
for (const [, , , code, lat, lon, population] of JSON.parse(readFileSync("src/data/places.json", "utf8"))) {
  if (!countries.has(code)) countries.set(code, new Map());
  // Celdas de un grado: basta para el encuadre y evita comparar miles de poblaciones.
  const key = `${Math.floor(lat)},${Math.floor(lon)}`;
  const cell = countries.get(code).get(key) ?? { lat, lon, population: 0, w: lon, e: lon, s: lat, n: lat };
  cell.population += population;
  Object.assign(cell, { w: Math.min(cell.w, lon), e: Math.max(cell.e, lon), s: Math.min(cell.s, lat), n: Math.max(cell.n, lat) });
  countries.get(code).set(key, cell);
}

function territories(cells) {
  const pending = new Set(cells);
  const groups = [];
  for (const first of cells) {
    if (!pending.delete(first)) continue;
    const group = [first];
    for (const cell of group) {
      for (const other of pending) {
        if (km(cell, other) <= LINK_KM) {
          pending.delete(other);
          group.push(other);
        }
      }
    }
    groups.push(group);
  }
  return groups;
}

const people = (cells) => cells.reduce((sum, cell) => sum + cell.population, 0);
const round = (n) => Math.round(n * 10) / 10;
const bounds = {};
for (const [code, byCell] of [...countries].sort(([a], [b]) => a.localeCompare(b))) {
  const groups = territories([...byCell.values()]).sort((a, b) => people(b) - people(a));
  const total = people(groups.flat());
  const kept = groups.filter((group, i) => i === 0 || people(group) >= total * MIN_SHARE).flat();
  bounds[code] = [
    round(Math.max(-180, Math.min(...kept.map((c) => c.w)) - MARGIN)),
    round(Math.max(-85, Math.min(...kept.map((c) => c.s)) - MARGIN)),
    round(Math.min(180, Math.max(...kept.map((c) => c.e)) + MARGIN)),
    round(Math.min(85, Math.max(...kept.map((c) => c.n)) + MARGIN)),
  ];
}
writeFileSync(
  "src/data/country-bounds.json",
  `{\n${Object.entries(bounds).map(([code, box]) => `  "${code}": ${JSON.stringify(box)}`).join(",\n")}\n}\n`,
);
console.log(`${Object.keys(bounds).length} países`);
