import { haversineKm, toRad } from "./geo";
import { SpatialGrid } from "./spatial-grid";

export { haversineKm };

export type ClusterPoint = {
  lat: number;
  lon: number;
  frp: number;
  acqAt: Date;
};

export type ClusterSummary = {
  centroidLat: number;
  centroidLon: number;
  pointCount: number;
  maxFrp: number;
  sumFrp: number;
  firstSeen: Date;
  lastSeen: Date;
  bbox: { minLat: number; maxLat: number; minLon: number; maxLon: number };
  estHectares: number;
  points: ClusterPoint[];
  /** Trozo de un grupo demasiado extenso (ver splitWideCluster). */
  isPiece?: boolean;
};

/**
 * Spatial DBSCAN over haversine distance. Points that never reach
 * `minSamples` density are treated as noise and dropped — a lone hotspot
 * isn't a fire_event candidate per PROMPT_INICIAL.md §3.2.
 */
export function dbscan<T extends { lat: number; lon: number }>(
  points: T[],
  epsKm: number,
  minSamples: number,
): T[][] {
  const n = points.length;
  const labels = new Array<number>(n).fill(0); // 0 = unvisited, -1 = noise, >0 = cluster id
  let clusterId = 0;

  const grid = new SpatialGrid(points.keys(), (i) => points[i], epsKm);
  const neighbors = (i: number): number[] =>
    grid.within(points[i], epsKm).flatMap(({ item }) => (item === i ? [] : [item]));

  for (let i = 0; i < n; i++) {
    if (labels[i] !== 0) continue;

    const seeds = neighbors(i);
    if (seeds.length + 1 < minSamples) {
      labels[i] = -1;
      continue;
    }

    clusterId++;
    labels[i] = clusterId;

    const queue = [...seeds];
    for (let head = 0; head < queue.length; head++) {
      const j = queue[head];
      if (labels[j] === -1) labels[j] = clusterId;
      if (labels[j] !== 0) continue;

      labels[j] = clusterId;
      const jNeighbors = neighbors(j);
      if (jNeighbors.length + 1 >= minSamples) {
        for (const k of jNeighbors) if (labels[k] <= 0) queue.push(k);
      }
    }
  }

  const clusters = new Map<number, T[]>();
  for (let i = 0; i < n; i++) {
    if (labels[i] <= 0) continue;
    if (!clusters.has(labels[i])) clusters.set(labels[i], []);
    clusters.get(labels[i])!.push(points[i]);
  }

  return [...clusters.values()];
}

/**
 * Suma 360 a las longitudes negativas de un grupo que cruza el meridiano 180,
 * para que sus puntos queden seguidos. Devuelve longitudes de hasta 540.
 */
function unwrap<T extends { lat: number; lon: number }>(points: T[]): T[] {
  let west = Infinity;
  let east = -Infinity;
  for (const { lon } of points) {
    west = Math.min(west, lon);
    east = Math.max(east, lon);
  }
  if (east - west <= 180) return points;
  return points.map((p) => (p.lon < 0 ? { ...p, lon: p.lon + 360 } : p));
}

/**
 * Convex hull (Andrew's monotone chain) over raw [lon, lat] pairs. A convex
 * hull's vertex set is invariant under axis scaling (lon/lat degrees vs. a
 * projected km grid are just anisotropic scaling of each other), so this
 * gives the correct hull shape directly in GeoJSON's native [lon, lat]
 * order — reused both for the area estimate below and for the frontend's
 * "estimated perimeter" polygon layer.
 */
export function convexHull(points: { lat: number; lon: number }[]): [number, number][] {
  if (points.length < 3) return [];

  const sorted = [...unwrap(points)].sort((a, b) => (a.lon === b.lon ? a.lat - b.lat : a.lon - b.lon));
  const cross = (
    o: { lat: number; lon: number },
    a: { lat: number; lon: number },
    b: { lat: number; lon: number },
  ) => (a.lon - o.lon) * (b.lat - o.lat) - (a.lat - o.lat) * (b.lon - o.lon);

  const lower: { lat: number; lon: number }[] = [];
  for (const p of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
      lower.pop();
    }
    lower.push(p);
  }

  const upper: { lat: number; lon: number }[] = [];
  for (let i = sorted.length - 1; i >= 0; i--) {
    const p = sorted[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
      upper.pop();
    }
    upper.push(p);
  }

  const hull = [...lower.slice(0, -1), ...upper.slice(0, -1)];
  if (hull.length < 3) return [];
  return hull.map((p): [number, number] => [p.lon, p.lat]);
}

