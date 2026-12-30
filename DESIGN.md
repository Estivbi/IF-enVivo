# DESIGN.md — FOCOS

Fuente de verdad visual. Se lee antes de tocar interfaz. Nada de valores a mano fuera de estos tokens.

## Dirección

- **Una frase:** el planeta visto desde el satélite, con paneles blancos y sobrios unidos a sus bordes.
- **Referencia principal:** la prueba que aprobó Carol (enlace en `docs/specs/FOCOS-6.md`).
- La distancia al incendio es la protagonista: cifra grande en el panel y anillos en el mapa.
- Siempre claro, también con el sistema en modo oscuro.

## Tokens

### Color
Definidos en `src/app/globals.css`; se usan como clases (`text-ink-soft`, `bg-action`).

| Rol | Token | Valor |
|---|---|---|
| Texto | `ink` | `#14211d` |
| Texto secundario | `ink-mid`, `ink-soft` | `#33443e`, `#55665f` |
| Líneas entre paneles | `line` | `#d3dbd7` |
| Bordes de campos y botones | `field` | `#6b7a74` |
| Botones y enlaces | `action` | `#0b4f6c` |
| Texto secundario sobre `action` | `action-soft` | `#cfe3ec` |
| Botón principal al pasar | `action-dark` | `#083d54` |
| Fondo tras el globo | `space` | `#0b1512` |
| Fila al pasar o elegida | `hover` | `#eef4f7` |
| Fuego y avisos en texto | `fire` | `#b93208` |

En el mapa: llamas `#d9380b`, `#f97316` y `#ffd34d` (`src/lib/flame.ts`); detecciones de `#fde047` a `#dc2626` según la potencia (`src/lib/map-layers.ts`). Un incendio inactivo es un punto `#7d8a85`. El rojo se reserva para el fuego y los avisos.

### Tipografía, espaciado y radios
- Geist en todo; Geist Mono solo para código.
- Espaciado: la escala de Tailwind. Radio: 4 px. Separación con líneas.

### Movimiento
- Entrada de la primera visita: el globo gira 3,2 s y baja al país en 2,8 s. Se puede saltar.
- Con `prefers-reduced-motion` no hay entrada, vuelos ni llamas animadas.

## Componentes base
`.btn`, `.btn-main` y `.link` en `globals.css`.

## Hacer / No hacer
- Hacer: mostrar la antigüedad del dato; decir detecciones y MW.
- No hacer: inventar niveles de gravedad.
- No hacer: sombras, degradados, píldoras, burbujas de chat, iconos decorativos ni emojis.
- No hacer: usar «IA» o «inteligente» como reclamo.

## Responsive y accesibilidad
- Desde `lg`: lista fija a la izquierda, buscador arriba y respuesta a la derecha. Por debajo: buscador abajo, respuesta sobre él y lista a pantalla completa.
- Contraste mínimo AA, foco visible, objetivos táctiles de al menos 44 px. Excepción: el botón de los créditos del mapa, de MapLibre, mide 24 px (mínimo de WCAG 2.2 AA).
