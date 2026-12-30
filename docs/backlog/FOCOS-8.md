---
id: FOCOS-8
titulo: "Mantenimiento de seguridad tras la revisión de FOCOS-6"
tipo: tarea
prioridad: media
estimacion:
padre:
dependencias: []
etiquetas: [seguridad, api, mantenimiento]
estado: borrador
externo:
url:
---

## Descripción

Hallazgos menores del verificador `seguridad` (30 dic 2026) anteriores a FOCOS-6.

## Criterios de aceptación

- **Dado** un fallo al borrar las IP antiguas, **cuando** termina la ingesta, **entonces** el workflow lo avisa, y no solo un registro.
- **Dado** un fallo de la base en el límite de peticiones, **cuando** se registra el error, **entonces** la IP no sale en los registros.
- **Dada** la misma consulta de detecciones con parámetros distintos en la dirección, **cuando** se repite, **entonces** no vuelve a leer la base (`/api/fires/:id/points`).
- **Dado** un incendio con muchas detecciones, **cuando** se piden, **entonces** la respuesta tiene un máximo de filas.
- **Dada** la portada, **cuando** se sirve, **entonces** su CSP fija `base-uri`, `form-action` y `object-src`, y se justifica cada `unsafe-*` que quede.
- **Dado** `npm audit` con las dependencias de desarrollo, **cuando** se ejecuta, **entonces** no quedan avisos críticos ni altos.
- **Dado** el dominio público de la web, **cuando** se comparte un enlace, **entonces** las etiquetas, `robots.txt` y el sitemap usan ese dominio, y no `if-en-vivo-lret.vercel.app`.
- **Dada** una persona con una duda de privacidad, **cuando** lee el aviso legal, **entonces** encuentra cómo contactar.
