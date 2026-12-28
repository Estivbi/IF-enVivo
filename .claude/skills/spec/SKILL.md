---
name: spec
description: Escribe la spec de un ticket (SDD) en docs/specs/ con alcance, contratos y criterios dado/cuando/entonces, y pide su aprobación. Úsala al empezar un ticket, antes de escribir tests o código.
argument-hint: <TICKET> [descripción corta]
---

La persona te indica el ticket (por ejemplo `TCK-12`) y, si quiere, una descripción corta. Si falta el ticket, pregúntalo. En adelante, `<TICKET>` es ese identificador.

Crea `docs/specs/<TICKET>.md`. La escribes tú, el mismo agente que después implementará el ticket: no la delegues en un subagente.

Incluye: contexto, alcance, fuera de alcance, contratos (datos, API, eventos) y criterios de aceptación en formato dado / cuando / entonces, cada uno verificable con un test. Si hay interfaz, indica qué pantallas y qué secciones de `DESIGN.md` aplican.

Si existe `docs/backlog/<TICKET>.md`, parte de su descripción y sus criterios sin contradecirlos (puedes afinarlos y debes dejar constancia del cambio). No implementes nada. Si el ticket implica una decisión de arquitectura relevante, redacta también su ADR en `docs/adr/`. Termina pidiendo la aprobación de la spec.
