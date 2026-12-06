import { defineConfig, devices } from '@playwright/test';

// Las pruebas de pantallas simulan un iPhone. "webkit" usa el mismo motor que Safari
// y corre en GitHub Actions; "chromium" sirve para probar donde WebKit no está instalado.
const iphone = devices['iPhone 15 Pro'];

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 30_000,
  reporter: 'list',
  use: { baseURL: 'http://localhost:4173/catalogo-tienda/' },
  projects: [
    { name: 'webkit', use: { ...iphone, browserName: 'webkit' } },
    {
      name: 'chromium',
      use: {
        ...iphone,
        browserName: 'chromium',
        launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined },
      },
    },
  ],
  webServer: {
    command: 'npm run build && npm run preview -- --port 4173 --strictPort',
    url: 'http://localhost:4173/catalogo-tienda/',
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
