import { expect, test, type Page } from "@playwright/test";

const VALENCIA = { id: "2509954", name: "Valencia", region: "Valencia", countryCode: "ES", coords: [-0.37739, 39.46975] };
const VALENCIA_VE = { id: "3625549", name: "Valencia", region: "Carabobo", countryCode: "VE", coords: [-68.00044, 10.16153] };

const VALENCIA_FIRE = {
  type: "Feature",
  geometry: { type: "Point", coordinates: [-1, 39.75] },
  properties: { municipality: "Chelva", province: "Valencia", countryCode: "ES", status: "active", lastDetectedAt: new Date().toISOString() },
};

/** Abre /agentes con los datos de incendios y el modelo simulados. */
async function open(page: Page, model: { status: number; contentType: string; body: string }) {
  await page.route("**/api/fires**", (route) =>
    route.fulfill({ json: { type: "FeatureCollection", features: [VALENCIA_FIRE], meta: { latestDetectionAt: new Date().toISOString() } } }),
  );
  await page.route("**/api/places**", (route) => {
    const byId = route.request().url().includes(VALENCIA.id);
    return route.fulfill({
      json: byId ? { kind: "found", place: VALENCIA } : { kind: "ambiguous", candidates: [VALENCIA_VE, VALENCIA] },
    });
  });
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
    await page.locator("#place").fill("Valencia");
    await page.getByRole("button", { name: "Check", exact: true }).click();
    await page.getByRole("button", { name: "Valencia, Carabobo, Venezuela" }).waitFor();
    await page.getByRole("button", { name: "Valencia, Spain" }).click();
    await expect(page.locator("#result")).toContainText("Chelva, Valencia, Spain");
  });

  test("FOCOS-7: la ubicación compartida no sale con más de un decimal", async ({ page, context }) => {
    await context.grantPermissions(["geolocation"]);
    await context.setGeolocation({ latitude: 39.46975, longitude: -0.37739 });
    await open(page, reply("ok"));
    const urls: string[] = [];
    page.on("request", (request) => urls.push(request.url()));
    await page.getByRole("button", { name: "Use my location" }).click();
    await expect(page.locator("#place")).toHaveValue("My location");
    await page.getByRole("button", { name: "Check", exact: true }).click();
    await expect(page.locator("#result")).toContainText("Chelva, Valencia, Spain");
    expect(urls.filter((url) => url.includes("/api/"))).toEqual([expect.stringMatching(/\/api\/fires\?near=-0\.4,39\.5$/)]);
  });

  test("FOCOS-7: el asistente consulta un lugar de fuera de España con la red real", async ({ page }) => {
    await open(page, reply("ok"));
    await page.unroute("**/api/places**");
    await page.route("**/api/places**", (route) => route.fulfill({ json: { kind: "found", place: VALENCIA_VE } }));
    await page.unroute("**/api/llm/**");
    const call = (name: string, args: object) =>
      `data: ${JSON.stringify({ choices: [{ index: 0, delta: { role: "assistant", tool_calls: [{ index: 0, id: `c_${name}`, type: "function", function: { name, arguments: JSON.stringify(args) } }] }, finish_reason: null }] })}\n\ndata: ${JSON.stringify({ choices: [{ index: 0, delta: {}, finish_reason: "tool_calls" }] })}\n\ndata: [DONE]\n\n`;
    const toolResults: string[] = [];
    await page.route("**/api/llm/**", (route) => {
      const { messages, tools } = route.request().postDataJSON();
      const last = messages.at(-1);
      if (last.role === "tool") toolResults.push(last.content);
      const [name] = tools.map((t: { function: { name: string } }) => t.function.name);
      const body =
        last.role === "tool"
          ? reply("Fires checked for Valencia, Venezuela.").body
          : call(name, name === "analista" ? { request: "Valencia, Venezuela" } : { place: "Valencia, Venezuela" });
      return route.fulfill({ status: 200, contentType: "text/event-stream", body });
    });
    await ask(page, "Is there a fire near Valencia, Venezuela?");
    await expect(page.locator("#agent-app")).toContainText("Fires checked for Valencia, Venezuela.");
    await expect(page.locator("#result")).toContainText("Chelva");
    expect(toolResults[0]).toContain("Carabobo");
    expect(toolResults[0]).not.toMatch(/coord|10\.16/);
  });

  test("FOCOS-7: la consulta de la persona manda sobre una anterior del asistente que llega tarde", async ({ page }) => {
    await open(page, reply("ok"));
    await page.unroute("**/api/places**");
    await page.route("**/api/places**", async (route) => {
      const slow = route.request().url().includes("Lento");
      if (slow) await new Promise((resolve) => setTimeout(resolve, 900));
      await route.fulfill({ json: { kind: "found", place: slow ? VALENCIA_VE : VALENCIA } });
    });
    const late = page.waitForResponse((response) => response.url().includes("Lento"));
    await page.evaluate(async () => {
      const url = "/agentes/site-actions.js";
      const { registerActions } = await import(/* webpackIgnore: true */ url);
      registerActions({ register: (a: { execute: (args: object) => void }) => a.execute({ place: "Lento" }) });
    });
    await page.locator("#place").fill("Medio");
    await page.getByRole("button", { name: "Check", exact: true }).click();
    await expect(page.locator("#result")).toContainText("Valencia, Spain");
    await late;
    await page.waitForTimeout(300);
    await expect(page.locator("#result")).toContainText("Valencia, Spain");
  });

  test("FOCOS-7: la ubicación que llega tarde no pisa lo escrito, y al llegar se anuncia", async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { grant: () => void };
      navigator.geolocation.getCurrentPosition = (ok) => {
        w.grant = () => ok({ coords: { longitude: -0.37739, latitude: 39.46975 } } as GeolocationPosition);
      };
    });
    const grant = () => page.evaluate(() => (window as unknown as { grant: () => void }).grant());
    await open(page, reply("ok"));
    await page.getByRole("button", { name: "Use my location" }).click();
    await expect(page.locator("#result")).toContainText("Waiting for your location");
    await page.locator("#place").fill("Perth, Australia");
    await grant();
    await expect(page.locator("#place")).toHaveValue("Perth, Australia");
    await page.getByRole("button", { name: "Use my location" }).click();
    await grant();
    await expect(page.locator("#place")).toHaveValue("My location");
    await expect(page.locator("#result")).toContainText("Location ready");
  });

  test("FOCOS-7: con el campo vacío pide un lugar", async ({ page }) => {
    await open(page, reply("ok"));
    await page.getByRole("button", { name: "Check", exact: true }).click();
    await expect(page.locator("#result")).toContainText("Type a city or town first");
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
