# FOCOS-7: consultar incendios de cualquier lugar del mundo

**Estado: aprobada por Carol el 29 dic 2026.** Al empezar el código se ajustaron `lang` en `/api/places` y los incendios muy extensos (ver Contratos).

## Contexto
Carol pide que la consulta sea mundial; España es solo el origen del proyecto. Hoy está limitado a España en:

| Dónde | Límite |
|---|---|
| `src/lib/firms.ts` | Pide solo un rectángulo alrededor de España |
| `api/cron/ingest` | Descarta lo que Nominatim no sitúa en España |
| `check_fires` y la red | Solo admite capitales de provincia |
| `/api/fires` | Devuelve todo de una vez; con el mundo entero no es viable |
| Mapa, textos y metadatos | Centro, descripciones y 112 (van en FOCOS-6) |

## ¿Aguanta el plan gratuito?
Sí, con cambios. Datos consultados el 29 dic 2026:

| Límite | Consecuencia |
|---|---|
| FIRMS admite el mundo en una petición; 5.000 transacciones cada 10 min y las grandes pueden contar como varias | Sobra: hacemos una cada 20 min |
| Neon gratis: 1 GB y 5 GB de salida al mes | Hay que borrar lo antiguo y servir por zonas |
| Vercel Hobby: 300 s y 2 GB por función | Hay que subir `maxDuration` de 60 a 300 y agrupar más rápido |
| Nominatim: 1 petición por segundo | No sirve a escala mundial |

