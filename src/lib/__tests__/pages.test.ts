import { expect, it } from "vitest";
import { LEGAL } from "../pages";

it.each([
  ["es", "Vercel AI Gateway", "48 horas"],
  ["en", "Vercel AI Gateway", "48 hours"],
] as const)("FOCOS-5: el aviso legal (%s) dice a quién van los mensajes y cuánto dura la IP del asistente", (locale, provider, limit) => {
  const text = JSON.stringify(LEGAL[locale]);
  expect(text).toContain(provider);
  expect(text).toContain(limit);
});
