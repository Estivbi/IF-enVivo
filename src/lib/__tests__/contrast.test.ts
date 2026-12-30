import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const css = readFileSync("src/app/globals.css", "utf8");
const token = (name: string) => new RegExp(`--color-${name}: (#[0-9a-f]{6});`).exec(css)![1];

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (light + 0.05) / (dark + 0.05);
}

const WHITE = "#ffffff";

it.each(["ink", "ink-mid", "ink-soft", "action", "fire"])("FOCOS-6: el texto %s cumple AA sobre blanco y sobre la fila elegida", (name) => {
  expect(contrast(token(name), WHITE)).toBeGreaterThanOrEqual(4.5);
  expect(contrast(token(name), token("hover"))).toBeGreaterThanOrEqual(4.5);
});

it("FOCOS-6: botones, recorrido y bordes cumplen AA", () => {
  expect(contrast(WHITE, token("action-dark"))).toBeGreaterThanOrEqual(4.5);
  expect(contrast(token("action-soft"), token("action"))).toBeGreaterThanOrEqual(4.5);
  expect(contrast(token("field"), WHITE)).toBeGreaterThanOrEqual(3);
});
