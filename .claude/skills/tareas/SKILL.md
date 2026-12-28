---
name: tareas
description: Divide el plan de un ticket en tareas pequeñas y ordenadas, cada una con su test, y las guarda como checklist en docs/specs/. Úsala después de planificar.
argument-hint: <TICKET>
---

La persona te indica el ticket (por ejemplo `TCK-12`); si falta, pregúntalo. En adelante, `<TICKET>` es ese identificador.

A partir de `docs/specs/<TICKET>.md` y del plan, genera una lista de tareas pequeñas y ordenadas. Cada tarea indica: criterio de la spec que cubre, el test que se escribe primero y el commit esperado (`test(...)` y luego `feat(...)`).

Presenta la lista y espera confirmación. Tras confirmarla, guárdala como checklist en `docs/specs/<TICKET>-tareas.md` (`- [ ] T1 ...`) para no perderla. Si más adelante quieren subtareas en el tracker, se crean desde esa lista con la skill `ticket`.
