---
name: planificar
description: Propone el plan técnico de un ticket a partir de su spec aprobada (orden de trabajo, archivos y riesgos), sin escribir código. Úsala después de la spec y antes de los tests.
argument-hint: <TICKET>
---

La persona te indica el ticket (por ejemplo `TCK-12`); si falta, pregúntalo. En adelante, `<TICKET>` es ese identificador.

Lee `docs/specs/<TICKET>.md` y propón el plan técnico: orden de trabajo, archivos que se tocan y riesgos. Respeta la estructura y las capas de `AGENTS.md`.

Por defecto lo implementa todo el agente principal. Propón subagentes solo si el plan tiene partes independientes que se pueden hacer en paralelo con el contrato ya fijado (ver "Cuándo usar subagentes" en la base), y di por qué.

No escribas código. Si falta algo en la spec, dilo y para.
