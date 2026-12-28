# FOCOS-5: asistente sin clave, dentro de FOCOS

**Estado: plan aprobado por Carol el 28 dic 2026** ("Ahora si" a los puntos 1 y 2 del chat).

## Alcance
- `POST /api/llm/v1/chat/completions`: proxy al proveedor con la clave de la web (`LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL`; por defecto Groq, `openai/gpt-oss-120b`; los términos de Google exigen pago para usuarios del EEE).
- Manifiesto con `publisher_funded: true`. La clave propia sigue siendo opcional.
- `/agentes` como página de Next con el diseño de FOCOS y enlace desde el mapa.

## Fuera de alcance
Municipio de prueba (FOCOS-3).

## Contratos
Entrada y salida en formato OpenAI. El servidor fija el modelo y `max_tokens`, y descarta los demás campos y la cabecera `Authorization` del navegador. Errores en `text/plain`.

## Criterios de aceptación
1. Dado un cuerpo válido, entonces se reenvía con el modelo y la clave del servidor y `max_tokens` 1024.
2. Dado un cuerpo inválido, mayor de 64 KB o con herramientas que no son de la red, entonces 400 o 413 y no se llama al proveedor.
3. Dado un origen distinto del de la web, entonces 403.
4. Dado más de 20 peticiones por minuto de una IP o 500 al día en total, entonces 429 con aviso.
5. Dado que falta `LLM_API_KEY`, entonces 503 con aviso de usar la clave propia.
6. Dado un error del proveedor, entonces no se muestra su respuesta al visitante.
7. Dado el manifiesto, entonces `publisher_funded` es `true` y `base_url` es `/api/llm/v1`.

Límites: 20 por minuto y 40 al día por IP; 500 al día en total.
