import type { Locale } from "./i18n";

/** Los textos admiten enlaces `[texto](https://…)`. Una lista es un array. */
export type PageContent = {
  title: string;
  description: string;
  intro: string;
  sections: { title: string; body: (string | string[])[] }[];
};

const REPO = "[github.com/Estivbi/IF-enVivo](https://github.com/Estivbi/IF-enVivo)";
const FIRMS = "[NASA FIRMS](https://firms.modaps.eosdis.nasa.gov/)";
const NOMINATIM = "[OpenStreetMap Nominatim](https://nominatim.openstreetmap.org/)";
const GEONAMES = "[GeoNames](https://www.geonames.org)";
const CC_BY = "[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)";
const CARTO = "[CARTO](https://carto.com/basemaps/)";
const ESRI = "[Esri World Imagery](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9)";
const EUMETSAT = "[EUMETSAT](https://www.eumetsat.int/)";
const GIBS = "[NASA GIBS](https://www.earthdata.nasa.gov/engage/open-data-services-software/earthdata-developer-portal/gibs-api)";

export const ABOUT: Record<Locale, PageContent> = {
  es: {
    title: "Sobre FOCOS",
    description: "Qué es FOCOS, cómo detectan incendios los satélites de la NASA y qué limitaciones tiene.",
    intro: "Un mapa para saber si los satélites han visto fuego cerca de cualquier lugar del mundo.",
    sections: [
      {
        title: "Para qué sirve",
        body: [
          "Durante un incendio, saber si hay fuego cerca y dónde es información crítica. Los servicios de emergencias son la referencia, pero sus comunicados pueden tardar.",
          "FOCOS no los sustituye. Enseña en un mapa si los satélites han detectado calor en una zona en las últimas horas. Nació en España y hoy cubre todo el mundo.",
        ],
      },
      {
        title: "Cómo funciona",
        body: [
          `El sensor VIIRS, a bordo de satélites que cruzan los polos, mide el calor de la superficie en cuadros de 375 metros. La NASA publica esas detecciones en abierto en ${FIRMS}.`,
          "FOCOS las consulta varias veces al día y agrupa las que están cerca en un mismo incendio. Es automático y puede equivocarse: dos incendios vecinos pueden salir como uno, o uno grande como varios.",
          `El nombre es el de la población más cercana, según ${NOMINATIM} en España y ${GEONAMES} en el resto del mundo.`,
        ],
      },
      {
        title: "Qué significa el tamaño",
        body: [
          "Una llama más grande tiene más detecciones. La potencia, en megavatios (MW), mide el calor que emite el fuego. FOCOS no da niveles de gravedad: eso corresponde a las autoridades.",
        ],
      },
      {
        title: "Limitaciones",
        body: [
          [
            "Hay entre 1 y 3 horas de retraso: el satélite tiene que pasar y la NASA que publicar los datos.",
            "Las nubes y el humo denso pueden tapar un incendio.",
            "Un fuego pequeño o muy reciente puede no aparecer.",
            "No todo el calor es un incendio: también se detectan quemas agrícolas, volcanes y antorchas de gas.",
            "«Activo» significa que hay detecciones recientes, no que se haya confirmado sobre el terreno.",
          ],
        ],
      },
      {
        title: "Datos y mapas",
        body: [
          [
            `Detecciones: ${FIRMS}.`,
            `Lugares: ${GEONAMES} (${CC_BY}) y ${NOMINATIM} (© colaboradores de OpenStreetMap).`,
            `Mapas: ${ESRI} y ${CARTO}.`,
            `Capas: ${GIBS} y ${EUMETSAT}.`,
          ],
        ],
      },
      { title: "Código abierto", body: [`Puedes ver el código, avisar de errores o contribuir en ${REPO}.`] },
    ],
  },
  en: {
    title: "About FOCOS",
    description: "What FOCOS is, how NASA satellites detect fires and what its limits are.",
    intro: "A map to find out whether satellites have seen fire near any place in the world.",
    sections: [
      {
        title: "What it is for",
        body: [
          "During a wildfire, knowing whether there is fire nearby, and where, is critical. Emergency services are the reference, but their updates can take time.",
          "FOCOS does not replace them. It shows on a map whether satellites have detected heat in an area in the last few hours. It started in Spain and now covers the whole world.",
        ],
      },
      {
        title: "How it works",
        body: [
          `The VIIRS sensor, on board polar-orbiting satellites, measures surface heat in squares of 375 metres. NASA publishes those detections openly in ${FIRMS}.`,
          "FOCOS checks them several times a day and groups the ones close together into a single fire. This is automatic and can be wrong: two neighbouring fires may show as one, or a large one as several.",
          `The name is that of the nearest town, from ${NOMINATIM} in Spain and ${GEONAMES} in the rest of the world.`,
        ],
      },
      {
        title: "What size means",
        body: [
          "A bigger flame has more detections. Power, in megawatts (MW), measures the heat the fire gives off. FOCOS does not give severity levels: that is up to the authorities.",
        ],
      },
      {
        title: "Limits",
        body: [
          [
            "There is a delay of 1 to 3 hours: the satellite has to pass over and NASA has to publish the data.",
            "Clouds and thick smoke can hide a fire.",
            "A small or very recent fire may not appear.",
            "Not all heat is a wildfire: farm burns, volcanoes and gas flares are detected too.",
            "“Active” means there are recent detections, not that anyone has confirmed it on the ground.",
          ],
        ],
      },
      {
        title: "Data and maps",
        body: [
          [
            `Detections: ${FIRMS}.`,
            `Places: ${GEONAMES} (${CC_BY}) and ${NOMINATIM} (© OpenStreetMap contributors).`,
            `Maps: ${ESRI} and ${CARTO}.`,
            `Layers: ${GIBS} and ${EUMETSAT}.`,
          ],
        ],
      },
      { title: "Open source", body: [`You can read the code, report problems or contribute at ${REPO}.`] },
    ],
  },
};

