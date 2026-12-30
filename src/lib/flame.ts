import type { Map as MapLibreMap, StyleImageInterface } from "maplibre-gl";

// Silueta de la llama en un lienzo de 44 × 58, con la base en (22, 54).
const SHAPE = [
  [22, 54],
  [11, 54, 5, 47, 5, 37],
  [5, 29, 10, 25, 12, 17],
  [15, 20, 16.5, 23, 17, 27],
  [20, 20, 18, 11, 24, 2],
  [25, 13, 39, 21, 39, 37],
  [39, 47, 33, 54, 22, 54],
];
const LAYERS = [
  { color: "#d9380b", scale: 1, phase: 0 },
  { color: "#f97316", scale: 0.7, phase: 0.8 },
  { color: "#ffd34d", scale: 0.4, phase: 1.7 },
];
const RATIO = 2;
const WIDTH = 44 * RATIO;
const HEIGHT = 58 * RATIO;
const LOOP_MS = 1200;
export const FLAME_FRAME_MS = 80;
export const FLAME_VARIANTS = 3;

function paint(ctx: CanvasRenderingContext2D, turn: number) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, WIDTH, HEIGHT);
  ctx.setTransform(RATIO, 0, 0, RATIO, 0, 0);
  for (const { color, scale, phase } of LAYERS) {
    const angle = turn * 2 * Math.PI + phase;
    // La punta se mueve más que la base.
    const at = (x: number, y: number): [number, number] => {
      const height = (54 - y) / 52;
      return [
        22 + (x - 22) * scale + height ** 2 * 5.5 * scale * Math.sin(angle + height * 3.2),
        54 - (54 - y) * scale * (1 + 0.06 * height * Math.sin(angle + 1)),
      ];
    };
    ctx.beginPath();
    for (const p of SHAPE) {
      if (p.length === 2) ctx.moveTo(...at(p[0], p[1]));
      else ctx.bezierCurveTo(...at(p[0], p[1]), ...at(p[2], p[3]), ...at(p[4], p[5]));
    }
    ctx.fillStyle = color;
    ctx.fill();
  }
}

/** Llama animada como imagen de MapLibre: una textura compartida por todos los incendios. */
export function flameImage(variant: number, animated: boolean): StyleImageInterface {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const read = () => new Uint8Array(ctx.getImageData(0, 0, WIDTH, HEIGHT).data.buffer);
  const offset = variant / FLAME_VARIANTS;
  paint(ctx, offset);
  let lastFrame = -1;
  return {
    width: WIDTH,
    height: HEIGHT,
    data: read(),
    render() {
      const frame = Math.floor(performance.now() / FLAME_FRAME_MS);
      if (!animated || frame === lastFrame) return false;
      lastFrame = frame;
      paint(ctx, offset + ((frame * FLAME_FRAME_MS) % LOOP_MS) / LOOP_MS);
      this.data = read();
      return true;
    },
  };
}

export function addFlames(map: MapLibreMap, animated: boolean) {
  for (let i = 0; i < FLAME_VARIANTS; i++) {
    if (!map.hasImage(`flame-${i}`)) map.addImage(`flame-${i}`, flameImage(i, animated), { pixelRatio: RATIO });
  }
}
