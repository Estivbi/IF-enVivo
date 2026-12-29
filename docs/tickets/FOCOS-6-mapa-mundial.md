# FOCOS-6: mapa mundial (parte 1, sin agentes)

## Qué se construyó
- Portada con globo en vista satélite, llamas animadas y paneles claros (`src/components/dashboard.tsx`, `world-map.tsx`). El mapa pide a la API los incendios de la zona visible.
- Buscador de lugares y ubicación, con respuesta sin IA: distancia, antigüedad y aviso de emergencias (`place-search.tsx`, `answer-panel.tsx`, `src/lib/fire-view.ts`).
- País de la conexión al entrar, con la cabecera `x-vercel-ip-country`, que no se guarda.
- Español e inglés en el mapa, «Sobre» y el aviso legal (`src/lib/i18n.ts`, `src/lib/pages.ts`). El idioma lo decide `src/middleware.ts`.
- Entrada y recorrido de tres pasos en lugar del mensaje de bienvenida. `?tour=1` los abre siempre.

Queda la parte 2: respuestas de los agentes en el panel y el mapa en `/agentes`, después de FOCOS-5.

## Decisiones
- `/embed` sigue en español y solo con España, así que «Insertar este incendio» solo sale en los de España.
- Al elegir un incendio, la lista no cambia hasta que la persona mueve el mapa; si no, se perdería al acercarse.
- Con la ubicación, el 112 solo se cita si la posición cae dentro del país de la conexión y es de la UE.
- La interfaz dice «últimas 48 horas» porque un incendio puede seguir activo ese tiempo (deuda de FOCOS-7).
- El estilo de CARTO se descarga antes de cambiarlo: si falla, MapLibre borraría también los incendios.

## Probarlo
`npm run test:e2e` compila y prueba la web en Chromium con la API y los mapas simulados.

## Regenerar los encuadres
`node scripts/generar-paises.mjs` crea `src/data/country-bounds.json` desde `src/data/places.json`.

## Deuda
- El criterio 22 (30 fotogramas por segundo con 1.000 llamas) no está comprobado: en el contenedor, sin tarjeta gráfica, dio entre 11 y 23. Hay que medirlo en un portátil.
- Los mapas de Esri y CARTO tampoco se pueden ver desde el contenedor: revisarlos en la preview.
- Las IP del límite de peticiones no caducan. El aviso legal lo dice; falta borrarlas.
