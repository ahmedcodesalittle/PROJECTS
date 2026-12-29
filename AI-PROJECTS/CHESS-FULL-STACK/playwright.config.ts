import { defineConfig } from '@playwright/test';

const PORT = 3100;

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  use: { baseURL: `http://localhost:${PORT}`, channel: 'chrome' },
  webServer: { command: `npm run start -- --port ${PORT}`, port: PORT, reuseExistingServer: true },
});
