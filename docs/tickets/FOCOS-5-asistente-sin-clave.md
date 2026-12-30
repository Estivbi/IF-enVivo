# FOCOS-5: asistente sin clave, dentro de FOCOS

## Qué se construyó
- `POST /api/llm/v1/chat/completions` (`src/lib/llm-proxy.ts`): la web paga el modelo por defecto.
- `/agentes` es una página de Next con la cabecera de FOCOS y el diseño oscuro anterior, hasta la parte 2 de FOCOS-6; los scripts de la red siguen en `public/agentes/`.

## Configuración
`LLM_API_KEY` en Vercel: clave de AI Gateway, con saldo comprado y la recarga automática desactivada. `LLM_BASE_URL` y `LLM_MODEL` son opcionales.

## Límites
20 peticiones por minuto y 500 al día (40 por IP); 64 KB por petición; 1024 tokens de salida. Cada pregunta gasta unas 4 peticiones. Los contadores diarios (claves `day:`) sobreviven 24 h a la limpieza de IP de la ingesta.

## Riesgos conocidos
- El proxy acepta cualquier prompt de quien falsifique `Origin` fuera del navegador. El coste lo acotan los límites, el saldo y el presupuesto que se ponga en la clave.
- Con peticiones al máximo de tamaño, los 5 $ podrían durar pocos días. Medir una conversación real y bajar el tope de 64 KB si sobra.
- Con unas 13 IP (o una sola conexión IPv6 con varias redes /64) se puede agotar el cupo diario de todos. Si pasa, añadir Vercel BotID o una regla del firewall.

## Comprobado
`e2e/agentes.spec.ts` con el modelo simulado. Falta un modelo real y medir el gasto por pregunta.
