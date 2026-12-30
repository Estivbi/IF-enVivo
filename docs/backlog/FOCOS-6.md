---
id: FOCOS-6
titulo: "Integrar el asistente en el mapa, en inglés y con recorrido"
tipo: historia
prioridad: alta
estimacion:
padre:
dependencias: [FOCOS-5, FOCOS-7]
etiquetas: [agentes, frontend]
estado: listo
externo:
url:
---

## Descripción

Hoy el asistente vive en una página aparte, con textos en inglés del runtime y sin mapa. Pasa a ser un buscador encima del mapa: se pregunta nada más entrar, la respuesta se marca en el mapa y se ve qué agente hace qué.

## Criterios de aceptación

- **Dado** el mapa recién abierto, en escritorio o móvil, **cuando** no se ha tocado nada, **entonces** el buscador está a la vista.
- **Dada** una pregunta escrita, **cuando** se envía, **entonces** se abre el panel con la respuesta y el mapa marca los incendios citados.
- **Dado** el asistente sin servicio o sin cupo, **cuando** se elige un lugar, **entonces** la consulta sigue funcionando.
- **Dada** la dirección `/agentes`, **cuando** se abre, **entonces** se ve el mismo mapa.
- **Dado** un navegador que no está en español, **cuando** se abre la web, **entonces** está en inglés.
- **Dada** una conexión desde un país, **cuando** se abre el mapa, **entonces** se ve ese país sin pedir la ubicación y se puede pasar al mundo entero.
- **Dado** el mapa abierto, **cuando** hay incendios activos, **entonces** se ven en vista satélite como llamas cuyo tamaño sigue el número de detecciones.
- **Dada** la primera visita, **cuando** se abre el mapa, **entonces** un recorrido de tres pasos enseña a usarlo con datos reales.

## Notas

Diseño elegido por Carol el 29 dic 2026 (propuesta A): https://claude.ai/artifact/PQ9oktJ5Rub22eSQGE3AeP
