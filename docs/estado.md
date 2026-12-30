# Estado (30 dic 2026)

- En producción: mapa, "incendios cerca de mí", `/embed` y API pública con CORS.
- Pendiente: hora de la última ingesta, red de agentes para el concurso.
- `npm audit --omit=dev` da 0 avisos. Los de desarrollo están en FOCOS-8.

## En revisión: FOCOS-2
Web agéntica en `public/agentes/` (rama `focos-2/web-agentica`), pendiente de aprobar la spec. Siguiente: FOCOS-3, ayuntamiento de prueba en otro origen.

## FOCOS-7
Consulta mundial. Los datos y la API están en producción; faltan `check_fires` y la red de agentes, que esperan a FOCOS-5.

## FOCOS-6
Parte 1 en producción desde el 30 dic: mapa mundial, buscador, dos idiomas y recorrido. En revisión, sus correcciones (rama `focos-6/correcciones`). Falta medir el rendimiento en un portátil. La parte 2, los agentes en el mapa, espera a FOCOS-5.
