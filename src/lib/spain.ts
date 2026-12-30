import rings from "../data/spain.json";
import { haversineKm } from "./geo";

// Contorno de España de Natural Earth (dominio público, escala 1:10 M), con
// islas, Ceuta y Melilla. Acierta a un par de km.
const RINGS = rings as [number, number][][];

const BOXES = RINGS.map((ring) => {
  const lons = ring.map(([lon]) => lon);
  const lats = ring.map(([, lat]) => lat);
  return { west: Math.min(...lons), east: Math.max(...lons), south: Math.min(...lats), north: Math.max(...lats) };
});

export function isInSpain(lat: number, lon: number): boolean {
  return RINGS.some((ring) => {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [x1, y1] = ring[i];
      const [x2, y2] = ring[j];
      if (y1 > lat !== y2 > lat && lon < ((x2 - x1) * (lat - y1)) / (y2 - y1) + x1) inside = !inside;
    }
    return inside;
  });
}

/** Distancia de un punto a un tramo del contorno, proyectado en plano alrededor del punto. */
function segmentKm(lat: number, lon: number, a: [number, number], b: [number, number]): number {
  const scale = Math.cos((lat * Math.PI) / 180);
  const [ax, ay, bx, by] = [(a[0] - lon) * scale, a[1] - lat, (b[0] - lon) * scale, b[1] - lat];
  const [dx, dy] = [bx - ax, by - ay];
  const length = dx * dx + dy * dy;
  const t = length === 0 ? 0 : Math.min(1, Math.max(0, -(ax * dx + ay * dy) / length));
  return haversineKm({ lat, lon }, { lat: lat + ay + t * dy, lon: lon + (ax + t * dx) / scale });
}

/** En España o a `marginKm` de ella. */
export function isNearSpain(lat: number, lon: number, marginKm: number): boolean {
  if (isInSpain(lat, lon)) return true;
  const margin = marginKm / 80; // grados, con holgura para la latitud de España
  return RINGS.some((ring, r) => {
    const box = BOXES[r];
    if (lon < box.west - margin || lon > box.east + margin || lat < box.south - margin || lat > box.north + margin) {
      return false;
    }
    return ring.some((point, i) => i > 0 && segmentKm(lat, lon, ring[i - 1], point) <= marginKm);
  });
}
