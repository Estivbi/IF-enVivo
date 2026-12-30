import { expect, test, type Page } from "@playwright/test";

const VALENCIA_FIRE = {
  type: "Feature",
  geometry: { type: "Point", coordinates: [-1, 39.75] },
  properties: { municipality: "Chelva", province: "Valencia", status: "active", lastDetectedAt: new Date().toISOString() },
};

/** Abre /agentes con los datos de incendios y el modelo simulados. */
async function open(page: Page, model: { status: number; contentType: string; body: string }) {
  await page.route("**/api/fires**", (route) =>
    route.fulfill({ json: { type: "FeatureCollection", features: [VALENCIA_FIRE], meta: { latestDetectionAt: new Date().toISOString() } } }),
  );
  await page.route("**/api/llm/**", (route) => route.fulfill(model));
  await page.goto("/agentes");
  await expect(page.locator("#assistant-status")).toHaveText("Assistant ready.");
}

async function ask(page: Page, text: string) {
  const input = page.locator("#ns-input");
  await input.fill(text);
  await input.press("Enter");
}

const reply = (content: string) => ({
  status: 200,
  contentType: "text/event-stream",
  body: `data: ${JSON.stringify({ choices: [{ index: 0, delta: { role: "assistant", content }, finish_reason: null }] })}\n\ndata: ${JSON.stringify({ choices: [{ index: 0, delta: {}, finish_reason: "stop" }] })}\n\ndata: [DONE]\n\n`,
});

test.describe("FOCOS-5: /agentes", () => {
  test("un visitante sin clave pregunta y recibe respuesta", async ({ page }) => {
    await open(page, reply("Which place do you mean?"));
    await ask(page, "Is there a fire near me?");
    await expect(page.locator("#agent-app")).toContainText("Which place do you mean?");
  });

  test("con el límite agotado lo explica, y la consulta sin chat funciona", async ({ page }) => {
    await open(page, { status: 429, contentType: "text/plain; charset=utf-8", body: "The assistant has reached its free limit." });
    await ask(page, "Is there a fire near Valencia?");
    await expect(page.locator("#agent-app")).toContainText("The assistant has reached its free limit.");
    await page.locator("#place").selectOption("valencia");
    await page.getByRole("button", { name: "Check", exact: true }).click();
    await expect(page.locator("#result")).toContainText("Chelva, Valencia");
  });

  test("tiene la cabecera de FOCOS y la dirección no lleva index.html", async ({ page }) => {
    await open(page, reply("ok"));
    await expect(page.getByRole("banner").getByText("FOCOS")).toBeVisible();
    await page.goto("/agentes/index.html");
    await expect(page).toHaveURL(/\/agentes$/);
  });

  for (const width of [390, 768, 1280]) {
    test(`no se desborda a ${width} px y el foco se ve sobre el fondo oscuro`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await open(page, reply("ok"));
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      const link = page.getByRole("banner").getByRole("link").first();
      await page.keyboard.press("Tab");
      await page.keyboard.press("Tab");
      await expect(link).toBeFocused();
      const color = await link.evaluate((node) => getComputedStyle(node).outlineColor);
      expect(color).not.toBe("rgb(11, 79, 108)");
    });
  }
});
