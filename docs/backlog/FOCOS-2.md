---
id: FOCOS-2
titulo: "Publicar la web agéntica de FOCOS con su red de dos agentes"
tipo: historia
prioridad: alta
estimacion:
padre:
dependencias: [FOCOS-1]
etiquetas: [agentes, frontend]
estado: borrador
externo:
url:
---

## Descripción

Página en `/agentes/` para preguntar si hay incendios cerca de un lugar, según el perfil Open Agentic Web. El ayuntamiento de prueba en otro origen queda para FOCOS-3.

## Criterios de aceptación

- **Dado** un lugar elegido, **cuando** se consulta, **entonces** se ve la distancia al incendio más cercano y la antigüedad del dato, sin clave de modelo.
- **Dado** un agente que consulta, **cuando** usa la acción del sitio, **entonces** no recibe las coordenadas de la persona.
- **Dado** el repo, **cuando** se compila la red con `--check`, **entonces** no hay errores.
