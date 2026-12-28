---
name: documentar
description: Documenta un ticket terminado (docs/tickets/, ADRs y docs/estado.md) antes de la verificación y la PR. Úsala cuando el código del ticket está en verde.
argument-hint: <TICKET>
---

La persona te indica el ticket (por ejemplo `TCK-12`); si falta, pregúntalo. En adelante, `<TICKET>` es ese identificador.

Documenta el ticket antes de la verificación y la PR. Lo hace el mismo agente que lo implementó, porque es quien tiene el contexto.

1. Escribe `docs/tickets/<TICKET>-<nombre>.md`: qué se construyó, paso a paso, cómo replicarlo en otro proyecto y qué se aprendió. Escríbelo para alguien ajeno al proyecto.
2. Si se tomó una decisión de arquitectura que no tiene ADR, redáctalo en `docs/adr/NNNN-<titulo>.md`. No edites ADRs ya escritos: si una decisión cambia, uno nuevo sustituye al anterior.
3. Actualiza `docs/estado.md` (foto actual del repo) y el `README.md` si cambia cómo se usa el proyecto.
4. Commitea como `docs(<TICKET>): ...` y pide pasar el verificador `pr-reviewer`.
