---
id: FOCOS-5
titulo: "Asistente sin clave y dentro del diseño de FOCOS"
tipo: historia
prioridad: alta
estimacion:
padre:
dependencias: [FOCOS-2]
etiquetas: [agentes, frontend, backend]
estado: listo
externo:
url:
---

## Descripción

Las bases exigen que los jueces usen el proyecto gratis y sin restricciones. La web paga el modelo por defecto y `/agentes` pasa a ser una página de FOCOS.

## Criterios de aceptación

- **Dado** un visitante sin clave, **cuando** pregunta, **entonces** el asistente responde con el modelo de la web.
- **Dado** `/agentes`, **cuando** se abre, **entonces** tiene la cabecera y el diseño de FOCOS y la dirección no lleva `index.html`.
- **Dado** el límite de uso agotado, **cuando** se pregunta, **entonces** se ve un aviso claro y la consulta sin chat sigue funcionando.