export const LEGAL: Record<Locale, PageContent> = {
  es: {
    title: "Aviso legal",
    description: "Condiciones de uso y privacidad de FOCOS.",
    intro: "Última actualización: diciembre de 2026.",
    sections: [
      {
        title: "1. Titular",
        body: [`FOCOS es un proyecto personal de código abierto, con licencia MIT, disponible en ${REPO}. No es una empresa ni un servicio comercial.`],
      },
      {
        title: "2. Finalidad",
        body: [
          `FOCOS muestra en un mapa las anomalías térmicas detectadas por satélite en todo el mundo y publicadas por ${FIRMS}. Se ofrece solo con fines informativos.`,
          "No es un servicio de emergencias ni sustituye al 112, a Protección Civil ni a los servicios de emergencias de cada país.",
        ],
      },
      {
        title: "3. Responsabilidad",
        body: [
          "Los datos llegan con un retraso de 1 a 3 horas y pueden contener errores, omisiones o falsos positivos.",
          [
            "No se garantiza que la información sea exacta, completa o actual, ni que el servicio esté siempre disponible.",
            "El titular no responde de las decisiones que se tomen a partir de estos datos.",
            "En una emergencia, llama al 112 en la Unión Europea o al número de emergencias de tu país.",
          ],
        ],
      },
      {
        title: "4. Propiedad intelectual",
        body: [
          "El código se publica con licencia [MIT](https://opensource.org/licenses/MIT). Los datos de incendios son de la NASA, y los mapas y las imágenes pertenecen a sus autores, con sus propias condiciones de uso.",
        ],
      },
      {
        title: "5. Privacidad y cookies",
        body: [
          "FOCOS no tiene registro ni formularios de contacto, y no usa cookies de seguimiento, publicidad ni analítica.",
          [
            "Dirección IP: se guarda junto a un contador de peticiones, para evitar abusos del servicio, y se borra normalmente en menos de 24 horas desde tu última visita. Si usas el asistente, en menos de 48 horas.",
            "Asistente: tus mensajes y el resultado de la consulta se envían al proveedor del modelo de lenguaje, a través de Vercel AI Gateway, o al que elijas si usas tu propia clave. FOCOS no los guarda. No escribas datos personales.",
            "País: se deduce de tu conexión para abrir el mapa en él. FOCOS no lo guarda.",
            "Ubicación: solo se pide si pulsas el botón. La posición exacta se queda en el navegador y al servidor se envía redondeada, a unos 10 km.",
            "Búsquedas: el lugar que escribes se envía al servidor para encontrarlo. FOCOS no lo guarda.",
            "Cookies propias: una recuerda el idioma (focos-lang) y otra que ya has visto el recorrido (focos-tour). Duran un año.",
            "Mapas: las imágenes se descargan de Esri, CARTO, la NASA y EUMETSAT, que reciben tu dirección IP y la zona del mapa que estás viendo.",
            "Alojamiento: la web está en Vercel y la base de datos en Neon.",
          ],
        ],
      },
      {
        title: "6. Fuentes",
        body: [
          [
            `${FIRMS}: detecciones de VIIRS.`,
            `${NOMINATIM}: nombres de lugares en España. © colaboradores de OpenStreetMap, licencia ODbL.`,
            `${GEONAMES}: lugares del resto del mundo y del buscador, con licencia ${CC_BY}. Se ha seleccionado una parte de los datos.`,
            `${CARTO}: mapa claro. © CARTO, © colaboradores de OpenStreetMap.`,
            `${ESRI}: vista satélite. © Esri, Maxar, Earthstar Geographics.`,
            `${GIBS} y ${EUMETSAT}: capas opcionales.`,
          ],
        ],
      },
      { title: "7. Ley aplicable", body: ["Este aviso se rige por la legislación española, incluida la Ley 34/2002 (LSSI-CE)."] },
    ],
  },
  en: {
    title: "Legal notice",
    description: "Terms of use and privacy of FOCOS.",
    intro: "Last updated: December 2026.",
    sections: [
      {
        title: "1. Owner",
        body: [`FOCOS is a personal open source project under the MIT licence, available at ${REPO}. It is not a company or a commercial service.`],
      },
      {
        title: "2. Purpose",
        body: [
          `FOCOS shows on a map the thermal anomalies detected by satellite around the world and published by ${FIRMS}. It is offered for information only.`,
          "It is not an emergency service and does not replace 112, civil protection or the emergency services of any country.",
        ],
      },
      {
        title: "3. Liability",
        body: [
          "The data arrives 1 to 3 hours late and may contain errors, omissions or false positives.",
          [
            "There is no guarantee that the information is accurate, complete or current, or that the service is always available.",
            "The owner is not liable for decisions made on the basis of this data.",
            "In an emergency, call 112 in the European Union or the emergency number of your country.",
          ],
        ],
      },
      {
        title: "4. Intellectual property",
        body: [
          "The code is published under the [MIT](https://opensource.org/licenses/MIT) licence. Fire data belongs to NASA, and maps and images belong to their authors, under their own terms of use.",
        ],
      },
      {
        title: "5. Privacy and cookies",
        body: [
          "FOCOS has no accounts or contact forms, and uses no tracking, advertising or analytics cookies.",
          [
            "IP address: stored next to a request counter, to prevent abuse of the service, and normally deleted within 24 hours of your last visit. If you use the assistant, within 48 hours.",
            "Assistant: your messages and the query result are sent to the language model provider, through Vercel AI Gateway, or to the one you choose if you use your own key. FOCOS does not store them. Do not type personal data.",
            "Country: worked out from your connection to open the map there. FOCOS does not store it.",
            "Location: requested only if you press the button. The exact position stays in your browser and is sent to the server rounded to about 10 km.",
            "Searches: the place you type is sent to the server to find it. FOCOS does not store it.",
            "Own cookies: one remembers the language (focos-lang) and another that you have seen the tour (focos-tour). They last one year.",
            "Maps: images are downloaded from Esri, CARTO, NASA and EUMETSAT, which receive your IP address and the area of the map you are viewing.",
            "Hosting: the website runs on Vercel and the database on Neon.",
          ],
        ],
      },
      {
        title: "6. Sources",
        body: [
          [
            `${FIRMS}: VIIRS detections.`,
            `${NOMINATIM}: place names in Spain. © OpenStreetMap contributors, ODbL licence.`,
            `${GEONAMES}: places in the rest of the world and in the search, under the ${CC_BY} licence. A selection of the data is used.`,
            `${CARTO}: light map. © CARTO, © OpenStreetMap contributors.`,
            `${ESRI}: satellite view. © Esri, Maxar, Earthstar Geographics.`,
            `${GIBS} and ${EUMETSAT}: optional layers.`,
          ],
        ],
      },
      { title: "7. Governing law", body: ["This notice is governed by Spanish law, including Law 34/2002 (LSSI-CE)."] },
    ],
  },
};
