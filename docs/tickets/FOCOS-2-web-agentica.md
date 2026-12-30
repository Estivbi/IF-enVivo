# FOCOS-2: web agéntica

## Qué se construyó
`public/agentes/`: página "¿Hay fuego cerca?", red `focos` (agentes `guia` y `analista`), acción `check_fires` y runtime oficial copiado sin cambios (cognizant-ai-labs/agentic-web, skill `agentify-website`, Apache 2.0).

## Cómo replicarlo
1. `npm run dev` y abrir `/agentes`.
2. Tras cambiar `focos.hocon` o el manifiesto, desde `public/agentes/` (un test comprueba que `focos.network.json` coincide con `focos.hocon`):
   `node <skill>/scripts/build_network.mjs focos.hocon --manifest agent-manifest.json`

## Qué se aprendió
- Los cálculos van en funciones deterministas; el modelo solo recibe el resultado.
- El runtime fija fondos blancos en algunas tarjetas: hay que sobrescribirlos en tema oscuro.

## Comprobado
Chrome en móvil, tablet y escritorio, y una conversación con el modelo simulado. Falta probar con un modelo real.

## Tras la revisión
- `place` es obligatorio: un valor por defecto podía responder sobre otra ciudad.
- La ubicación del asistente se redondea a 0,1° y la CSP de `/agentes` se endurece.
- Sin hacer: tests E2E de Playwright en el repo, capturas versionadas y revisión de accesibilidad completa.

## Pendiente (FOCOS-3)
Ayuntamiento de prueba en otro origen, consentimiento, permitir que otras webs llamen a la red (el puente hoy no se puede enmarcar) y check de partner.
