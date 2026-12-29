# Estado (28 dic 2026)

- En producción: mapa, "incendios cerca de mí", `/embed` y API pública con CORS.
- Pendiente: hora de la última ingesta, caducidad de las IP del rate limit y aviso legal, red de agentes para el concurso.
- Avisos solo de desarrollo: lo que quede en `npm audit` sin `--omit=dev` requiere salto mayor (drizzle-kit).

## En revisión: FOCOS-2
Web agéntica en `public/agentes/` (rama `focos-2/web-agentica`), pendiente de aprobar la spec. Siguiente: FOCOS-3, ayuntamiento de prueba en otro origen.

## En curso: FOCOS-7
Consulta mundial. Hechos los datos y la API; faltan `check_fires` y la red de agentes, que esperan a FOCOS-5. Antes de mergear hay que aplicar `drizzle/0004_country_code.sql` en Neon.
