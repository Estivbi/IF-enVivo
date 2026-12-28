# 0006: la web paga el modelo por defecto, con Groq

## Contexto
Las bases del concurso piden probar el proyecto gratis y sin restricciones.

## Opciones
- Clave del visitante: descartada como única vía.
- Google Gemini gratis: sus términos exigen pago para usuarios del EEE.
- Hugging Face: las cuentas gratuitas no incluyen créditos.
- Créditos de Otari: solo para los primeros inscritos.
- Groq gratis.

## Decisión
Groq (`openai/gpt-oss-120b`) a través de un proxy con límites. La clave propia sigue disponible.

## Consecuencias
Sin coste, pero con cupo pequeño (unas 100 peticiones al día, unas 25 preguntas). Se cambia con `LLM_BASE_URL` y `LLM_MODEL`.
