import { defineConfig, devices } from '@playwright/test';
import path from 'path';

const TEST_DB = path.resolve(__dirname, 'test.db');

export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  expect: { timeout: 8_000 },
  fullyParallel: false, // serial so DB resets don't race
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',

  use: {
    baseURL: 'http://localhost:5173',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],

  webServer: [
    {
      // Playwright's env property handles cross-platform env vars — no cross-env needed
      command: 'npx tsx ../server/src/index.ts',
      cwd: path.resolve(__dirname, '..'),
      url: 'http://localhost:3001/api/health',
      reuseExistingServer: !process.env.CI,
      timeout: 20_000,
      env: {
        NODE_ENV: 'test',
        PORT: '3001',
        DB_PATH: TEST_DB,
      },
    },
    {
      command: 'npx vite --port 5173',
      cwd: path.resolve(__dirname, '../client'),
      url: 'http://localhost:5173',
      reuseExistingServer: !process.env.CI,
      timeout: 20_000,
    },
  ],
});
