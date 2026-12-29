import type { ClusterSummary } from "./clustering";
import { SpatialGrid } from "./spatial-grid";

// 5km gives some slack for the centroid to drift a bit between runs
// without losing the fire's identity — much bigger than that and we'd risk
// merging two genuinely separate fires that just happen to be close.
export const MATCH_RADIUS_KM = 5;
export const PIECE_MATCH_RADIUS_KM = 30;
export const INACTIVE_AFTER_HOURS = 24;

export type ExistingEventRef = {
  id: string;
  centroidLat: number;
  centroidLon: number;
};

export type ClusterMatch = {
  cluster: ClusterSummary;
  matchedEventId: string | null;
};

/**
 * Matches each new cluster to the closest existing fire_event within
 * MATCH_RADIUS_KM of its previous centroid, so the same fire keeps its id
 * across cron runs instead of spawning a new event every time.
 * PROMPT_INICIAL.md §3.2.4 — each existing event can be matched at most once.
 */
export function matchClustersToEvents(
  clusters: ClusterSummary[],
  existingEvents: ExistingEventRef[],
): ClusterMatch[] {
  const matches: ClusterMatch[] = clusters.map((cluster) => ({ cluster, matchedEventId: null }));
  const claimed = new Set<string>();

  const claim = (candidates: ClusterMatch[], radiusKm: number) => {
    const grid = new SpatialGrid(
      existingEvents.filter((event) => !claimed.has(event.id)),
      (event) => ({ lat: event.centroidLat, lon: event.centroidLon }),
      radiusKm,
    );
    for (const match of candidates) {
      let best: { id: string; distanceKm: number } | null = null;
      const center = { lat: match.cluster.centroidLat, lon: match.cluster.centroidLon };
      for (const { item, distanceKm } of grid.within(center, radiusKm)) {
        if (claimed.has(item.id)) continue;
        if (!best || distanceKm < best.distanceKm) best = { id: item.id, distanceKm };
      }
      if (!best) continue;
      claimed.add(best.id);
      match.matchedEventId = best.id;
    }
  };

  claim(matches, MATCH_RADIUS_KM);
  // Un incendio que se acaba de partir por extenso: uno de sus trozos hereda el
  // identificador, para que el original no quede activo y duplicado.
  claim(matches.filter((m) => m.cluster.isPiece && !m.matchedEventId), PIECE_MATCH_RADIUS_KM);

  return matches;
}

export function isStale(lastDetectedAt: Date, now: Date = new Date()): boolean {
  const hoursSince =
    (now.getTime() - lastDetectedAt.getTime()) / (1000 * 60 * 60);
  return hoursSince >= INACTIVE_AFTER_HOURS;
}
