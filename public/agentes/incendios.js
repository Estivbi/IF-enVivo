// Cálculo determinista: el modelo nunca estima distancias ni antigüedad.

const MAX_FIRES = 3;
const MY_LOCATION = "mi-ubicacion";
const NOTICE =
  "No es un aviso oficial. En una emergencia, llama al número de emergencias local (112 en España y el resto de la UE).";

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
      countryCode: feature.properties.countryCode,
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

/** Coordenadas, códigos Plus o enlaces de mapas escritos a mano: no se envían, podrían ser la posición exacta. */
const looksLikeCoordinates = (text) =>
  (text.match(/\p{Nd}+/gu) ?? []).length > 1 || /\p{Nd}\s*[°º˚]|\p{Nd}{10}|\p{No}|\+|:\/\/|\.\p{L}{2,}\/|\p{L}{3,}\.\p{L}{3,}\.\p{L}{3,}/u.test(text);

const failure = (reason, code = "data", extra = {}) => ({ ok: false, code, reason, ...extra, notice: NOTICE });

const withoutCoords = ({ id, name, region, countryCode }) => ({ id, name, region, countryCode });

async function readJson(fetchFn, url) {
  try {
    const response = await fetchFn(url);
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}

/** Punto exacto y nombre del lugar pedido, o el fallo que hay que devolver. */
async function locate(place, location, fetchFn) {
  const query = typeof place === "string" ? place.trim() : "";
  if (query === MY_LOCATION) {
    return location
      ? { origin: location, resolvedPlace: { name: MY_LOCATION, region: null, countryCode: null } }
      : { error: failure("La persona no ha compartido su ubicación en la página.", "place") };
  }
  if (query.length < 2 || query.length > 80 || looksLikeCoordinates(query)) {
    return { error: failure("Falta el lugar: escribe una población o comparte tu ubicación en la página.", "place") };
  }
  const answer = await readJson(fetchFn, `/api/places?resolve=1&q=${encodeURIComponent(query)}`);
  if (answer?.kind === "found" && Array.isArray(answer.place?.coords)) {
    const { name, region, countryCode, coords } = answer.place;
    return { origin: coords, resolvedPlace: { name, region, countryCode } };
  }
  if (answer?.kind === "ambiguous" && Array.isArray(answer.candidates)) {
    const candidates = answer.candidates.map(withoutCoords);
    return { error: failure("No está claro qué lugar es: hay que elegir uno.", "ambiguous", { candidates }) };
  }
  if (answer?.kind === "area") {
    return { error: failure("Es un país o una región entera: hace falta una población.", "area") };
  }
  if (answer?.kind === "unknown") {
    return { error: failure("No se conoce ese lugar. Prueba con una población cercana y su país.", "place") };
  }
  return { error: failure("No se ha podido buscar el lugar.") };
}

/**
 * @param {object} options
 * @param {string} [options.place] Nombre, id de /api/places o "mi-ubicacion"
 * @param {[number, number] | null} [options.location] Ubicación compartida
 * @param {boolean} [options.coarse] Mide desde la ubicación redondeada (asistente)
 * @param {boolean} [options.includePast]
 * @param {(url: string) => Promise<Response>} [options.fetchFn]
 * @param {Date} [options.now]
 * @returns {Promise<any>}
 */
export async function checkFires({
  place,
  location = null,
  coarse = false,
  includePast = false,
  fetchFn = (url) => fetch(url),
  now = new Date(),
}) {
  const { error, origin, resolvedPlace } = await locate(place, location, fetchFn);
  if (error) return error;

  // Un decimal como máximo: la posición exacta no sale del navegador.
  const near = approximate(origin);
  const data = await readJson(fetchFn, `/api/fires?near=${near.join()}${includePast ? "&status=all" : ""}`);
  if (!Array.isArray(data?.features) || !data.meta) {
    return failure("Los datos de incendios no están disponibles.");
  }
  let fires;
  try {
    fires = nearestFires(data.features, coarse && resolvedPlace.name === MY_LOCATION ? near : origin);
  } catch {
    return failure("Los datos de incendios han llegado con un formato inesperado.");
  }
  const latest = data.meta.latestDetectionAt;
  return {
    ok: true,
    resolvedPlace: { ...resolvedPlace, countryCode: resolvedPlace.countryCode ?? data.meta.countryCode ?? null },
    fires,
    latestDetectionAt: latest,
    dataAgeHours: latest ? Math.max(0, Math.floor((now.getTime() - Date.parse(latest)) / 3_600_000)) : null,
    includesPast: includePast,
    notice: NOTICE,
  };
}
