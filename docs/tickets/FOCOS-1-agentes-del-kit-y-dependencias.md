# FOCOS-1: agentes del kit y dependencias

## Qué se hizo
1. `install.sh . --force-agents` (script de stibios-kit) para instalar `pr-reviewer` y `seguridad` del kit, y se borraron `arquitecto`, `backend` y `frontend`.
2. Las comprobaciones propias de FOCOS pasaron a `AGENTS.md`.
3. `next` 15.5.31, `maplibre-gl` 5.24.2, `papaparse` 5.7.2 y `zod` 4.6.7.
4. `overrides` de `postcss` dentro de `next`, que fija una versión con avisos.

## Qué se aprendió
`--force-agents` sobrescribe los agentes: lo específico del proyecto debe vivir en `AGENTS.md`.
