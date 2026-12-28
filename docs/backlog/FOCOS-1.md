---
id: FOCOS-1
titulo: "Usar los agentes del kit y actualizar las dependencias con avisos"
tipo: tarea              # epica | historia | tarea | bug | subtarea
prioridad: alta    # alta | media | baja
estimacion:                 # puntos u horas; opcional
padre:                      # ID del ticket padre (épica o historia); opcional
dependencias: []            # [TCK-1, TCK-2]
etiquetas: []               # [backend, auth]
estado: listo            # borrador | listo | exportado
externo:                    # clave en el tracker (KAN-34, #12); la rellena /exportar
url:                        # enlace en el tracker; la rellena /exportar
---

## Descripción

Trabajar con los verificadores de stibios-kit en lugar de los agentes antiguos y actualizar las dependencias con avisos de seguridad.

## Criterios de aceptación

- **Dado** el repo, **cuando** se miran `.claude/agents/`, **entonces** solo están `pr-reviewer` y `seguridad`, con el hook de solo lectura.
- **Dado** `package-lock.json`, **cuando** se comprueban las versiones, **entonces** `next`, `maplibre-gl`, `papaparse` y `zod` tienen como mínimo la versión corregida.
- **Dado** el proyecto actualizado, **cuando** se ejecutan tests, tipos, lint y build, **entonces** pasan.
