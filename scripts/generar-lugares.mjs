// Genera src/data/places.json a partir de datos de GeoNames (CC BY 4.0).
//
// Uso: node scripts/generar-lugares.mjs <cities5000.json> <admin1.json>
//   cities5000.json: paquete de PyPI geonamescache (geonamescache/data/)
//   admin1.json: paquete de npm cities.json
//
// Cada fila: id, nombre, región, país, lat, lon, población y otros nombres
// normalizados separados por "|".
import { readFileSync, writeFileSync } from "node:fs";

const [citiesPath, admin1Path] = process.argv.slice(2);
if (!citiesPath || !admin1Path) {
  console.error("Uso: node scripts/generar-lugares.mjs <cities5000.json> <admin1.json>");
  process.exit(1);
}

const normalize = (text) =>
  text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

const regions = new Map(JSON.parse(readFileSync(admin1Path, "utf8")).map((r) => [r.code, r.name]));
const rows = Object.values(JSON.parse(readFileSync(citiesPath, "utf8")))
  .sort((a, b) => b.population - a.population || a.geonameid - b.geonameid)
  .map((city) => {
    const own = normalize(city.name);
    const others = new Set(
      city.alternatenames.filter((name) => /^[\p{Script=Latin}\p{M}\s'’.-]+$/u.test(name)).map(normalize),
    );
    others.delete(own);
    others.delete("");
    return [
      city.geonameid,
      city.name,
      regions.get(`${city.countrycode}.${city.admin1code}`) ?? "",
      city.countrycode,
      city.latitude,
      city.longitude,
      city.population,
      [...others].join("|"),
    ];
  });

writeFileSync("src/data/places.json", `[\n${rows.map((row) => JSON.stringify(row)).join(",\n")}\n]\n`);
console.log(`${rows.length} lugares`);
