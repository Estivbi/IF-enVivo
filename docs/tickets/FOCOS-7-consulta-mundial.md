# FOCOS-7: consulta mundial (parte 1, datos y API)

## Qué se construyó
- Ingesta de todo el mundo cada 20 min (`src/lib/ingest.ts`), con la agrupación y el emparejado sobre una cuadrícula (`src/lib/spatial-grid.ts`).
- Nombres: Nominatim en España y junto a sus fronteras; en el resto, la población más cercana (`src/lib/places.ts`).
- `GET /api/fires` por zona (`bbox`) y por cercanía (`near`), y `GET /api/places`.

Queda la parte 2, `check_fires` y la red de agentes, que espera a FOCOS-5.

## Publicarlo
1. Ejecutar `drizzle/0004_country_code.sql` en el editor SQL de Neon **antes** de mergear. La versión actual de la web sigue funcionando después.
2. Mergear y lanzar a mano el workflow «FOCOS ingest cron». Su salida dice cuántas detecciones e incendios ha guardado.
3. Mirar el espacio usado en Neon a las 24 h.

Si algo falla: `INGEST_AREA=es` en Vercel y redeploy.

## Regenerar el listado de lugares
`scripts/generar-lugares.mjs` con `cities5000.json` (paquete de PyPI `geonamescache` 3.0.2) y `admin1.json` (paquete de npm `cities.json` 1.1.67). Los dos son datos de GeoNames, CC BY 4.0.

## Qué se midió
Con 105.000 detecciones inventadas y repartidas al azar, agrupar tarda 0,3 s y la primera ingesta 28 s contra un Postgres en memoria. Falta medirlo con datos reales y Neon.

## Qué se aprendió
- El bloqueo `pg_try_advisory_lock` no protegía: cada consulta HTTP a Neon va en su propia sesión. Ahora lo evita `concurrency` en el workflow; una llamada manual a la vez que el cron podría duplicar incendios.
- FIRMS puede responder 200 con un texto de error: se comprueba que llegue un CSV antes de cerrar incendios.
- Cerca de la frontera, la población más próxima puede ser de otro país: ahí decide Nominatim.
- Los tests de base de datos usan PGlite con las migraciones reales.

## Deuda
- Un incendio puede seguir activo hasta 48 h: mientras FIRMS lo incluye en su ventana de dos días, no se cierra. Ya pasaba antes.
- Fuera de España, junto a una frontera, el país puede ser el del pueblo vecino.
