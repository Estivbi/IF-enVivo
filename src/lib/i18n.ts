export type Locale = "es" | "en";

export const LOCALE_COOKIE = "focos-lang";
export const LOCALE_HEADER = "x-focos-lang";

export function isLocale(value: unknown): value is Locale {
  return value === "es" || value === "en";
}

/** `?lang=`, después lo elegido antes y después el navegador. Inglés si no está en español. */
export function pickLocale(
  param: string | null | undefined,
  saved: string | null | undefined,
  acceptLanguage: string | null | undefined,
): Locale {
  if (isLocale(param)) return param;
  if (isLocale(saved)) return saved;
  return /^\s*es\b/i.test(acceptLanguage ?? "") ? "es" : "en";
}

const es = {
  title: "FOCOS: incendios del mundo vistos por satélite",
  description:
    "Mapa de incendios de todo el mundo a partir de los satélites de la NASA, con 1 a 3 horas de retraso. No es un aviso oficial.",
  skip: "Saltar al contenido",
  intro: "Incendios vistos desde el espacio",
  skipIntro: "Saltar la entrada",
  lead: "Incendios de todo el mundo vistos por los satélites de la NASA, con 1 a 3 horas de retraso.",
  notOfficial: "No es un aviso oficial.",
  language: "Idioma",
  search: {
    label: "Incendios cerca de",
    placeholder: "Ciudad o pueblo, por ejemplo Perth",
    submit: "Buscar",
    locate: "Usar mi ubicación",
    locating: "Buscando tu ubicación",
    results: "Lugares",
    none: "No hay ningún lugar con ese nombre. Prueba con una población cercana.",
    failed: "No se ha podido buscar. Prueba otra vez.",
    noGeolocation: "Tu navegador no puede dar la ubicación.",
    denied: "Has denegado la ubicación. Puedes escribir un lugar.",
    noPosition: "No se ha podido obtener tu ubicación. Puedes escribir un lugar.",
  },
  view: {
    showing: "Se muestra",
    connecting: ", el país desde el que te conectas",
    world: "todo el mundo",
    area: "la zona del mapa",
    seeWorld: "Ver todo el mundo",
    strongest: (shown: string, total: string) => `Los ${shown} incendios más potentes de ${total}. Acércate para ver el resto.`,
  },
  list: {
    title: "Últimos en esta zona",
    byDistance: (place: string) => `Más cercanos a ${place}`,
    open: "Lista de incendios",
    close: "Cerrar la lista",
    empty: "No hay incendios activos en esta zona.",
    more: (count: string) => `Se listan los ${count} primeros. Acércate para ver el resto.`,
    loading: "Cargando incendios",
    failed: "No se han podido cargar los incendios.",
    retry: "Reintentar",
  },
  fire: {
    unnamed: "Lugar sin nombre",
    active: "Activo",
    inactive: "Inactivo",
    activeHelp: "El satélite lo ha detectado en las últimas 48 horas.",
    inactiveHelp: "Sin detecciones recientes.",
    lastSeen: (ago: string) => `última detección ${ago}`,
    detections: (count: string, power: string) => (power ? `${count} detecciones, hasta ${power} MW` : `${count} detecciones`),
    official: "Buscar información oficial",
    officialQuery: (place: string) => `incendio ${place} información oficial emergencias`,
    away: (km: string) => `a ${km} km`,
  },
  key: {
    sizes: "de 3 a 30 o más",
    help: "Llama más grande: más detecciones del satélite. No es un nivel oficial de gravedad.",
  },
  embed: {
    map: "Insertar el mapa de España en tu web",
    fire: "Insertar este incendio en tu web",
    code: "Código HTML para insertar el mapa",
    copy: "Copiar código",
    copied: "Copiado",
    frameTitle: "Mapa de incendios FOCOS",
  },
  map: {
    label: "Mapa de incendios del mundo",
    unavailable: "Tu navegador no puede mostrar el mapa. La lista y la búsqueda sí funcionan.",
    type: "Tipo de mapa",
    satellite: "Satélite",
    streets: "Mapa",
    streetsFailed: "No se ha podido cargar el mapa claro.",
    zoomIn: "Acercar",
    zoomOut: "Alejar",
    credits: "Mostrar u ocultar los créditos",
    closePopup: "Cerrar la ficha",
    layers: "Capas",
    nasa: "Imagen de la NASA de ayer",
    nasaHelp: "Foto del satélite VIIRS del día anterior, donde se ve el humo.",
    msg: "Focos de EUMETSAT",
    msgHelp: "Satélite MSG, para Europa y África. Cada bloque mide unos 3 km.",
    mtg: "Temperatura del fuego de EUMETSAT",
    mtgHelp: "Satélite MTG, para Europa y África, con más detalle que MSG.",
  },
  answer: {
    label: "Respuesta",
    question: (place: string) => `¿Hay un incendio cerca de ${place}?`,
    here: "ti",
    loading: "Buscando incendios cerca",
    failed: "No se han podido consultar los incendios. Prueba otra vez.",
    close: "Cerrar",
    from: (place: string, fire: string) => `de ${place} al incendio activo más cercano, en ${fire}`,
    seen: (ago: string) => `Visto por el satélite ${ago}.`,
    next: (km: string, fire: string) => `El siguiente está a ${km} km, en ${fire}.`,
    none: (km: string, place: string) => `No hay incendios activos a menos de ${km} km de ${place}`,
    nearest: (km: string, fire: string, ago: string) => `El más cercano está a ${km} km, en ${fire}, visto por el satélite ${ago}.`,
    limits: "El satélite puede no ver fuegos pequeños o bajo las nubes.",
    nothing: "No hay ningún incendio activo en los datos ahora mismo.",
    emergency: (number: string) => `No es un aviso oficial. En una emergencia llama al ${number}.`,
    emergencyLocal: "No es un aviso oficial. En una emergencia llama a tu número de emergencias local.",
  },
  tour: {
    label: "Cómo usar FOCOS",
    step: (step: string, total: string) => `${step} de ${total}`,
    next: "Siguiente",
    done: "Entendido",
    skip: "Saltar",
    steps: [
      {
        title: "Cada llama es calor visto desde el espacio",
        text: "Los satélites lo han detectado en las últimas 48 horas. Casi siempre es un incendio, pero también puede ser una quema agrícola, un volcán o una antorcha de gas.",
      },
      {
        title: "Busca cualquier lugar",
        text: "Escribe una ciudad o usa tu ubicación. FOCOS mide la distancia hasta el incendio activo más cercano. Tu posición exacta no sale del navegador.",
      },
      {
        title: "Mira lo grande que es",
        text: "Una llama más grande tiene más detecciones. Elige un incendio para verlas una a una, del amarillo al rojo según su potencia. No es un nivel oficial de gravedad.",
      },
    ],
  },
  nav: { about: "Sobre FOCOS", legal: "Aviso legal", code: "Código", back: "Volver al mapa" },
};

