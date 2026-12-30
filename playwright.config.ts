import { defineConfig } from "@playwright/test";

const PORT = 3111;

// Las pruebas simulan la API y los mapas de fondo: no necesitan base de datos.
export default defineConfig({
  testDir: "e2e",
  timeout: 40_000,
  workers: 2,
  use: { baseURL: `http://localhost:${PORT}`, locale: "en-US", viewport: { width: 1280, height: 800 } },
  webServer: {
    command: `npm run build && npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}/sobre`,
    timeout: 180_000,
    reuseExistingServer: !process.env.CI,
    env: { DATABASE_URL: "postgresql://test:test@localhost/test" },
  },
});
