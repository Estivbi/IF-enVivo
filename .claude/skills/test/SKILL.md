---
name: test
description: Escribe los tests en rojo de un ticket a partir de los criterios de su spec, nunca desde la implementación, y los commitea. Úsala después de aprobar la spec y antes de escribir el código.
argument-hint: <TICKET>
---

La persona te indica el ticket (por ejemplo `TCK-12`); si falta, pregúntalo. En adelante, `<TICKET>` es ese identificador.

Escribe los tests de `docs/specs/<TICKET>.md` a partir de los criterios de aceptación, nunca desde la implementación. Unitarios y de integración donde apliquen; Playwright para comportamiento visible en interfaz.

Ejecútalos y comprueba que fallan por el motivo correcto (no por errores de configuración). Commitea como `test(<TICKET>): ...` y para: el código en verde es un paso aparte.
