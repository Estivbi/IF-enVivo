---
trigger: always_on
description: Reglas comunes de stibios-kit (flujo SDD/TDD, ramas, commits, seguridad). Generado; no se edita a mano.
---

# Base Stibios — Forma de trabajar común a todos los proyectos

Este archivo lo **genera** `stibios-kit` en `.agents/rules/stibios-base.md` a partir de `stibios.config.yml`. No lo edites dentro del proyecto: cambia la configuración y ejecuta `scripts/install.sh`, o cambia el kit y propágalo con `scripts/sync-all.sh`. Vale para cualquier herramienta de IA: los pasos del flujo son skills (`spec`, `test`, ...) en `.agents/skills/` y `.claude/skills/`; si tu herramienta no las carga, abre su `SKILL.md` y síguelo. Lo específico del proyecto (stack, estructura, tickets) va en `AGENTS.md`. Si algo del `AGENTS.md` del proyecto choca con este archivo, manda el del proyecto.

## Flujo SDD y TDD

Todo ticket sigue: spec → test en rojo → código en verde → refactor → documentación → verificación.

**Un solo agente lleva el ticket de principio a fin.** Quien escribe la spec también escribe los tests, el código y la documentación, porque cada traspaso entre agentes pierde contexto y multiplica el gasto de tokens. Los pasos son fases del mismo trabajo, no puestos distintos.

1. **Spec** (skill `spec`): `docs/specs/<TICKET>.md` con contexto, alcance, fuera de alcance, contratos (datos, API, eventos) y criterios de aceptación en formato dado / cuando / entonces. Se aprueba antes de seguir.
2. **Tests en rojo** (skill `test`): se escriben desde los criterios, nunca desde la implementación. Se comprueba que fallan por el motivo correcto y se commitean (`test(<TICKET>): ...`).
3. **Código en verde**: lo mínimo para que pasen (`feat(<TICKET>): ...`).
4. **Refactor** con los tests en verde.
5. **Documentación** (skill `documentar`): `docs/tickets/<TICKET>-<nombre>.md`, ADRs nuevos y `docs/estado.md`.
6. **Verificación** con contexto limpio: `pr-reviewer` (y `seguridad` si procede) revisa la rama contra la spec antes de abrir la PR. En Claude Code son subagentes; en otras herramientas, skills que se ejecutan en un subagente o en una conversación nueva. Solo informa; las correcciones las hace el agente principal.

Un ticket está hecho cuando: cada criterio de la spec tiene test y pasa, el linter y los tipos están limpios, la documentación está al día y los verificadores no tienen bloqueos. Nunca se salta, desactiva ni pone en cuarentena un test para conseguir el verde.

## Cuándo usar subagentes

Por defecto, no. Un subagente se justifica solo en estos casos:

- **Verificar**: revisar la rama contra criterios concretos (`pr-reviewer`, `seguridad`). Necesitan poco contexto y lo aportan limpio.
- **El contexto se ensucia**: una búsqueda o exploración amplia que genera mucho texto que luego no hace falta. El subagente devuelve solo la conclusión.
- **Trabajo en paralelo independiente**: partes con una interfaz clara y el contrato ya fijado en la spec, que no comparten estado (por ejemplo, backend y frontend contra una API ya definida). Para eso existen los agentes por área (`agentes_por_area: si`).
- **Herramientas muy distintas**: una tarea que necesita un conjunto de herramientas o MCP que estorbaría al agente principal.

Nunca se reparte un mismo trabajo por fases (uno diseña, otro programa, otro prueba, otro documenta). Quien implementa una función escribe sus tests. Si dudas, empieza con un solo agente y añade subagentes cuando haya una razón concreta.

## Trabajo en paralelo

- Si varios agentes o personas trabajan a la vez, cada uno lleva partes independientes y los contratos entre ellas (esquema de datos, OpenAPI, eventos) se fijan antes en la spec.
- Commits pequeños y frecuentes; antes de empezar y de commitear, `git pull --ff-only`.

## Ramas, commits y PRs

