# FOCOS-5: asistente sin clave, dentro de FOCOS

## Qué se construyó
- `POST /api/llm/v1/chat/completions` (`src/lib/llm-proxy.ts`): la web paga el modelo por defecto.
- `/agentes` es una página de Next con el diseño de FOCOS; los scripts de la red siguen en `public/agentes/`.

## Configuración
`LLM_API_KEY` en Vercel (sin facturación activada). `LLM_BASE_URL` y `LLM_MODEL` son opcionales.

## Límites
20 peticiones por minuto y 500 al día; 64 KB por petición; 2048 tokens de salida. Cada pregunta gasta unas 4 peticiones.

## Comprobado
Chrome con el modelo simulado. Falta un modelo real y medir si el cupo gratuito de Google alcanza.
