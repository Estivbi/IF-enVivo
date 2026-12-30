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

const point = (id: number, lon: number, lat: number, frp: number) => ({
  type: "Feature",
  geometry: { type: "Point", coordinates: [lon, lat] },
  properties: { kind: "hotspot", id, acqAt: new Date().toISOString(), frp, confidence: "n", satellite: "N" },
});

type Options = {
  country?: string;
  empty?: boolean;
  truncated?: boolean;
  failFires?: boolean;
  failNear?: boolean;
  tour?: boolean;
  /** País que da la API para el punto por el que se pregunta. */
  placeCountry?: string;
  fires?: unknown[];
  /** La API solo devuelve los incendios de la zona pedida. */
  byArea?: boolean;
  /** Se espera a esta promesa antes de responder por un punto. */
  nearGate?: Promise<void>;
  points?: unknown[];
};

/** Abre la portada con la API simulada y devuelve las direcciones pedidas. */
async function open(page: Page, { country, empty, truncated, failFires, failNear, tour, placeCountry, fires, byArea, nearGate, points = [] }: Options = {}, path = "/") {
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
            place("3", "Ontario", "CA", [-76.2494, 44.9001]),
          ],
        },
      });
    }
    if (url.pathname.endsWith("/points")) return route.fulfill({ json: { type: "FeatureCollection", features: points } });
    if (failNear && url.searchParams.has("near")) return route.fulfill({ status: 503, json: {} });
    if (failFires) return route.fulfill({ status: 503, json: {} });
    if (url.searchParams.has("near")) await nearGate;
    let features = empty ? [] : url.searchParams.has("near") ? [NORTHAM, SIN_NOMBRE] : fires ?? [CHELVA, SIN_NOMBRE, NORTHAM];
    const area = url.searchParams.get("bbox")?.split(",").map(Number);
    if (byArea && area) {
      features = (features as (typeof CHELVA)[]).filter(({ geometry: { coordinates: [lon, lat] } }) => lon >= area[0] && lat >= area[1] && lon <= area[2] && lat <= area[3]);
    }
    return route.fulfill({
      json: {
        type: "FeatureCollection",
        meta: { generatedAt: "", latestDetectionAt: null, total: truncated ? 6134 : features.length, truncated: Boolean(truncated), countryCode: placeCountry },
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
const tourDialog = (page: Page) => page.getByRole("dialog", { name: "How to use FOCOS" });
const mapBox = async (page: Page) => (await page.locator(".maplibregl-canvas").boundingBox())!;
const lastView = (requests: string[]) =>
  requests.filter((r) => r.includes("bbox=")).at(-1)?.split("bbox=")[1].split(",").map(Number) ?? [];

// En el centro del encuadre de España, para saber dónde se pinta.
const CENTRO = fire("44444444-4444-4444-8444-444444444444", "Centro", "ES", -2.5, 39.65, 30, 90);

/** Pasa el ratón por la llama del centro del mapa y comprueba que sale su ficha. */
async function expectFlameInCentre(page: Page) {
  const { x, y, width, height } = await mapBox(page);
  await expect(async () => {
    await page.mouse.move(x + width / 2, y + 150);
    await page.mouse.move(x + width / 2, y + height / 2 - 12, { steps: 3 });
    await expect(page.locator(".fire-popup")).toContainText("Centro", { timeout: 500 });
  }).toPass({ timeout: 10_000 });
}

/** Colores del centro del mapa, como lista de [r, g, b]. */
async function centreColours(page: Page): Promise<number[][]> {
  const { x, y, width, height } = await mapBox(page);
  const png = await page.screenshot({ clip: { x: x + width / 2 - 120, y: y + height / 2 - 60, width: 240, height: 120 } });
  return page.evaluate(async (src) => {
    const image = new Image();
    image.src = src;
    await image.decode();
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = [image.width, image.height];
    const context = canvas.getContext("2d")!;
    context.drawImage(image, 0, 0);
    const { data } = context.getImageData(0, 0, image.width, image.height);
    const pixels: number[][] = [];
    for (let i = 0; i < data.length; i += 4) pixels.push([data[i], data[i + 1], data[i + 2]]);
    return pixels;
  }, `data:image/png;base64,${png.toString("base64")}`);
}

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
    await page.addInitScript(() => {
      navigator.geolocation.getCurrentPosition = () => document.documentElement.setAttribute("data-asked", "");
    });
    const requests = await open(page, { country: "ES" });
    await expect(page.getByText("Showing Spain")).toBeVisible();
    await expect.poll(() => lastView(requests)[0]).toBeGreaterThan(-25);
    const [west, south, east, north] = lastView(requests);
    expect([west < -9, south < 37, east > 3 && east < 25, north > 43 && north < 55]).toEqual([true, true, true, true]);
    await page.getByRole("button", { name: "See the whole world" }).click();
    await expect(page.getByText("Showing the whole world")).toBeVisible();
    await expect.poll(() => requests.some((r) => r.includes("bbox=-180"))).toBe(true);
    await expect(page.locator("html[data-asked]")).toHaveCount(0);
  });

  test("al mover el mapa a otra zona se piden y se listan sus incendios", async ({ page }) => {
    const oeste = fire("55555555-5555-4555-8555-555555555555", "Oeste", "PT", -8.5, 39.65, 5, 20);
    const este = fire("66666666-6666-4666-8666-666666666666", "Este", "IT", 14, 40, 5, 20);
    const requests = await open(page, { country: "ES", fires: [oeste, este], byArea: true });
    await expect.poll(() => lastView(requests)[0]).toBeGreaterThan(-25);
    const before = lastView(requests);
    const row = (name: string) => page.getByRole("button", { name: new RegExp(name) });
    await expect(row("Oeste")).toBeVisible();
    await expect(row("Este")).toBeHidden();
    const { x, y, width, height } = await mapBox(page);
    const [cx, cy] = [x + width / 2, y + height / 2];
    await page.mouse.move(cx + 300, cy);
    await page.mouse.down();
    await page.mouse.move(cx - 300, cy, { steps: 8 });
    await page.mouse.up();
    await expect(page.getByText("Showing the map area")).toBeVisible();
    await expect.poll(() => lastView(requests)[0]).toBeGreaterThan(before[0] + 5);
    await expect(row("Este")).toBeVisible();
    await expect(row("Oeste")).toBeHidden();
  });

  test("al pulsar una llama, su ficha se queda hasta pulsar fuera", async ({ page }) => {
    await open(page, { country: "ES", fires: [CENTRO] });
    await expectFlameInCentre(page);
    const { x, y, width, height } = await mapBox(page);
    await page.mouse.click(x + width / 2, y + height / 2 - 12);
    await page.waitForTimeout(300);
    await page.mouse.move(x + 60, y + 300);
    await page.waitForTimeout(300);
    await expect(page.locator(".fire-popup")).toContainText("Centro");
    await page.mouse.click(x + 60, y + 300);
    await expect(page.locator(".fire-popup")).toBeHidden();
  });

  test("con la ubicación, el número de emergencias espera a saber el país", async ({ page, context }) => {
    await context.grantPermissions(["geolocation"]);
    await context.setGeolocation({ longitude: -15.4, latitude: 28.1 });
    let release = () => {};
    const nearGate = new Promise<void>((resolve) => (release = resolve));
    await open(page, { country: "ES", placeCountry: "ES", nearGate });
    await page.getByRole("button", { name: "Use my location" }).click();
    const panel = page.getByRole("region", { name: "Answer" });
    await expect(panel).toBeVisible();
    await expect(panel).not.toContainText(/emergency/i);
    release();
    await expect(panel).toContainText("112");
  });

  test("al elegir un incendio, sus detecciones van del amarillo al rojo según la potencia", async ({ page }) => {
    await open(page, {
      country: "ES",
      fires: [CENTRO],
      points: [point(1, -2.56, 39.65, 0), point(2, -2.44, 39.65, 90)],
    });
    await page.getByRole("button", { name: /Centro/ }).click();
    const near = (pixels: number[][], [r, g, b]: number[]) =>
      pixels.some((p) => Math.abs(p[0] - r) + Math.abs(p[1] - g) + Math.abs(p[2] - b) < 40);
    await expect(async () => {
      const pixels = await centreColours(page);
      expect([near(pixels, [253, 224, 71]), near(pixels, [220, 38, 38])]).toEqual([true, true]);
    }).toPass({ timeout: 10_000 });
  });

  test("sin WebGL siguen la lista y la búsqueda, y no vuelve a salir el recorrido", async ({ page }) => {
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
        return type.startsWith("webgl") ? null : original.call(this, type as "2d", ...(rest as []));
      } as typeof original;
    });
    const requests = await open(page, { country: "ES" });
    await expect(page.getByText(/cannot show the map/)).toBeVisible();
    await expect(page.getByRole("button", { name: /Chelva/ })).toBeVisible();
    await expect(tourDialog(page)).toBeHidden();
    expect(lastView(requests)[0]).toBeGreaterThan(-25);
    await page.getByRole("button", { name: "See the whole world" }).click();
    await expect.poll(() => lastView(requests)[0]).toBe(-180);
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

  test("al pasar a mapa claro se conservan incendios, capas y posición", async ({ page }) => {
    const layers: string[] = [];
    page.on("request", (r) => r.url().includes("msg_fes") && layers.push(r.url()));
    const requests = await open(page, { country: "ES", fires: [CENTRO] });
    await expectFlameInCentre(page);
    await page.getByText("Layers").click();
    await page.getByRole("checkbox", { name: /EUMETSAT fire detections/ }).check();
    await page.getByText("Layers").click();
    await expect.poll(() => layers.length).toBeGreaterThan(0);
    const [view, before] = [lastView(requests), layers.length];
    await page.getByRole("button", { name: "Map", exact: true }).click();
    await expect(page.getByRole("button", { name: "Map", exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect.poll(() => layers.length).toBeGreaterThan(before);
    await expectFlameInCentre(page);
    expect(lastView(requests)).toEqual(view);
  });

  test("con el mapa base caído siguen la lista, la búsqueda y la vista satélite", async ({ page }) => {
    await open(page, { country: "ES", fires: [CENTRO] });
    await page.route(/cartocdn|arcgisonline/, (route) => route.abort());
    await page.reload();
    await expect(page.getByRole("button", { name: /Centro/ })).toBeVisible();
    await expectFlameInCentre(page);
    await page.getByRole("button", { name: "Map", exact: true }).click();
    await expect(page.getByRole("button", { name: "Satellite", exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText(/light map could not be loaded/)).toBeVisible();
    await search(page).fill("Perth");
    await expect(page.getByRole("option")).toHaveCount(3);
  });

  test("avisa si la zona tiene más de 1.000 incendios", async ({ page }) => {
    await open(page, { truncated: true });
    await expect(page.getByText(/of 6,134/)).toBeVisible();
  });

  test("sin incendios en la zona, lo dice", async ({ page }) => {
    await open(page, { empty: true, country: "IS" });
    await expect(page.getByText(/No active fires in this view/).filter({ visible: true })).toHaveCount(1);
    await expect(page.getByRole("button", { name: "See the whole world" })).toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByText(/No active fires in this view/).filter({ visible: true })).toHaveCount(1);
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
    await expect(page.getByRole("option")).toHaveCount(3);
    await expect(page.getByRole("option", { name: /Scotland, United Kingdom/ })).toBeVisible();
    await expect(page.getByRole("option", { name: /Ontario, Canada/ })).toBeVisible();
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
    await expect(page.getByRole("region", { name: "Answer" })).toContainText(/The nearest one is [\d,]+ km away, in Northam/);
  });

  test("si falla la consulta, lo dice y la lista no se presenta como cercana", async ({ page }) => {
    await open(page, { failNear: true });
    await search(page).fill("Perth");
    await page.getByRole("option").first().click();
    await expect(page.getByRole("region", { name: "Answer" })).toContainText("could not be checked");
    await expect(page.getByRole("heading", { name: "Latest in this view" })).toBeVisible();
  });

  for (const [name, longitude, latitude, placeCountry, text] of [
    ["en Canarias", -15.43, 28.12, "ES", "call 112"],
    ["en Tánger con conexión española", -5.8, 35.77, "MA", "your local emergency number"],
  ] as const) {
    test(`el aviso de emergencias usa el país de la posición: ${name}`, async ({ page, context }) => {
      await context.grantPermissions(["geolocation"]);
      await context.setGeolocation({ longitude, latitude });
      await open(page, { country: "ES", placeCountry });
      await page.getByRole("button", { name: "Use my location" }).click();
      await expect(page.getByRole("region", { name: "Answer" })).toContainText(text);
    });
  }

  test("pasar el ratón por una llama no quita el foco del buscador", async ({ page }) => {
    await open(page, { country: "ES", fires: [CENTRO] });
    await search(page).focus();
    await expectFlameInCentre(page);
    await expect(search(page)).toBeFocused();
  });

  test("al cerrar la lista en móvil, el foco vuelve a su botón", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page);
    const button = page.getByRole("button", { name: "Fire list" });
    await button.click();
    await page.keyboard.press("Escape");
    await expect(button).toBeFocused();
    await button.click();
    await page.getByRole("button", { name: "Close the list" }).click();
    await expect(button).toBeFocused();
  });

  test("la respuesta se anuncia a los lectores de pantalla", async ({ page }) => {
    await open(page);
    await search(page).fill("Perth");
    await page.getByRole("option").first().click();
    await expect(page.getByRole("region", { name: "Answer" }).locator("[aria-live=polite]")).toContainText("83 km");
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
  // Con el reloj parado la entrada no acaba sola: solo puede cerrarla la persona.
  const skips: [string, (page: Page) => Promise<void>][] = [
    ["el botón", (page) => page.getByRole("button", { name: "Skip intro" }).click()],
    ["Escape", (page) => page.keyboard.press("Escape")],
    ["un toque", (page) => page.mouse.click(640, 200)],
  ];
  for (const [name, skip] of skips) {
    test(`la entrada se salta con ${name}`, async ({ page }) => {
      await page.clock.install();
      await page.clock.pauseAt(new Date(Date.now() + 60_000));
      await open(page, { tour: true, country: "ES" });
      await expect(page.locator(".maplibregl-canvas")).toBeAttached();
      await expect(tourDialog(page)).toBeHidden();
      await skip(page);
      await expect(tourDialog(page)).toBeVisible();
    });
  }

  test("el recorrido se hace con el teclado y se puede saltar", async ({ page }) => {
    await open(page, { country: "ES" }, "/?tour=1");
    await expect(tourDialog(page)).toBeFocused();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await expect(tourDialog(page)).toContainText("2 of 3");
    await tourDialog(page).getByRole("button", { name: "Skip", exact: true }).click();
    await expect(tourDialog(page)).toBeHidden();
    await expect(search(page)).toBeFocused();
    await page.goto("/");
    await expect(search(page)).toBeVisible();
    await expect(tourDialog(page)).toBeHidden();
  });

  for (const reducedMotion of ["reduce", "no-preference"] as const) {
    test(`llamas con movimiento ${reducedMotion === "reduce" ? "reducido: quietas" : "normal: animadas"}`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion });
      await open(page, { country: "ES", fires: [CENTRO] });
      await expectFlameInCentre(page);
      const { x, y } = await mapBox(page);
      await page.mouse.move(x + 60, y + 300);
      await expect(page.locator(".fire-popup")).toBeHidden();
      const frames = new Set<string>();
      for (let i = 0; i < 4; i++) {
        frames.add(JSON.stringify(await centreColours(page)));
        await page.waitForTimeout(230);
      }
      expect(frames.size > 1).toBe(reducedMotion === "no-preference");
    });
  }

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

  test("el código para insertar también cambia de idioma", async ({ page }) => {
    await open(page, {}, "/?lang=en");
    await page.getByRole("button", { name: "Embed the map of Spain in your site" }).click();
    await expect(page.getByRole("textbox", { name: "HTML code to embed the map" })).toHaveValue(/title="FOCOS wildfire map"/);
  });

  test("los controles del mapa están en el idioma de la página", async ({ page }) => {
    await open(page, {}, "/?lang=es");
    await expect(page.getByRole("button", { name: "Acercar" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Alejar" })).toBeVisible();
  });

  test("el aviso legal dice cuándo se borra la IP", async ({ page }) => {
    await open(page, {}, "/aviso-legal?lang=es");
    await expect(page.getByText(/Dirección IP:.*normalmente en menos de 24 horas/)).toBeVisible();
  });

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

test("FOCOS-6: los botones del mapa, el panel y el recorrido miden al menos 44 px", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, { country: "ES" }, "/?tour=1");
  // El botón de los créditos es de MapLibre: 24 px, el mínimo de WCAG 2.2 AA.
  const small = () =>
    page.locator("button:visible").evaluateAll((buttons) =>
      buttons
        .map((b) => ({ name: b.textContent || b.ariaLabel, ...b.getBoundingClientRect().toJSON() }))
        .filter((b) => b.height < 44 || (b.name?.startsWith("Zoom") && b.width < 44))
        .map((b) => b.name),
    );
  await expect(tourDialog(page)).toBeVisible();
  expect(await small()).toEqual([]);
  await page.keyboard.press("Escape");
  await search(page).fill("Perth");
  await page.getByRole("option").first().click();
  await expect(page.getByRole("region", { name: "Answer" })).toContainText("83 km");
  expect(await small()).toEqual([]);
});
