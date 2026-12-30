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
- El 112 se decide con el país de la posición redondeada, que da `/api/fires?near=` en `meta.countryCode`. Antes se usaba el encuadre del mapa y fallaba en Canarias, Azores y Madeira.
- La interfaz dice «últimas 48 horas» porque un incendio puede seguir activo ese tiempo (deuda de FOCOS-7).
- El estilo de CARTO se descarga antes de cambiarlo: si falla, MapLibre borraría también los incendios.

## Probarlo
`npm run test:e2e` compila y prueba la web en Chromium con la API y los mapas simulados.

## Regenerar los encuadres
`node scripts/generar-paises.mjs` crea `src/data/country-bounds.json` desde `src/data/places.json`.

## Deuda
- El criterio 22 (30 fotogramas por segundo con 1.000 llamas) no está comprobado: en el contenedor, sin tarjeta gráfica, dio entre 11 y 23. Hay que medirlo en un portátil.
- Los mapas de Esri y CARTO tampoco se pueden ver desde el contenedor: revisarlos en la preview.
- Si el cron de GitHub se para, las IP tampoco se borran.
- El aviso legal no da un contacto para temas de privacidad.
- En Martinica no se cita el 112: falta una fuente que lo confirme.
- Pegado a una frontera, el país puede ser el del pueblo vecino.

## Revisión tras el merge
`pr-reviewer` y `seguridad` se pasaron después de mergear la parte 1, no antes como pide el kit. Encontraron el fallo del 112, dos pérdidas de foco, las IP sin borrar y tests que no probaban su criterio. Se corrigen en la rama `focos-6/correcciones`.

Antes de entregar esa rama se pasaron otra vez los dos. `seguridad`, sin bloqueos. `pr-reviewer` pidió decidir el 112 en los territorios de la UE con código propio; también se arregló la ficha del mapa, que se cerraba al pulsarla.

Lo que queda, sin relación directa con el ticket, está en `docs/backlog/FOCOS-8.md`.
