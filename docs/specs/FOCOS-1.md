# FOCOS-1: agentes del kit y dependencias

## Contexto
Los agentes anteriores a stibios-kit no declaran el hook de solo lectura, y `npm audit --omit=dev` marca 2 avisos críticos y 6 altos.

## Alcance
- Sustituir `pr-reviewer` y `seguridad` por los del kit y borrar `arquitecto`, `backend` y `frontend`.
- Pasar las comprobaciones propias de FOCOS de los agentes antiguos a `AGENTS.md`.
- Actualizar `next` (rama 15.5), `maplibre-gl` (rama 5), `papaparse` y `zod`.

## Fuera de alcance
Saltos de versión mayor, IP del rate limit y hora de la última ingesta.

## Contratos
Sin cambios en datos ni API.

## Criterios de aceptación
1. Dado el repo, cuando se miran `.claude/agents/`, entonces solo están `pr-reviewer` y `seguridad`, y ambos declaran `solo-lectura.sh`.
2. Dado `package-lock.json`, entonces `next` >= 15.5.31, `maplibre-gl` >= 5.24.1, `papaparse` >= 5.7.1 y `zod` >= 4.6.6.
3. Dado el proyecto actualizado, entonces tests, tipos, lint y build pasan.

Aprobación: Carol pidió este cambio en el chat el 28 dic 2026.