- Los tickets se identifican como `FOCOS-<n>` y se redactan en `docs/backlog/` (skill `ticket`).
- Una rama por ticket, desde `main`, con nombre en español que explique lo que hace. Formato: `{ticket}/{descripcion}`, por ejemplo `focos-123/configurar-subagentes`.
- `main` es la rama por defecto y está protegida. Las ramas van contra `main`.
- Las PRs las crea y las mergea la persona responsable del proyecto. Al terminar un ticket, el agente deja la URL de comparación de GitHub, el título y la descripción para pegar. No se empieza el siguiente ticket hasta que el anterior está mergeado.
- Conventional Commits con descripción en español, en infinitivo: `tipo(<TICKET>): descripción` con `feat`, `fix`, `test`, `docs`, `refactor`, `chore`, `ci`, `build`.
- Sin firmas ni atribuciones en commits, PRs ni archivos. El autor es la identidad Git configurada en el repo.
- Nunca se reescribe el historial de una rama compartida (sin rebase, amend ni push --force).

## Calidad común

Tipado estricto, linter y formateador del stack, sin código muerto, funciones pequeñas con un solo propósito, nombres claros en español para el dominio y en inglés para los términos técnicos habituales. Las capas y dependencias concretas las define el `AGENTS.md` del proyecto; la dependencia siempre va hacia dentro.

- Migraciones de base de datos versionadas; nunca se modifica una ya mergeada.
- Si un cambio afecta a un contrato (API, esquema, eventos), primero se actualiza la spec y después el código.

## Documentación

- El repositorio es la fuente de verdad y sirve como material de enseñanza para replicar la estrategia.
- `docs/backlog/`: tickets por hacer (`<ID>.md` con front-matter y criterios dado / cuando / entonces), listos para exportar al tracker.
- `docs/specs/`: qué se construye y cómo se sabrá que está bien.
- `docs/tickets/`: qué se construyó, paso a paso, cómo replicarlo y qué se aprendió. Se escribe en cada ticket, antes de la PR.
- `docs/adr/NNNN-<titulo>.md`: una decisión por archivo (contexto, opciones, decisión, consecuencias). Inmutables: si cambia, un ADR nuevo sustituye al anterior.
- `docs/estado.md`: foto actual del repo; se actualiza tras cada merge.

## Seguridad y secretos

- Ningún secreto en git. Solo `.env.example` con nombres de variables y valores ficticios.
- Todo acceso a datos requiere autenticación, salvo lo que `AGENTS.md` marque expresamente como público.
- Las acciones externas irreversibles (enviar un email, publicar, cobrar) pasan por aprobación manual.
- Sin servicios de pago innecesarios: toda infraestructura se evalúa primero contra planes gratuitos o ya contratados.

## Tests de interfaz (front)

- Los criterios con comportamiento visible se cubren con Playwright (E2E) además de los tests unitarios.
- Antes de dar por hecha una pantalla: capturas en móvil, tablet y escritorio, y comprobación de accesibilidad básica (contraste, foco, etiquetas).
- Los tests E2E salen de los criterios de la spec, no de lo que pinta la pantalla.

## Diseño y UI

- Cada proyecto con interfaz tiene un `DESIGN.md` en la raíz: fuente de verdad de colores, tipografía, espaciado, movimiento y componentes, más su **intensidad de estilo**.
- Antes de tocar UI se lee `DESIGN.md`. Si el proyecto no tiene uno, se crea antes de escribir interfaz (a partir de una referencia de Refero Styles o del skill `refero-design`).
- Prohibidos los valores de color, tamaño o espaciado escritos a mano fuera de los tokens definidos en `DESIGN.md`.
- Componentes de UI sin lógica de datos; los datos entran por el cliente tipado del proyecto, no por `fetch` suelto.
- Skills de diseño recomendados: `frontend-design` (base), `ui-ux-pro-max` (paletas y estilos), `web-design-guidelines` (corrección y accesibilidad), `refero-design` (investigar referencias antes de diseñar). Se instalan con `scripts/skills.sh`.
- No mezclar referencias de diseño: se elige una dirección principal y las demás solo aportan detalles concretos.
- Criterio de hecho visual: la pantalla respeta los tokens, funciona en móvil y tablet, y pasa la revisión de accesibilidad.

## Revisión de seguridad

- Cualquier ticket que toque autenticación, datos personales, secretos o acciones externas pasa por el verificador `seguridad` (subagente, con contexto limpio) antes de abrir la PR.
- Los hallazgos bloqueantes se corrigen antes del merge; los importantes se registran como tickets nuevos si no se corrigen en la misma rama.
