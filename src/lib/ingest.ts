import { randomUUID } from "node:crypto";
import { and, eq, inArray, lt, ne, sql } from "drizzle-orm";
import { fireEvents, hotspotPoints, type Database, type NewFireEvent, type NewHotspotPoint } from "../db/schema";
import { clusterHotspots, type ClusterSummary } from "./clustering";
import { isLowConfidence, type IngestArea, type RawHotspot } from "./firms";
import type { GeocodedPlace } from "./geocode";
import { isStale, matchClustersToEvents } from "./matching";
import { nearestPlace, nearestWithin } from "./places";
import { isInSpain, isNearSpain } from "./spain";

// Nominatim admite 1 petición por segundo; el resto espera a la siguiente ejecución.
const MAX_GEOCODES = 40;
// Más lejos, decir «cerca de» engañaría.
const MAX_NEARBY_KM = 100;
// El contorno de España no es exacto: junto a la frontera decide Nominatim.
const BORDER_KM = 10;
const MAX_GEOCODE_FAILURES = 3;
// Deja tiempo para guardar antes de los 300 s de la función.
const GEOCODING_BUDGET_MS = 120_000;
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

function nameByNearestPlace(lat: number, lon: number): Naming {
  const inSpain = isInSpain(lat, lon);
  const nearest = inSpain ? nearestWithin(lat, lon, MAX_NEARBY_KM, "ES") : nearestPlace(lat, lon);
  const countryCode = inSpain ? "ES" : (nearest?.place.countryCode ?? null);
  if (!nearest || nearest.distanceKm > MAX_NEARBY_KM) {
    return { name: null, municipality: null, province: null, countryCode };
  }
  const { name, region } = nearest.place;
  return {
    name: `Incendio cerca de ${name}${region ? ` (${region})` : ""}`,
    municipality: name,
    province: region || null,
    countryCode,
  };
}

/** Nombra los incendios nuevos. `null` si hay que dejarlo para la siguiente ejecución. */
function createNamer(geocode: IngestOptions["geocode"]) {
  const deadline = Date.now() + GEOCODING_BUDGET_MS;
  let remaining = MAX_GEOCODES;
  let failures = 0;
  return async ({ centroidLat: lat, centroidLon: lon }: ClusterSummary): Promise<Naming | null> => {
    if (!geocode || failures >= MAX_GEOCODE_FAILURES || !isNearSpain(lat, lon, BORDER_KM)) {
      return nameByNearestPlace(lat, lon);
    }
    if (remaining <= 0 || Date.now() > deadline) return null;
    remaining--;
    try {
      const { name, municipality, province, countryCode } = await geocode(lat, lon);
      failures = 0;
      // En el mar Nominatim no da país.
      if (!countryCode) return nameByNearestPlace(lat, lon);
      return { name, municipality, province, countryCode: countryCode.toUpperCase() };
    } catch (error) {
      // Mejor un nombre aproximado que un incendio sin mostrar.
      failures++;
      console.error("Nominatim no ha respondido", error);
      return nameByNearestPlace(lat, lon);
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

async function savePoints(db: Database, events: NewFireEvent[], points: Map<string, NewHotspotPoint[]>) {
  const values = events.flatMap(({ id }) => points.get(id!) ?? []);
  for (const chunk of chunks(values, POINTS_PER_WRITE)) await db.insert(hotspotPoints).values(chunk);
}

async function saveEvents(db: Database, events: NewFireEvent[]): Promise<void> {
  if (events.length === 0) return;
  const excluded = (column: string) => sql.raw(`excluded.${column}`);
  await db
    .insert(fireEvents)
    .values(events)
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
  const points = new Map<string, NewHotspotPoint[]>();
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
      points.set(previous.id, newPoints(previous.id, cluster, previous.lastDetectedAt));
      continue;
    }
    if (area === "es" && !isNearSpain(cluster.centroidLat, cluster.centroidLon, BORDER_KM)) {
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
      points.set(id, newPoints(id, cluster));
    }
  }

  // Sin transacciones: si algo falla a medias, un incendio existente conserva su
  // fecha y la siguiente ejecución recupera sus puntos.
  for (const events of chunks(created, EVENTS_PER_WRITE)) {
    await saveEvents(db, events);
    await savePoints(db, events, points);
  }
  for (const events of chunks(updated, EVENTS_PER_WRITE)) {
    await savePoints(db, events, points);
    await saveEvents(db, events);
  }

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
