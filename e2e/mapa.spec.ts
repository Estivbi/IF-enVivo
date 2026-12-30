import { expect, test, type Page } from "@playwright/test";

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGOwCnUBAAGgANTN9RFRAAAAAElFTkSuQmCC",
  "base64",
);

const fire = (id: string, name: string | null, countryCode: string, lon: number, lat: number, pointCount: number, maxFrp: number) => ({
  type: "Feature",
  geometry: { type: "Point", coordinates: [lon, lat] },
  properties: {
    id, name, municipality: name, province: null, countryCode, status: "active", pointCount, maxFrp, sumFrp: maxFrp,
    estHectares: null, desc: "focos activos", updatedAt: new Date().toISOString(),
    firstDetectedAt: new Date(Date.now() - 9 * 3600e3).toISOString(),
    lastDetectedAt: new Date(Date.now() - 2 * 3600e3).toISOString(),
  },
});

const CHELVA = fire("11111111-1111-4111-8111-111111111111", "Chelva", "ES", -1, 39.75, 27, 142);
const SIN_NOMBRE = fire("22222222-2222-4222-8222-222222222222", null, "AU", 122, -30, 4, 11);
const NORTHAM = fire("33333333-3333-4333-8333-333333333333", "Northam", "AU", 116.67, -31.65, 18, 86);

type Options = { country?: string; empty?: boolean; truncated?: boolean; failFires?: boolean; tour?: boolean };

/** Abre la portada con la API simulada y devuelve las direcciones pedidas. */
async function open(page: Page, { country, empty, truncated, failFires, tour }: Options = {}, path = "/") {
  const requests: string[] = [];
  await page.route(/cartocdn|arcgisonline|earthdata|eumetsat/, (route) => route.fulfill({ contentType: "image/png", body: PNG }));
  await page.route("**/positron-gl-style/style.json", (route) => route.fulfill({ json: { version: 8, sources: {}, layers: [] } }));
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url());
    requests.push(url.pathname + url.search);
    if (url.pathname === "/api/places") {
      const place = (id: string, region: string, countryCode: string, coords: number[]) => ({ id, name: "Perth", region, countryCode, coords });
      return route.fulfill({
        json: {
          places: [
            place("1", "Western Australia", "AU", [115.8614, -31.9522]),
            place("2", "Scotland", "GB", [-3.4314, 56.3952]),
          ],
        },
      });
    }
    if (url.pathname.endsWith("/points")) return route.fulfill({ json: { type: "FeatureCollection", features: [] } });
    if (failFires) return route.fulfill({ status: 503, json: {} });
    const features = empty ? [] : url.searchParams.has("near") ? [NORTHAM, SIN_NOMBRE] : [CHELVA, SIN_NOMBRE, NORTHAM];
    return route.fulfill({
      json: {
        type: "FeatureCollection",
        meta: { generatedAt: "", latestDetectionAt: null, total: truncated ? 6134 : features.length, truncated: Boolean(truncated) },
        features,
      },
    });
  });
  if (country) await page.setExtraHTTPHeaders({ "x-vercel-ip-country": country });
  if (!tour) await page.context().addCookies([{ name: "focos-tour", value: "1", url: "http://localhost:3111" }]);
  await page.goto(path);
  return requests;
}

const search = (page: Page) => page.getByRole("combobox");