const en: typeof es = {
  title: "FOCOS: wildfires around the world, seen by satellite",
  description:
    "Map of fires around the world from NASA satellites, 1 to 3 hours behind real time. Not an official alert.",
  skip: "Skip to content",
  intro: "Fires seen from space",
  skipIntro: "Skip intro",
  lead: "Fires around the world, seen by NASA satellites, 1 to 3 hours behind real time.",
  notOfficial: "Not an official alert.",
  language: "Language",
  search: {
    label: "Find fires near",
    placeholder: "City or town, for example Perth",
    submit: "Search",
    locate: "Use my location",
    locating: "Finding your location",
    results: "Places",
    none: "No place has that name. Try a town nearby.",
    failed: "The search did not work. Try again.",
    noGeolocation: "Your browser cannot share a location.",
    denied: "Location access is blocked. You can type a place instead.",
    noPosition: "Your location could not be found. You can type a place instead.",
  },
  view: {
    showing: "Showing",
    connecting: ", the country you are connecting from",
    world: "the whole world",
    area: "the map area",
    seeWorld: "See the whole world",
    strongest: (shown, total) => `The ${shown} strongest fires of ${total}. Zoom in to see the rest.`,
  },
  list: {
    title: "Latest in this view",
    byDistance: (place) => `Closest to ${place}`,
    open: "Fire list",
    close: "Close the list",
    empty: "No active fires in this view.",
    more: (count) => `The first ${count} are listed. Zoom in to see the rest.`,
    loading: "Loading fires",
    failed: "The fires could not be loaded.",
    retry: "Try again",
  },
  fire: {
    unnamed: "Unnamed place",
    active: "Active",
    inactive: "Inactive",
    activeHelp: "Detected by satellite in the last 48 hours.",
    inactiveHelp: "No recent detections.",
    lastSeen: (ago) => `last detected ${ago}`,
    detections: (count, power) => (power ? `${count} detections, up to ${power} MW` : `${count} detections`),
    official: "Search for official information",
    officialQuery: (place) => `wildfire ${place} official emergency information`,
    away: (km) => `${km} km away`,
  },
  key: {
    sizes: "3 to 30 or more",
    help: "Bigger flame: more satellite detections. This is not an official severity level.",
  },
  embed: {
    map: "Embed the map of Spain in your site",
    fire: "Embed this fire in your site",
    code: "HTML code to embed the map",
    copy: "Copy code",
    copied: "Copied",
    frameTitle: "FOCOS wildfire map",
  },
  map: {
    label: "Map of fires around the world",
    unavailable: "Your browser cannot show the map. The list and the search still work.",
    type: "Map type",
    satellite: "Satellite",
    streets: "Map",
    streetsFailed: "The light map could not be loaded.",
    zoomIn: "Zoom in",
    zoomOut: "Zoom out",
    credits: "Show or hide credits",
    closePopup: "Close",
    layers: "Layers",
    nasa: "NASA image from yesterday",
    nasaHelp: "VIIRS satellite photo from the day before, where smoke is visible.",
    msg: "EUMETSAT fire detections",
    msgHelp: "MSG satellite, for Europe and Africa. Each block is about 3 km wide.",
    mtg: "EUMETSAT fire temperature",
    mtgHelp: "MTG satellite, for Europe and Africa, with more detail than MSG.",
  },
  answer: {
    label: "Answer",
    question: (place) => `Is there a fire near ${place}?`,
    here: "you",
    loading: "Looking for fires nearby",
    failed: "The fires could not be checked. Try again.",
    close: "Close",
    from: (place, fire) => `from ${place} to the nearest active fire, in ${fire}`,
    seen: (ago) => `Last seen by satellite ${ago}.`,
    next: (km, fire) => `The next one is ${km} km away, in ${fire}.`,
    none: (km, place) => `No active fires within ${km} km of ${place}`,
    nearest: (km, fire, ago) => `The nearest one is ${km} km away, in ${fire}, last seen by satellite ${ago}.`,
    limits: "Satellites can miss small fires and fires under cloud.",
    nothing: "There are no active fires in the data right now.",
    emergency: (number) => `Not an official alert. In an emergency call ${number}.`,
    emergencyLocal: "Not an official alert. In an emergency call your local emergency number.",
  },
  tour: {
    label: "How to use FOCOS",
    step: (step, total) => `${step} of ${total}`,
    next: "Next",
    done: "Done",
    skip: "Skip",
    steps: [
      {
        title: "Each flame is heat seen from space",
        text: "Satellites detected it in the last 48 hours. Most are wildfires, but some are farm burns, volcanoes or gas flares.",
      },
      {
        title: "Search for any place",
        text: "Type a city or use your location. FOCOS measures the distance to the nearest active fire. Your exact position stays in your browser.",
      },
      {
        title: "See how big it is",
        text: "A bigger flame has more detections. Pick a fire to see them one by one, from yellow to red by power. This is not an official severity level.",
      },
    ],
  },
  nav: { about: "About FOCOS", legal: "Legal notice", code: "Code", back: "Back to the map" },
};

export const MESSAGES = { es, en };
export type Messages = typeof es;

export function countryName(code: string | null, locale: Locale): string | null {
  try {
    return (code && new Intl.DisplayNames([locale], { type: "region", fallback: "none" }).of(code)) || null;
  } catch {
    return null;
  }
}

export function timeAgo(iso: string, locale: Locale, now = Date.now()): string {
  const minutes = Math.max(1, Math.round((now - new Date(iso).getTime()) / 60_000));
  const format = new Intl.RelativeTimeFormat(locale, { numeric: "always" });
  if (minutes < 60) return format.format(-minutes, "minute");
  if (minutes < 48 * 60) return format.format(-Math.round(minutes / 60), "hour");
  return format.format(-Math.round(minutes / 1440), "day");
}
