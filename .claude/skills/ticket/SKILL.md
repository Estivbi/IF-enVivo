---
name: ticket
description: Convierte una idea en tickets de backlog en docs/backlog/ con criterios dado/cuando/entonces, listos para exportar a Jira, GitHub o Linear. Úsala cuando se pida crear tickets, historias o una épica. No implementa nada.
argument-hint: <descripción de lo que se quiere conseguir>
---

Convierte en tickets de backlog la idea que te ha dado la persona. Si no te ha dado ninguna, pregúntala.

1. Lee `AGENTS.md` y `stibios.config.yml` (prefijo de ticket y tracker). Ejecuta `bash .agents/stibios/backlog.sh listar` para no duplicar tickets existentes.
2. Si la idea es grande, propón primero una épica con sus historias. Presenta la lista (título, tipo, prioridad, padre, dependencias) y **espera confirmación** antes de crear nada.
3. Para cada ticket, ejecuta `bash .agents/stibios/backlog.sh nuevo "<título en infinitivo>" <tipo> <prioridad>` (tipos: epica, historia, tarea, bug, subtarea; prioridades: alta, media, baja). Devuelve la ruta; edita ese archivo y completa:
   - descripción (qué y por qué, 2-5 frases);
   - criterios de aceptación en formato **dado / cuando / entonces**, cada uno verificable con un test;
   - `padre`, `dependencias`, `etiquetas` y `estimacion` solo si hay base para ponerlos;
   - `estado: listo` cuando esté completo; si falta información, déjalo en `borrador` y di qué falta.
4. Ejecuta `bash .agents/stibios/backlog.sh validar` y corrige lo que falle.
5. Resume lo creado. Si el tracker no es `none`, sugiere la skill `exportar`. No exportes nada ni implementes nada.
