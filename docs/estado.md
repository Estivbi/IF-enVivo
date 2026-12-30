# Estado (30 dic 2026)

- En producción: mapa, "incendios cerca de mí", `/embed` y API pública con CORS.
- Pendiente: hora de la última ingesta, red de agentes para el concurso.
- `npm audit --omit=dev` da 0 avisos. Los de desarrollo están en FOCOS-8.

## En revisión: FOCOS-2
Web agéntica en `public/agentes/` (rama `focos-2/web-agentica`), pendiente de aprobar la spec. Siguiente: FOCOS-3, ayuntamiento de prueba en otro origen.

## FOCOS-5
Mergeado (PR 10). Asistente sin clave en `/agentes`, todavía con el diseño oscuro anterior y sin enlace desde el mapa (lo integra la parte 2 de FOCOS-6). Falta comprar saldo de Vercel AI Gateway y guardar `LLM_API_KEY` en Vercel (ADR 0009). Siguiente: FOCOS-3.

## FOCOS-7
Consulta mundial. Los datos y la API están en producción. En revisión, la parte 2: `check_fires` y la red de agentes para cualquier lugar (rama `focos-7/agentes-mundiales`). Falta probarla con el modelo real.

## FOCOS-6
Parte 1 en producción desde el 30 dic: mapa mundial, buscador, dos idiomas y recorrido. Correcciones mergeadas (PR 9). Falta medir el rendimiento en un portátil. La parte 2, los agentes en el mapa, va después de FOCOS-7.
