// Cálculo determinista: el modelo nunca estima distancias ni antigüedad.

const MAX_FIRES = 3;
const NOTICE = "No es un aviso oficial. En una emergencia, llama al 112.";

/**
 * @param {[number, number]} a [lon, lat]
 * @param {[number, number]} b [lon, lat]
 * @returns {number} distancia en km (haversine)
 */
function distanceKm([lon1, lat1], [lon2, lat2]) {
  const rad = (deg) => (deg * Math.PI) / 180;
  const h =
    Math.sin(rad(lat2 - lat1) / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/**
 * @param {any[]} features Features de GET /api/fires
 * @param {[number, number]} origin [lon, lat]
 */
export function nearestFires(features, origin) {
  return features
    .map((feature) => ({
      municipality: feature.properties.municipality,
      province: feature.properties.province,
      status: feature.properties.status,
      distanceKm: Math.round(distanceKm(origin, feature.geometry.coordinates)),
      lastDetectedAt: feature.properties.lastDetectedAt,
    }))
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, MAX_FIRES);
}

/**
 * Redondea a 0,1° (unos 10 km) para que las distancias no delaten la ubicación.
 *
 * @param {[number, number] | null} origin
 * @returns {[number, number] | null}
 */
export function approximate(origin) {
  return origin && [Math.round(origin[0] * 10) / 10, Math.round(origin[1] * 10) / 10];
}

const failure = (reason, code = "data") => ({ ok: false, code, reason, notice: NOTICE });

/**
 * @param {object} options
 * @param {[number, number] | null} options.origin
 * @param {boolean} [options.includePast]
 * @param {(url: string) => Promise<Response>} [options.fetchFn]
 * @param {Date} [options.now]
 * @returns {Promise<any>}
 */
export async function checkFires({ origin, includePast = false, fetchFn = (url) => fetch(url), now = new Date() }) {
  if (!origin) {
    return failure("Falta el lugar: elige una capital o comparte tu ubicación en la página.", "place");
  }
  let data;
  try {
    const response = await fetchFn(includePast ? "/api/fires?status=all" : "/api/fires");
    if (!response.ok) {
      return failure(`Los datos de incendios no están disponibles (HTTP ${response.status}).`);
    }
    data = await response.json();
  } catch {
    return failure("No se han podido leer los datos de incendios.");
  }
  const unexpected = "Los datos de incendios han llegado con un formato inesperado.";
  if (!Array.isArray(data?.features) || !data.meta) {
    return failure(unexpected);
  }
  let fires;
  try {
    fires = nearestFires(data.features, origin);
  } catch {
    return failure(unexpected);
  }
  const latest = data.meta.latestDetectionAt;
  return {
    ok: true,
    fires,
    latestDetectionAt: latest,
    dataAgeHours: latest ? Math.floor((now.getTime() - Date.parse(latest)) / 3_600_000) : null,
    includesPast: includePast,
    notice: NOTICE,
  };
}
