---
id: FOCOS-7
titulo: "Consultar incendios de cualquier lugar del mundo"
tipo: historia
prioridad: alta
estimacion:
padre:
dependencias: [FOCOS-5]
etiquetas: [datos, api, agentes]
estado: listo
externo:
url:
---

## Descripción

FOCOS nació para España y todo está limitado a ella: la ingesta, la API y los lugares por los que se puede preguntar. La consulta debe responder por cualquier lugar del mundo.

## Criterios de aceptación

- **Dada** una ciudad de cualquier país, **cuando** se pregunta por ella, **entonces** se responde con los incendios más cercanos, su distancia y la antigüedad del dato.
- **Dado** un nombre que existe en varios sitios, **cuando** se pregunta por él, **entonces** se pide elegir y no se adivina.
- **Dada** la ubicación de la persona, **cuando** consulta, **entonces** la posición exacta no sale del navegador.
- **Dado** el mapa actual de España, **cuando** se publica este ticket, **entonces** sigue funcionando igual.

## Notas

Petición de Carol del 29 dic 2026. El mapa mundial, el buscador y los idiomas van en FOCOS-6.
