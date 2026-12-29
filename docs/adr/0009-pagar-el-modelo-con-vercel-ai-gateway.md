# 0009: la web paga el modelo con Vercel AI Gateway

Sustituye a la 0006.

## Contexto
Groq no permitió el registro. Las bases del concurso piden que el proyecto se pueda probar gratis y sin restricciones hasta el 18 ene 2027, 17:00 (hora del Pacífico).

## Opciones
- Google Gemini gratis: sus términos exigen el servicio de pago para usuarios del EEE.
- Hugging Face: las cuentas gratuitas no incluyen créditos.
- Cloudflare Workers AI: gratis, pero el cupo diario (10.000 neuronas) daría para unas 20 preguntas con municipio (estimación).
- Vercel AI Gateway con saldo comprado (5 $).

## Decisión
Vercel AI Gateway con `openai/gpt-oss-120b`, el mismo modelo que antes. Es un servicio de pago: se acepta para que el chat no se quede sin cupo mientras el jurado lo prueba.

## Consecuencias
- Estimación sin medir: 5 $ dan para unas 7.000 peticiones, unas 1.000 preguntas con municipio.
- El gasto máximo es el saldo comprado mientras la recarga automática siga desactivada. El saldo caduca al año y no se devuelve.
- El proxy mantiene sus límites: 500 peticiones al día en total y 40 por IP.
- Se cambia de proveedor con `LLM_BASE_URL` y `LLM_MODEL`.
