import { randomUUID } from "node:crypto";
import { and, eq, inArray, lt, ne, sql } from "drizzle-orm";
import { fireEvents, hotspotPoints, type Database, type NewFireEvent, type NewHotspotPoint } from "../db/schema";
import { clusterHotspots, type ClusterSummary } from "./clustering";
import { isLowConfidence, type IngestArea, type RawHotspot } from "./firms";
import type { GeocodedPlace } from "./geocode";
import { isStale, matchClustersToEvents } from "./matching";
import { nearestPlace, nearestWithin } from "./places";

// Nominatim admite 1 petición por segundo; el resto espera a la siguiente ejecución.
const MAX_GEOCODES = 40;
// Más lejos, decir «cerca de» engañaría.
const MAX_NEARBY_KM = 100;
// Margen para preguntar a Nominatim también junto a las fronteras de España.
const BORDER_KM = 30;
const KEEP_DAYS = 30;
const EVENTS_PER_WRITE = 500;
const POINTS_PER_WRITE = 5000;

type Naming = Pick<NewFireEvent, "name" | "municipality" | "province" | "countryCode">;

export type IngestOptions = {
  db: Database;
  hotspots: RawHotspot[];
  area: IngestArea;
  /** Sin él, España también usa la población más cercana. */
  geocode?: (lat: number, lon: number) => Promise<GeocodedPlace>;
  now?: Date;
};

function chunks<T>(items: T[], size: number): T[][] {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size));
}

/** En España o tan cerca que la población más próxima no basta para saber el país. */
function mayBeSpain(lat: number, lon: number): boolean {
  const spanish = nearestWithin(lat, lon, MAX_NEARBY_KM, "ES");
  if (!spanish) return false;
  return spanish.distanceKm <= (nearestPlace(lat, lon)?.distanceKm ?? 0) + BORDER_KM;
}

function nameByNearestPlace(lat: number, lon: number): Naming {
  const nearest = nearestPlace(lat, lon);
  if (!nearest || nearest.distanceKm > MAX_NEARBY_KM) {
    return { name: null, municipality: null, province: null, countryCode: nearest?.place.countryCode ?? null };
  }
  const { name, region, countryCode } = nearest.place;
  return {
    name: `Incendio cerca de ${name}${region ? ` (${region})` : ""}`,
    municipality: name,
    province: region || null,
    countryCode,
  };
}

/** Nombra los incendios nuevos. `null` si hay que dejarlo para la siguiente ejecución. */
function createNamer(geocode: IngestOptions["geocode"]) {
  let remaining = MAX_GEOCODES;
  return async ({ centroidLat: lat, centroidLon: lon }: ClusterSummary): Promise<Naming | null> => {
    if (!geocode || !mayBeSpain(lat, lon)) return nameByNearestPlace(lat, lon);
    if (remaining <= 0) return null;
    remaining--;
    try {
      const { name, municipality, province, countryCode } = await geocode(lat, lon);
      // En el mar Nominatim no da país.
      if (!countryCode) return nameByNearestPlace(lat, lon);
      return { name, municipality, province, countryCode: countryCode.toUpperCase() };
    } catch (error) {
      console.error("Nominatim no responde; los incendios de España esperan a la siguiente ejecución", error);
      remaining = 0;
      return null;
    }
  };
}

const measures = (cluster: ClusterSummary, now: Date) => ({
  centroidLat: cluster.centroidLat,
  centroidLon: cluster.centroidLon,
  status: "active",
  pointCount: cluster.pointCount,
  maxFrp: cluster.maxFrp,
  sumFrp: cluster.sumFrp,
  estHectares: cluster.estHectares,
  lastDetectedAt: cluster.lastSeen,
  updatedAt: now,
});

const newPoints = (fireEventId: string, cluster: ClusterSummary, since?: Date): NewHotspotPoint[] =>
  cluster.points
    .filter((p) => !since || p.acqAt > since)
    .map(({ lat, lon, acqAt, frp }) => ({ fireEventId, lat, lon, acqAt, frp }));

