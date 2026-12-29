# Estado (28 dic 2026)

- En producción: mapa, "incendios cerca de mí", `/embed` y API pública con CORS.
- Pendiente: hora de la última ingesta, caducidad de las IP del rate limit y aviso legal, red de agentes para el concurso.
- Avisos solo de desarrollo: lo que quede en `npm audit` sin `--omit=dev` requiere salto mayor (drizzle-kit).

## En revisión: FOCOS-2
Web agéntica en `public/agentes/` (rama `focos-2/web-agentica`), pendiente de aprobar la spec. Siguiente: FOCOS-3, ayuntamiento de prueba en otro origen.

## En revisión: FOCOS-5
Asistente sin clave y `/agentes` dentro del diseño de FOCOS. Falta comprar saldo de Vercel AI Gateway y guardar `LLM_API_KEY` en Vercel (ADR 0009). Siguiente: FOCOS-3.
