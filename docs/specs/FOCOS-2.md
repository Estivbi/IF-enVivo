# FOCOS-2: web agéntica de FOCOS

**Estado: pendiente de aprobación de Carol.** La rama no se fusiona hasta que la apruebe.

## Contexto
Entrada al Open Agentic Web Challenge (11 ene 2027). El perfil pide una web estática con manifiesto, red Neuro SAN y el runtime de navegador de la skill `agentify-website`, copiado sin cambios.

## Alcance
- `public/agentes/`: página, manifiesto, red `focos` (agente `guia` y especialista `analista`), acción `check_fires`, runtime copiado.
- Cálculo determinista de distancia y antigüedad en `public/agentes/incendios.js`.
- Lugar: ubicación del navegador o capital de provincia. Interfaz en español e inglés.
- Cabeceras propias para `/agentes`.

## Fuera de alcance
Ayuntamiento de prueba, consentimiento entre orígenes y vídeo (FOCOS-3 en adelante).

## Contratos
- Lee `GET /api/fires` y `?status=all` (incluye apagados; se etiquetan como pasados).
- `website_check_fires({ place, includePast? })`, efecto `read`. `place` es `"mi-ubicacion"` o el id de una capital. Devuelve como máximo 3 incendios con `municipality`, `province`, `status`, `distanceKm` entero y `lastDetectedAt`, más `ok`, `place`, `latestDetectionAt`, `dataAgeHours`, `includesPast` y `notice`. Nunca devuelve coordenadas, y con `mi-ubicacion` las distancias del asistente se calculan desde un punto redondeado a 0,1°.

## Criterios de aceptación
1. Dado un lugar y varios incendios, entonces salen ordenados por distancia, como máximo 3.
2. Dado `latestDetectionAt`, entonces `dataAgeHours` son las horas enteras transcurridas; sin fecha, `null`.
3. Dado cualquier resultado, entonces no contiene coordenadas y `notice` remite al 112.
4. Dado que la API falla o responde otra cosa, entonces devuelve `ok: false` con motivo y ningún incendio.
5. Dado `mi-ubicacion` sin permiso o sin ubicación compartida, entonces devuelve `ok: false` y no consulta.
6. Dado `includePast`, entonces pide `status=all` y marca `includesPast`.
7. Dado el manifiesto y la red, entonces hay dos agentes, `analista` usa `website_check_fires` y `build_network.mjs --check` pasa.
8. Dada la ubicación de la persona, entonces el asistente trabaja con ella redondeada a 0,1°.
9. Dado un incendio mal formado, entonces devuelve `ok: false`.
10. Dada una consulta del asistente sin lugar válido, entonces no responde con otro lugar: `place` es obligatorio y la página no preselecciona ninguno.
