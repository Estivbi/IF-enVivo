# DESIGN.md — FOCOS

Fuente de verdad visual. Se lee antes de tocar interfaz. Nada de valores a mano fuera de estos tokens.

## Dirección

- **Una frase:** panel oscuro y sobrio donde el mapa manda y el naranja señala el fuego.
- **Referencia principal:** la interfaz actual (paleta gray y orange de Tailwind). Solo una; las demás aportan detalles concretos y se nombran aquí.
- **Intensidad de estilo:** media.

## Tokens

### Color
| Rol | Token | Valor |
|---|---|---|
| Fondo | `--bg` | gray-900 |
| Superficie | `--surface` | gray-800 |
| Texto | `--text` | gray-100 |
| Texto secundario | `--text-muted` | gray-400 |
| Acento | `--accent` | orange-400 |
| Acento en botones (texto claro) | `--accent-strong` | orange-700 |
| Error / éxito / aviso | `--danger` / `--ok` / `--warn` | red-600 / sin definir / orange-300 |

Hoy son clases de Tailwind; los nombres `--*` aún no existen en el CSS.

### Tipografía
- Títulos y cuerpo: Geist (cargada en el layout; `body` aún usa Arial)
- Mono: Geist Mono
- Escala: la de Tailwind

### Espaciado, radios y elevación
- Escala de espaciado: la de Tailwind
- Radios: `rounded` (popup: 0.375rem)
- Sombras / bordes: bordes gray-700

### Movimiento
- Duraciones y curvas: 200 ms en la barra lateral
- Respeta `prefers-reduced-motion`.

## Componentes base
Botón, input, tarjeta, navegación, modal: estados (normal, hover, foco, deshabilitado, error) y variantes.

## Hacer / No hacer
- Hacer: mostrar la antigüedad del dato
- No hacer: inventar niveles de gravedad

## Responsive y accesibilidad
- Puntos de corte: móvil, tablet, escritorio (la barra lateral es fija desde `lg`).
- Contraste mínimo AA, foco visible, objetivos táctiles de al menos 44 px.
