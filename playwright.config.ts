import { defineConfig, devices } from '@playwright/test';

/**
 * Ende-til-ende-test: starter Worker (med lokal D1) og Vite, henter rigtige priser og
 * gennemgår de vigtigste flows i en mobil-browser. Kræver netadgang til Energi Data Service.
 * Kør: npm run test:e2e
 */
export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  use: {
    baseURL: 'http://localhost:5173',
    ...devices['Pixel 7'],
    locale: 'da-DK',
    timezoneId: 'Europe/Copenhagen',
  },
  webServer: [
    {
      command: 'npm run db:migrate:local --workspace @stroemnu/api && npm run dev:api',
      url: 'http://127.0.0.1:8787/api/health',
      reuseExistingServer: true,
      timeout: 120_000,
    },
    {
      command: 'npm run dev:web',
      url: 'http://localhost:5173',
      reuseExistingServer: true,
    },
  ],
});