async function saveEvents(db: Database, events: NewFireEvent[]): Promise<void> {
  const excluded = (column: string) => sql.raw(`excluded.${column}`);
  for (const values of chunks(events, EVENTS_PER_WRITE)) {
    await db
      .insert(fireEvents)
      .values(values)
      .onConflictDoUpdate({
        target: fireEvents.id,
        set: {
          centroidLat: excluded("centroid_lat"),
          centroidLon: excluded("centroid_lon"),
          status: excluded("status"),
          pointCount: excluded("point_count"),
          maxFrp: excluded("max_frp"),
          sumFrp: excluded("sum_frp"),
          estHectares: excluded("est_hectares"),
          lastDetectedAt: excluded("last_detected_at"),
          updatedAt: excluded("updated_at"),
        },
      });
  }
}

/** Convierte las detecciones de satélite en incendios guardados. */
export async function ingest({ db, hotspots, area, geocode, now = new Date() }: IngestOptions) {
  const filtered = hotspots.filter((p) => !isLowConfidence(p.confidence));
  const clusters = clusterHotspots(filtered).sort((a, b) => b.sumFrp - a.sumFrp);

  const activeEvents = await db
    .select({
      id: fireEvents.id,
      centroidLat: fireEvents.centroidLat,
      centroidLon: fireEvents.centroidLon,
      pointCount: fireEvents.pointCount,
      firstDetectedAt: fireEvents.firstDetectedAt,
      lastDetectedAt: fireEvents.lastDetectedAt,
    })
    .from(fireEvents)
    .where(and(eq(fireEvents.status, "active"), area === "es" ? eq(fireEvents.countryCode, "ES") : undefined));
  const byId = new Map(activeEvents.map((event) => [event.id, event]));

  const name = createNamer(geocode);
  const created: NewFireEvent[] = [];
  const updated: NewFireEvent[] = [];
  const points: NewHotspotPoint[] = [];
  const seen = new Set<string>();
  let pending = 0;
  let outside = 0;

  for (const { cluster, matchedEventId } of matchClustersToEvents(clusters, activeEvents)) {
    const previous = matchedEventId ? byId.get(matchedEventId) : undefined;
    if (previous) {
      seen.add(previous.id);
      const changed = cluster.lastSeen > previous.lastDetectedAt || cluster.pointCount !== previous.pointCount;
      if (!changed) continue;
      // firstDetectedAt solo cumple el NOT NULL del INSERT: no se actualiza.
      updated.push({ id: previous.id, firstDetectedAt: previous.firstDetectedAt, ...measures(cluster, now) });
      points.push(...newPoints(previous.id, cluster, previous.lastDetectedAt));
      continue;
    }
    if (area === "es" && !mayBeSpain(cluster.centroidLat, cluster.centroidLon)) {
      outside++;
      continue;
    }
    const naming = await name(cluster);
    if (!naming) {
      pending++;
    } else if (area === "es" && naming.countryCode !== "ES") {
      outside++;
    } else {
      const id = randomUUID();
      created.push({ id, ...naming, firstDetectedAt: cluster.firstSeen, ...measures(cluster, now) });
      points.push(...newPoints(id, cluster));
    }
  }

  await saveEvents(db, created);
  await saveEvents(db, updated);
  for (const values of chunks(points, POINTS_PER_WRITE)) await db.insert(hotspotPoints).values(values);

  const stale = activeEvents.filter((e) => !seen.has(e.id) && isStale(e.lastDetectedAt, now)).map((e) => e.id);
  for (const ids of chunks(stale, EVENTS_PER_WRITE)) {
    await db.update(fireEvents).set({ status: "inactive", updatedAt: now }).where(inArray(fireEvents.id, ids));
  }

  return {
    hotspotsFetched: hotspots.length,
    hotspotsAfterConfidenceFilter: filtered.length,
    clustersDetected: clusters.length,
    eventsUpdated: updated.length,
    eventsCreated: created.length,
    eventsPending: pending,
    eventsSkippedOutsideSpain: outside,
    eventsClosed: stale.length,
    eventsDeleted: area === "world" ? await deleteOld(db, now) : 0,
  };
}

/** El histórico de España se conserva; el del resto no cabe en el plan gratuito. */
async function deleteOld(db: Database, now: Date): Promise<number> {
  const deleted = await db
    .delete(fireEvents)
    .where(
      and(
        eq(fireEvents.status, "inactive"),
        ne(fireEvents.countryCode, "ES"),
        lt(fireEvents.lastDetectedAt, new Date(now.getTime() - KEEP_DAYS * 86_400_000)),
      ),
    )
    .returning({ id: fireEvents.id });
  return deleted.length;
}
