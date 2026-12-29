import { describe, expect, it } from "vitest";
import { clusterHotspots, convexHull, dbscan, haversineKm, type ClusterPoint } from "../clustering";
import { matchClustersToEvents } from "../matching";

// Generador con semilla: los mismos puntos en cada ejecución.
function random(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

const at = (lat: number, lon: number): ClusterPoint => ({ lat, lon, frp: 5, acqAt: new Date("2026-12-28T00:00:00Z") });

// Referencia: el DBSCAN que compara todos los puntos entre sí.
function slowDbscan(points: ClusterPoint[], epsKm: number, minSamples: number): ClusterPoint[][] {
  const near = points.map((a, i) =>
    points.flatMap((b, j) => (i !== j && haversineKm(a, b) <= epsKm ? [j] : [])),
  );
  const labels = new Array<number>(points.length).fill(0);
  let id = 0;
  for (let i = 0; i < points.length; i++) {
    if (labels[i] !== 0 || near[i].length + 1 < minSamples) continue;
    labels[i] = ++id;
    const queue = [...near[i]];
    for (let head = 0; head < queue.length; head++) {
      const j = queue[head];
      if (labels[j] !== 0) continue;
      labels[j] = id;
      if (near[j].length + 1 >= minSamples) queue.push(...near[j]);
    }
  }
  return Array.from({ length: id }, (_, k) => points.filter((_, i) => labels[i] === k + 1));
}

describe("FOCOS-7: agrupación mundial", () => {
  it("da los mismos grupos que comparar todos los puntos entre sí", () => {
    const next = random(7);
    // Zonas densas en latitudes bajas, medias, polares y en el meridiano 180.
    const zones = [[0, 20], [40, -4], [68, 150], [89.8, 0], [-17, 179.95]];
    const points = zones.flatMap(([lat, lon]) =>
      Array.from({ length: 300 }, () => {
        const x = lon + (next() - 0.5) * 0.9;
        return at(Math.min(90, lat + (next() - 0.5) * 0.6), x > 180 ? x - 360 : x);
      }),
    );
    // El orden de los grupos no importa; el de los puntos dentro de cada uno, tampoco.
    const canonical = (groups: ClusterPoint[][]) =>
      groups.map((g) => g.map((p) => `${p.lat},${p.lon}`).sort().join(" ")).sort();
    const groups = canonical(dbscan(points, 2.5, 3));
    expect(groups.length).toBeGreaterThan(50);
    expect(groups).toEqual(canonical(slowDbscan(points, 2.5, 3)));
  });

  it("agrupa 100.000 puntos en menos de 10 s", () => {
    const next = random(3);
    const points = Array.from({ length: 20_000 }, () => [next() * 120 - 60, next() * 360 - 180]).flatMap(([lat, lon]) =>
      Array.from({ length: 5 }, () => at(lat + next() * 0.01, Math.min(180, lon + next() * 0.01))),
    );
    const start = performance.now();
    const clusters = clusterHotspots(points);
    expect(performance.now() - start).toBeLessThan(10_000);
    expect(clusters.length).toBeGreaterThan(15_000);
  });

  it("une los puntos a ambos lados del meridiano 180 con el centro bien situado", () => {
    const [cluster, ...rest] = clusterHotspots([at(-17, 179.995), at(-17, -179.995), at(-17.001, 179.999)]);
    expect(rest).toEqual([]);
    expect(cluster.pointCount).toBe(3);
    expect(Math.abs(cluster.centroidLon)).toBeGreaterThan(179.99);
    expect(cluster.estHectares).toBeLessThan(200);
  });

  it("dibuja el perímetro sin dar la vuelta al mundo", () => {
    const lons = convexHull([at(-17, 179.99), at(-17, -179.99), at(-17.01, 179.995)]).map(([lon]) => lon);
    expect(Math.max(...lons) - Math.min(...lons)).toBeLessThan(1);
  });

  it("parte los grupos de más de 50 km sin perder puntos", () => {
    const chain = Array.from({ length: 200 }, (_, i) => at(8, 20 + i * 0.015));
    const clusters = clusterHotspots(chain);
    expect(clusters.length).toBeGreaterThan(1);
    expect(clusters.reduce((sum, c) => sum + c.pointCount, 0)).toBe(200);
    for (const { bbox } of clusters) {
      expect(
        haversineKm({ lat: bbox.minLat, lon: bbox.minLon }, { lat: bbox.maxLat, lon: bbox.maxLon }),
      ).toBeLessThanOrEqual(50);
    }
  });

  it("reconoce un incendio existente al otro lado del meridiano 180", () => {
    const [cluster] = clusterHotspots([at(-17, 179.995), at(-17, 179.996), at(-17, 179.997)]);
    const [match] = matchClustersToEvents([cluster], [{ id: "fiyi", centroidLat: -17, centroidLon: -179.99 }]);
    expect(match.matchedEventId).toBe("fiyi");
  });
});