test.describe("FOCOS-6: mapa", () => {
  for (const width of [390, 768, 1280]) {
    test(`el buscador se ve sin desplazarse a ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await open(page);
      await expect(search(page)).toBeInViewport({ ratio: 1 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      const field = (await search(page).boundingBox())!;
      const controls = (await page.getByRole("group", { name: "Map type" }).boundingBox())!;
      const apart = controls.y >= field.y + field.height || controls.y + controls.height <= field.y;
      expect(apart).toBe(true);
    });
  }

  test("abre en el país de la conexión y deja ver el mundo", async ({ page }) => {
    const requests = await open(page, { country: "ES" });
    await expect(page.getByText("Showing Spain")).toBeVisible();
    await expect.poll(() => requests.some((r) => r.startsWith("/api/fires?bbox="))).toBe(true);
    await page.getByRole("button", { name: "See the whole world" }).click();
    await expect(page.getByText("Showing the whole world")).toBeVisible();
    await expect.poll(() => requests.some((r) => r.includes("bbox=-180"))).toBe(true);
  });

  test("sin país conocido abre con el mundo", async ({ page }) => {
    await open(page, { country: "ZZ" });
    await expect(page.getByText("Showing the whole world")).toBeVisible();
  });

  test("la lista muestra detecciones y potencia, y un texto si no hay nombre", async ({ page }) => {
    await open(page);
    await expect(page.getByRole("button", { name: /Chelva/ })).toContainText("27 detections, up to 142 MW");
    await expect(page.getByRole("button", { name: /Unnamed place/ })).toContainText("Australia");
  });

  test("al elegir un incendio se piden sus detecciones y salen los enlaces de siempre", async ({ page }) => {
    const requests = await open(page);
    await page.getByRole("button", { name: /Chelva/ }).click();
    await expect.poll(() => requests.some((r) => r.endsWith("/points"))).toBe(true);
    await expect(page.getByRole("link", { name: /official information/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /embed this fire/i })).toBeVisible();
  });

  test("vista satélite de inicio, con mapa claro y capas", async ({ page }) => {
    await open(page);
    await expect(page.getByRole("button", { name: "Satellite", exact: true })).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: "Map", exact: true }).click();
    await expect(page.getByRole("button", { name: "Map", exact: true })).toHaveAttribute("aria-pressed", "true");
    await page.getByText("Layers").click();
    await expect(page.getByRole("checkbox", { name: /NASA/ })).toBeVisible();
  });

  test("con el mapa base caído siguen la lista, la búsqueda y la vista satélite", async ({ page }) => {
    await open(page);
    await page.route(/cartocdn|arcgisonline/, (route) => route.abort());
    await page.reload();
    await expect(page.getByRole("button", { name: /Chelva/ })).toBeVisible();
    await page.getByRole("button", { name: "Map", exact: true }).click();
    await expect(page.getByRole("button", { name: "Satellite", exact: true })).toHaveAttribute("aria-pressed", "true");
    await search(page).fill("Perth");
    await expect(page.getByRole("option")).toHaveCount(2);
  });

  test("avisa si la zona tiene más de 1.000 incendios", async ({ page }) => {
    await open(page, { truncated: true });
    await expect(page.getByText(/of 6,134/)).toBeVisible();
  });

  test("sin incendios en la zona, lo dice", async ({ page }) => {
    await open(page, { empty: true, country: "IS" });
    await expect(page.getByText(/No active fires in this view/)).toBeVisible();
  });

  test("si la API falla, lo explica y deja reintentar", async ({ page }) => {
    await open(page, { failFires: true });
    await expect(page.getByRole("alert").filter({ hasText: "could not be loaded" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  });
});

test.describe("FOCOS-6: buscar un lugar", () => {
  test("distingue lugares con el mismo nombre y responde sin IA", async ({ page }) => {
    const requests = await open(page);
    await search(page).fill("Perth");
    await expect(page.getByRole("option")).toHaveCount(2);
    await expect(page.getByRole("option", { name: /Scotland, United Kingdom/ })).toBeVisible();
    await search(page).press("ArrowDown");
    await search(page).press("Enter");
    const panel = page.getByRole("region", { name: "Answer" });
    await expect(panel).toContainText("83 km");
    await expect(panel).toContainText("Northam");
    await expect(panel).toContainText("2 hours ago");
    await expect(panel).toContainText("your local emergency number");
    await expect(panel).not.toContainText("112");
    expect(requests).toContain("/api/fires?near=115.9,-32");
    expect(requests.some((r) => r.includes("/api/llm"))).toBe(false);
  });

  test("sin incendios cerca, lo dice y da el más cercano", async ({ page }) => {
    await open(page);
    await search(page).fill("Perth");
    await page.getByRole("option", { name: /Scotland/ }).click();
    await expect(page.getByRole("region", { name: "Answer" })).toContainText("No active fires within 100 km of Perth");
  });

  test("la ubicación exacta no sale del navegador", async ({ page, context }) => {
    await context.grantPermissions(["geolocation"]);
    await context.setGeolocation({ longitude: -3.70379, latitude: 40.41678 });
    const requests = await open(page, { country: "ES" });
    await page.getByRole("button", { name: "Use my location" }).click();
    await expect(page.getByRole("region", { name: "Answer" })).toBeVisible();
    await expect.poll(() => requests.some((r) => r.includes("near=-3.7,40.4"))).toBe(true);
    expect(requests.join()).not.toMatch(/40\.41|3\.70/);
  });

  test("Escape cierra la respuesta y devuelve el foco", async ({ page }) => {
    await open(page);
    await search(page).fill("Perth");
    await page.getByRole("option").first().click();
    await expect(page.getByRole("region", { name: "Answer" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("region", { name: "Answer" })).toBeHidden();
    await expect(search(page)).toBeFocused();
  });
});

test.describe("FOCOS-6: primera visita", () => {
  test("la entrada se salta, el recorrido se completa y no vuelve a salir", async ({ page }) => {
    await open(page, { tour: true, country: "ES" });
    await expect(page.getByRole("heading", { name: "Fires seen from space" })).toBeVisible();
    await page.getByRole("button", { name: "Skip intro" }).click();
    const tour = page.getByRole("dialog", { name: "How to use FOCOS" });
    await expect(tour).toContainText("1 of 3");
    await expect(tour).toContainText("volcanoes");
    await tour.getByRole("button", { name: "Next" }).click();
    await tour.getByRole("button", { name: "Next" }).click();
    await tour.getByRole("button", { name: "Done" }).click();
    await expect(tour).toBeHidden();
    await page.reload();
    await expect(search(page)).toBeVisible();
    await expect(page.getByRole("button", { name: "Skip intro" })).toBeHidden();
    await expect(tour).toBeHidden();
    await page.getByRole("button", { name: "How to use FOCOS" }).click();
    await expect(tour).toBeVisible();
  });

  test("?tour=1 abre el recorrido aunque ya se haya visto", async ({ page }) => {
    await open(page, {}, "/?tour=1");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog", { name: "How to use FOCOS" })).toBeVisible();
  });

  test("con movimiento reducido no hay entrada", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page, { tour: true, country: "ES" });
    await expect(page.getByRole("dialog", { name: "How to use FOCOS" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Skip intro" })).toBeHidden();
  });
});

test.describe("FOCOS-6: idioma", () => {
  const SPANISH = /[¿¡]|\b(incendios?|satélite|sobre|aviso|datos|mapa|ubicación)\b/i;

  for (const path of ["/?lang=en", "/sobre?lang=en", "/aviso-legal?lang=en"]) {
    test(`${path} no tiene textos en español`, async ({ page }) => {
      await open(page, {}, path);
      await expect(page.locator("html")).toHaveAttribute("lang", "en");
      expect(await page.locator("body").innerText()).not.toMatch(SPANISH);
      expect(await page.title()).not.toMatch(SPANISH);
    });
  }

  test("en español, y la elección se recuerda", async ({ page }) => {
    await open(page, {}, "/?lang=es");
    await expect(page.locator("html")).toHaveAttribute("lang", "es");
    await expect(page.getByRole("button", { name: "Usar mi ubicación" })).toBeVisible();
    await page.goto("/sobre");
    await expect(page.locator("html")).toHaveAttribute("lang", "es");
  });

  test("/embed sigue en español", async ({ page }) => {
    await open(page, {}, "/embed");
    await expect(page.locator("html")).toHaveAttribute("lang", "es");
  });
});

test("FOCOS-6: los botones miden al menos 44 px", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await expect(search(page)).toBeVisible();
  const small = await page.locator("button:visible").evaluateAll((buttons) =>
    buttons
      .filter((b) => !b.closest(".maplibregl-ctrl") && b.getBoundingClientRect().height < 44)
      .map((b) => b.textContent),
  );
  expect(small).toEqual([]);
});