/** Convex hull area in km², planar-projected around the cluster centroid. */
function convexHullAreaKm2(points: ClusterPoint[], centroidLat: number): number {
  const hull = convexHull(points);
  if (hull.length < 3) return 0;

  const kmPerDegLat = 111.32;
  const kmPerDegLon = 111.32 * Math.cos(toRad(centroidLat));
  const xy = hull.map(([lon, lat]) => ({ x: lon * kmPerDegLon, y: lat * kmPerDegLat }));

  let area = 0;
  for (let i = 0; i < xy.length; i++) {
    const a = xy[i];
    const b = xy[(i + 1) % xy.length];
    area += a.x * b.y - b.x * a.y;
  }
  return Math.abs(area) / 2;
}

export function summarizeCluster(original: ClusterPoint[]): ClusterSummary {
  const points = unwrap(original);
  const centroidLat = points.reduce((s, p) => s + p.lat, 0) / points.length;
  const lon = points.reduce((s, p) => s + p.lon, 0) / points.length;
  const centroidLon = lon > 180 ? lon - 360 : lon;

  const lowest = (values: number[]) => values.reduce((a, b) => Math.min(a, b));
  const highest = (values: number[]) => values.reduce((a, b) => Math.max(a, b));
  const frps = points.map((p) => p.frp).filter((f) => Number.isFinite(f));
  const times = points.map((p) => p.acqAt.getTime());
  const lats = points.map((p) => p.lat);
  const lons = points.map((p) => p.lon);

  return {
    centroidLat,
    centroidLon,
    pointCount: points.length,
    maxFrp: frps.length ? highest(frps) : 0,
    sumFrp: frps.reduce((s, f) => s + f, 0),
    firstSeen: new Date(lowest(times)),
    lastSeen: new Date(highest(times)),
    bbox: { minLat: lowest(lats), maxLat: highest(lats), minLon: lowest(lons), maxLon: highest(lons) },
    estHectares: convexHullAreaKm2(points, centroidLat) * 100,
    points: original,
  };
}

// Focos encadenados en sabanas o zonas agrícolas: un solo grupo de cientos de
// km tendría un centro lejos del fuego. Las celdas son fijas para que cada
// trozo se parezca entre ejecuciones.
export const MAX_EXTENT_KM = 50;
const SPLIT_DEGREES = 0.25;

function splitWideCluster(points: ClusterPoint[]): ClusterSummary[] {
  const whole = summarizeCluster(points);
  const { bbox } = whole;
  const extent = haversineKm({ lat: bbox.minLat, lon: bbox.minLon }, { lat: bbox.maxLat, lon: bbox.maxLon });
  if (extent <= MAX_EXTENT_KM) return [whole];
  const cells = new Map<string, ClusterPoint[]>();
  for (const point of points) {
    const key = `${Math.floor(point.lat / SPLIT_DEGREES)},${Math.floor(point.lon / SPLIT_DEGREES)}`;
    const cell = cells.get(key);
    if (cell) cell.push(point);
    else cells.set(key, [point]);
  }
  return [...cells.values()].map((piece) => ({ ...summarizeCluster(piece), isPiece: true }));
}

// eps=2.5km / min_samples=3 come straight from the spec doc. Haven't had
// a real reason to retune these yet — leaving as-is until FIRMS data shows
// otherwise.
export const DEFAULT_EPS_KM = 2.5;
export const DEFAULT_MIN_SAMPLES = 3;

export function clusterHotspots(
  points: ClusterPoint[],
  epsKm: number = DEFAULT_EPS_KM,
  minSamples: number = DEFAULT_MIN_SAMPLES,
): ClusterSummary[] {
  return dbscan(points, epsKm, minSamples).flatMap(splitWideCluster);
}
