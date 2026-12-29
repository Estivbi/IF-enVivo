---
id: FOCOS-3
titulo: "Consultar con permiso un municipio de prueba en otro origen"
tipo: historia
prioridad: alta
estimacion:
padre:
dependencias: [FOCOS-2, FOCOS-5]
etiquetas: [agentes, seguridad]
estado: listo
externo:
url:
---

## Descripción

FOCOS consulta el plan de evacuación de un municipio ficticio publicado en otro dominio, solo si la persona acepta. Además, otras webs pueden llamar a la red de FOCOS.

## Criterios de aceptación

- **Dado** que la persona no ha aceptado, **cuando** el asistente necesita el plan, **entonces** no se contacta con el municipio.
- **Dado** que acepta, **cuando** se consulta, **entonces** la respuesta incluye el plan y avisa de que es ficticio.
- **Dada** otra web, **cuando** usa el puente de FOCOS, **entonces** puede consultar incendios cerca de una capital.
