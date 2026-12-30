import { distanceKm, toRad } from "./geo";
import type { FireEventFeature } from "./types";

export type LngLat = [number, number];
export type Bounds = { west: number; south: number; east: number; north: number };

export const WORLD_VIEW = "-180,-90,180,90";
export const NEARBY_KM = 100;
export const RINGS_KM = [25, 50, 100];

const KM_PER_DEGREE = 111.195;

// Misma escala que tenían los círculos: de 3 detecciones a 30 o más. No es un
// nivel de gravedad (ADR-0002).
export function flameScale(pointCount: number): number {
  return 0.7 + (Math.min(30, Math.max(3, pointCount)) - 3) / 27;
}

const wrap = (lon: number) => ((((lon + 180) % 360) + 360) % 360) - 180;
const clampLat = (lat: number) => Math.min(90, Math.max(-90, lat));

/** Zona visible para `/api/fires?bbox=`, en grados enteros para aprovechar la caché. */
export function viewParam({ west, south, east, north }: Bounds): string {
  if (east - west >= 358) return WORLD_VIEW;
  const [w, e] = [Math.floor(west), Math.ceil(east)];
  return [w < -180 ? wrap(w) : w, Math.floor(clampLat(south)), e > 180 ? wrap(e) : e, Math.ceil(clampLat(north))].join();
}

/** Un decimal, unos 10 km: la posición exacta no sale del navegador. */
export function nearParam([lon, lat]: LngLat): string {
  return `${Number(lon.toFixed(1))},${Number(lat.toFixed(1))}`;
}

export type FireAtDistance = { feature: FireEventFeature; km: number };
export type Answer = { nearest: FireAtDistance; next: FireAtDistance | null; close: boolean };

export function answerFor(from: LngLat, features: FireEventFeature[]): Answer | null {
  const [nearest, next] = features
    .filter((f) => f.properties.status === "active")
    .map((feature) => ({ feature, km: distanceKm(from, feature.geometry.coordinates) }))
    .sort((a, b) => a.km - b.km);
  return nearest ? { nearest, next: next ?? null, close: nearest.km <= NEARBY_KM } : null;
}

/** Círculo cerrado de `km` de radio que empieza en el norte. */
export function circle([lon, lat]: LngLat, km: number, steps = 64): LngLat[] {
  const d = km / 6371;
  const lat1 = toRad(lat);
  return Array.from({ length: steps + 1 }, (_, i) => {
    const bearing = (2 * Math.PI * i) / steps;
    const lat2 = Math.asin(Math.sin(lat1) * Math.cos(d) + Math.cos(lat1) * Math.sin(d) * Math.cos(bearing));
    const dLon = Math.atan2(
      Math.sin(bearing) * Math.sin(d) * Math.cos(lat1),
      Math.cos(d) - Math.sin(lat1) * Math.sin(lat2),
    );
    return [lon + (dLon * 180) / Math.PI, (lat2 * 180) / Math.PI];
  });
}

export function boundsAround([lon, lat]: LngLat, km: number): Bounds {
  const dLat = km / KM_PER_DEGREE;
  const dLon = dLat / Math.max(0.1, Math.cos(toRad(lat)));
  return { west: lon - dLon, south: Math.max(-85, lat - dLat), east: lon + dLon, north: Math.min(85, lat + dLat) };
}

const EU = new Set(
  ("AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE " +
    // Territorios con código propio donde está comprobado. No en San Martín (18 y 911) ni en Martinica (sin fuente).
    "AX GF GP RE YT").split(" "),
);

/** El 112 solo se cita donde está comprobado; en el resto, el número local. */
export function emergencyNumber(countryCode: string | null): string | null {
  return countryCode && EU.has(countryCode) ? "112" : null;
}
