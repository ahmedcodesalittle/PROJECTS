import { defineConfig } from '@playwright/test';
import { PUBLISHABLE_KEY, SECRET_KEY } from './tests/standIn/server';

const PORT = 3100;
const STAND_IN_PORT = 54329;

/** Set here, these win over anything in .env.local, so the tests can never touch a real project. */
const env = {
  SIDELINE_BUILD: '.next-test',
  NEXT_PUBLIC_SUPABASE_URL: `http://localhost:${STAND_IN_PORT}`,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: PUBLISHABLE_KEY,
  SUPABASE_SECRET_KEY: SECRET_KEY,
  NEXT_PUBLIC_EMAIL_AUTH: 'true',
  CRON_SECRET: 'wake up',
};

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  globalSetup: './tests/standIn/start.ts',
  metadata: { standInPort: STAND_IN_PORT },
  use: { baseURL: `http://localhost:${PORT}`, channel: 'chrome' },
  webServer: {
    command: `npm run build && npm run start -- --port ${PORT}`,
    port: PORT,
    env,
    timeout: 240_000,
  },
});
