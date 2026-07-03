import { defineConfig, devices } from '@playwright/test';

const PORT = 3000;
const baseURL = `http://localhost:${PORT}`;

const DATABASE_URL =
  process.env.DATABASE_URL ?? 'postgresql://overlord:overlord@localhost:5432/overlord';
// Deterministic 32-byte base64 key for the db_encrypted secret path in e2e.
const OVERLORD_ENCRYPTION_KEY =
  process.env.OVERLORD_ENCRYPTION_KEY ?? Buffer.alloc(32, 7).toString('base64');

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  globalSetup: './e2e/global-setup.ts',
  use: { baseURL, trace: 'on-first-retry' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'pnpm build && pnpm start',
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    env: {
      E2E_BYPASS_AUTH: '1',
      DATABASE_URL,
      OVERLORD_ENCRYPTION_KEY,
      AUTH_SECRET: process.env.AUTH_SECRET ?? 'e2e-secret',
    },
  },
});
