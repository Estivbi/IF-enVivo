# AGENTS.md — Contrato de trabajo de FOCOS

Fuente de verdad para los agentes y las personas que trabajan en este repositorio. Lo leen Claude Code, Codex, Antigravity y otras herramientas de IA.

**Antes de empezar cualquier tarea, lee `.agents/rules/stibios-base.md`**: reglas comunes (flujo SDD/TDD, ramas, commits, seguridad y, según módulos, diseño), generadas desde `stibios.config.yml`. Si algo de este archivo choca con la base, manda este archivo.

**Flujo de trabajo:** skills `ticket`, `exportar`, `spec`, `planificar`, `tareas`, `test` y `documentar` en `.agents/skills/` (Codex, Antigravity) y `.claude/skills/` (Claude Code). Si tu herramienta no carga skills, abre el `SKILL.md` correspondiente y síguelo.

## Qué es FOCOS

Mapa de incendios casi en tiempo real, detectados automáticamente a partir de datos satelitales (NASA FIRMS/VIIRS). Nació para España y guarda datos de todo el mundo (FOCOS-7), que la portada muestra en español e inglés (FOCOS-6). `/embed` sigue siendo solo de España. Se está ampliando con una capa de agentes para el Open Agentic Web Challenge (entrega: 11 ene 2027).

Tablero de tickets: sin tracker externo, tickets en `docs/backlog/`. Decisiones de arquitectura en `docs/adr/`. Estado actual en `docs/estado.md`.

## Stack

- Frontend: Next.js 15 (App Router), React 19, TypeScript, Tailwind 4, MapLibre GL
- Backend: rutas API de Next.js, Zod; ingesta en `/api/cron/ingest`
- Base de datos: Neon Postgres con Drizzle ORM
- Despliegue: Vercel (https://focosif.vercel.app); cron cada 20 min con GitHub Actions (ADR-0001)

## Agentes

Un solo agente lleva cada ticket de principio a fin (spec, tests, código y documentación). Los verificadores revisan con contexto limpio: en Claude Code son subagentes (`.claude/agents/<nombre>.md`); en las demás herramientas, skills (`.agents/skills/<nombre>/`) que se ejecutan en un subagente o en una conversación nueva. Los agentes por área son subagentes de Claude Code y solo se usan en los casos de "Cuándo usar subagentes" de la base.

| Agente | Tipo | Cuándo se usa | Escribe |
|---|---|---|---|
| pr-reviewer | Verificador | Antes de abrir la PR, con contexto limpio | No (solo informa; en Claude Code lo refuerza `.claude/hooks/solo-lectura.sh`, sin ser una garantía) |
| seguridad | Verificador | Antes de la PR si hay auth, datos, secretos o acciones externas | No (solo informa; en Claude Code lo refuerza `.claude/hooks/solo-lectura.sh`, sin ser una garantía) |

Quita las filas que el proyecto no use. `seguridad` existe si su módulo está activo; los agentes por área, solo con `agentes_por_area: si` en `stibios.config.yml`.

## Estructura del repositorio

```
src/app/          páginas y rutas API
src/components/   mapa, buscador, respuesta, lista y recorrido
src/db/           cliente y esquema
src/lib/          textos en dos idiomas, clustering, matching, FIRMS, geocodificación, rate limit
drizzle/          migraciones
e2e/              pruebas en navegador (Playwright)
docs/adr/         decisiones
```

Las carpetas se crean cuando el ticket que las necesita las introduce; no se versionan carpetas vacías.

## Arquitectura

La lógica de dominio vive en `src/lib/`; las rutas de `src/app/api/` validan la entrada y la usan. Los componentes consumen la API, no la base de datos.

## Entorno y comandos

```
npm install
npm run dev
npm test
npm run test:e2e
npm run lint
npx tsc --noEmit
npm run build
```

Variables en `.env.example`.

## Particularidades del proyecto

- API pública sin autenticación y de solo lectura: `GET /api/fires` y `GET /api/fires/:id/points`, con CORS abierto, y `GET /api/places`, solo para la propia web. Todas con rate limiting.
- `near` admite un decimal como máximo: la posición exacta no sale del navegador. `/api/cron/ingest` exige `CRON_SECRET`.
- `POST /api/llm/v1/chat/completions` también es público: solo acepta el origen de la web y tiene límites por IP y al día, porque gasta saldo (ADR 0009).
- Cero servicios de pago sin un ADR que lo justifique.
- La detección es siempre automática: sin listas de incendios a mano.
- Sin niveles de gravedad ni tendencias inventadas, solo activo o inactivo (ADR-0002 y ADR-0004).
- No es un aviso oficial: remitir al 112 en la UE y al número de emergencias local en el resto.
- GitHub desactiva el cron tras 60 días sin actividad en el repo.
- Todo cambio en el clustering necesita test antes de mergear.
- Nominatim: identificarse con `NOMINATIM_USER_AGENT` y no pasar de 1 petición por segundo.
- `FIRMS_MAP_KEY`, `DATABASE_URL`, `CRON_SECRET` y `LLM_API_KEY` nunca llegan al cliente ni a los logs.
- Todo cambio en el cron, la API pública o cualquier cosa expuesta sin auth pasa por `seguridad`: sin rutas alternativas a la ingesta sin `CRON_SECRET`, con caché y rate limit que protejan Neon y parámetros validados.
- Si FIRMS falla, se reintenta o se sirve el último dato bueno; nunca datos inventados.