Volumen: un [estudio con VIIRS](https://essd.copernicus.org/preprints/essd-2026-387/essd-2026-387.pdf) cuenta 15,4 millones de incendios entre marzo de 2012 y diciembre de 2025, unos 3.000 nuevos al día de media. Su método de agrupar no es el nuestro, así que es orientativo. La agrupación actual compara todos los puntos entre sí: en una prueba, solo ese cálculo tardó 5 s con 10.000 puntos, y con 100.000 serían unos 9 minutos. **Sin medir:** el tamaño real de una descarga mundial, porque este entorno no llega a la NASA.

Fuentes: [FIRMS](https://firms.modaps.eosdis.nasa.gov/api/area/csv), [límite de FIRMS](https://forum.earthdata.nasa.gov/viewtopic.php?p=23833), [Neon](https://neon.com/pricing.md), [Vercel](https://vercel.com/docs/functions/limitations).

## Alcance
1. **Ingesta mundial** en la misma tarea de cada 20 min, con agrupación y emparejado por cuadrícula y escrituras por lotes. La agrupación da el mismo resultado que hoy y funciona a ambos lados del meridiano 180.
2. **Nombres.** En España, Nominatim como hasta ahora, con un máximo de 40 por ejecución; el resto queda para la siguiente. Se le pregunta dentro de España y hasta 10 km fuera, según el contorno de Natural Earth. Si no responde, el incendio se guarda con la población más cercana. Fuera, la población más cercana de GeoNames con su región y país.
3. **API por zona y por cercanía.**
4. **Búsqueda de lugares** del mundo con un listado propio (GeoNames, poblaciones de más de 5.000 habitantes, unas 50.000), sin servicio externo.
5. **`check_fires`** y la red de agentes aceptan cualquier lugar.
6. **Limpieza:** fuera de España se borran los incendios apagados hace más de 30 días.
7. **Una ingesta a la vez**, con `concurrency` en el workflow. El bloqueo actual no protege: es de sesión y el acceso HTTP a Neon no mantiene sesiones.

## Fuera de alcance
- Mapa mundial, buscador, panel, idiomas y textos (FOCOS-6). Hasta entonces la portada sigue mostrando España.
- Más satélites.
- Separar incendios de otras fuentes de calor. El satélite también ve volcanes, antorchas de gas y quemas agrícolas. FOCOS-6 lo explicará en los textos; el asistente lo dirá si se le pregunta.
- `/embed`, que sigue con España.

## Contratos

### `GET /api/fires`
- Sin zona ni punto: solo España, como hoy.
- `?bbox=oeste,sur,este,norte`: incendios de la zona, hasta 1.000, primero los de mayor potencia. Se redondea hacia fuera a grados enteros. Si oeste es mayor que este, cruza el meridiano 180.
- `?near=lon,lat`: los 50 más cercanos. Admite **un decimal como máximo**; con más responde 400, para que nadie envíe una posición exacta.
- `status=active|all` se combina con ambos. `bbox` y `near` juntos: 400.
- `properties` añade `countryCode`; `meta` añade `total` y `truncated`. Con `near`, `meta` lleva también `countryCode`, el país del punto (añadido en las correcciones de FOCOS-6). El resto no cambia.
- Caché de 5 min en la CDN y en cada instancia, para que cambiar la URL no gaste la salida de datos de Neon.

### `GET /api/places?q=`
- `q` de 2 a 80 caracteres. Hasta 8 resultados `{ id, name, region, countryCode, coords }`, por coincidencia y población. Sin distinguir tildes ni mayúsculas, y con nombres en varios idiomas («Londres», «London»).
- Mismo rate limit que `/api/fires`. No se guarda lo que se busca. Sin `lang`: GeoNames no dice en qué idioma está cada nombre; el del país lo traduce el navegador con `countryCode`.
- Con `&resolve=1` (parte 2) decide un único lugar para un nombre o un `id`: `{ kind: "found", place }`, `{ kind: "ambiguous", candidates }`, `{ kind: "area" }` si es un país o una región entera, o `{ kind: "unknown" }`. Lo usa `check_fires`, que corre en el navegador.

### `check_fires({ place, includePast? })`
- `place` es texto: un nombre («Valencia, Venezuela»), un `id` de `/api/places` o `mi-ubicacion`. No depende del DOM, así que sirve por el puente.
- `mi-ubicacion` sigue siendo un valor reservado, para poder rechazarlo desde fuera.
- Nombre ambiguo: `ok: false`, `code: "ambiguous"` y hasta 5 `candidates` (`id`, `name`, `region`, `countryCode`). Desconocido: `code: "place"`. País o región sin una ciudad que se llame igual («Grecia»): `code: "area"`, y se pide una población.
- Ambiguo es que haya otro lugar con el mismo nombre y al menos una décima parte de la población del mayor. Si está en España y se llama justo así, basta con una veinticincoava parte: «León», «Guadalajara» y «Cuenca» preguntan en vez de ir a México y Ecuador, y «Mérida» ofrece la de España (ajuste del 30 dic, **pendiente de que Carol lo valide en la PR**). Así «Paris» es Francia y «Valencia» pregunta. Un nombre alternativo de GeoNames solo cuenta si se parece al principal o si esa ciudad es más de diez veces mayor: «Zaragoza» no pregunta por Tijuana, y «Gerona» sí pregunta por Girona.
- Las siglas de los estados de EE. UU. valen como región. Si también son un país («CA») y hay un lugar en cada uno, pregunta.
- Si el nombre existe pero no en la región o el país indicados, también da candidatos.
- Un texto con forma de coordenadas se rechaza sin enviarlo.
- El resultado añade `resolvedPlace` (`name`, `region`, `countryCode`; con `mi-ubicacion`, solo el país) y, en cada incendio, `countryCode`. Sigue sin devolver coordenadas.
- `notice`: no es un aviso oficial; en una emergencia, el número de emergencias local (112 en España y el resto de la UE).

### Privacidad
El navegador pide `near` con el punto redondeado a 0,1° y calcula la distancia exacta con los resultados. El asistente sigue recibiendo distancias desde el punto redondeado.

### Incendios muy extensos
En sabanas y zonas agrícolas, cientos de focos encadenados pueden formar un grupo enorme, y la distancia a su centro sería engañosa. Los grupos de más de 50 km se parten en celdas fijas de 0,25°, y uno de los trozos conserva el identificador.

### Base de datos
Migración `0004`: `country_code` en `fire_events` (los existentes, `ES`) e índice por latitud y longitud. No borra nada.

### Configuración
`INGEST_AREA`: `world` (por defecto) o `es`.

### Página `/agentes`
El desplegable de capitales pasa a ser un campo de texto con el mismo aspecto. Si el nombre es ambiguo, muestra los candidatos para elegir. El rediseño va en FOCOS-6.

## Criterios de aceptación
1. Dados puntos en varios continentes, cuando se ingieren, entonces se crean incendios con su `countryCode`.
2. Dados los datos de prueba actuales, entonces la agrupación nueva da los mismos grupos que la actual.
3. Dados 100.000 puntos sintéticos, entonces agrupar tarda menos de 10 s.
4. Dado un grupo de más de 50 km, entonces se parte y ningún incendio supera esa extensión. Dados puntos a ambos lados del meridiano 180, entonces forman un solo incendio con el centro bien situado.
5. Dados más de 40 incendios nuevos en España, entonces se nombran 40 y el resto en ejecuciones siguientes, sin perder ninguno.
6. Dado un incendio fuera de España, entonces tiene la población más cercana y no se llama a Nominatim.
7. Dado `INGEST_AREA=es`, entonces solo se crean incendios en España y no se cierran ni borran los demás.
8. Dado `/api/fires` sin zona ni punto, entonces solo hay incendios de España.
9. Dado `bbox`, entonces solo salen incendios de la zona, también si cruza el meridiano 180, y `truncated` avisa si hay más de 1.000.
10. Dado `near`, entonces salen ordenados por distancia, y con más de un decimal responde 400.
11. Dado «Londres», «London» o «são paulo» sin tilde, entonces `/api/places` devuelve la ciudad correcta.
12. Dado un nombre ambiguo, entonces `check_fires` devuelve candidatos y ningún incendio.
13. Dado `mi-ubicacion`, entonces ninguna petición lleva más de un decimal de las coordenadas.
14. Dado un incendio apagado hace más de 30 días, entonces se borra fuera de España y se conserva en España.
15. Dada la red de agentes, entonces no dice que solo sirve para España, `guia` pide elegir si hay ambigüedad y `build_network.mjs --check` pasa.
16. Dado que FIRMS falla, entonces no se cierra ni se borra ningún incendio.

Se prueban con Vitest. La rama pasa por `seguridad`: cambia el cron y la API pública.

## Riesgos
- **Tamaño real sin medir.** Se ve en la primera ingesta. Si no cabe en 300 s, `INGEST_AREA=es` y revisar.
- **Espacio y salida de datos.** Se miran en Neon a las 24 h y antes de entregar. Si crece demasiado, se bajan los 30 días.
- **Menos precisión fuera de España.** En zonas despobladas la población más cercana puede estar lejos: el nombre dirá «cerca de».

## Orden
FOCOS-5, **FOCOS-7**, FOCOS-3 y FOCOS-6. FOCOS-3 usa el nuevo `place` y FOCOS-6, la API por zonas y la búsqueda.

La ingesta y la API no tocan archivos de FOCOS-5: se pueden empezar al aprobar esta spec. `check_fires` espera a que FOCOS-5 esté en `main`.

**Le toca a Carol:** aplicar la migración en Neon antes de mergear, y crear y mergear la PR. El listado sale de dos paquetes públicos con datos de GeoNames, así que no hace falta descargar nada.
