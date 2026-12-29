# Estado (29 dic 2026)

- En producción: mapa, "incendios cerca de mí", `/embed` y API pública con CORS.
- Pendiente: hora de la última ingesta, caducidad de las IP del rate limit, red de agentes para el concurso.
- Avisos solo de desarrollo: lo que quede en `npm audit` sin `--omit=dev` requiere salto mayor (drizzle-kit).

## En revisión: FOCOS-2
Web agéntica en `public/agentes/` (rama `focos-2/web-agentica`), pendiente de aprobar la spec. Siguiente: FOCOS-3, ayuntamiento de prueba en otro origen.

## FOCOS-7
Consulta mundial. Los datos y la API están en producción; faltan `check_fires` y la red de agentes, que esperan a FOCOS-5.

## En revisión: FOCOS-6, parte 1
Mapa mundial, buscador, dos idiomas y recorrido (rama `focos-6/asistente-en-el-mapa`). Falta medir el rendimiento en un portátil. La parte 2, los agentes en el mapa, espera a FOCOS-5.
