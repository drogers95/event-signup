import { defineConfig } from '@playwright/test';

// Expects the app to be running already. See the README.
export default defineConfig({
  testDir: 'tests',
  timeout: 60_000,
  // Generous, because an open page only catches up with other people every 10 seconds.
  expect: { timeout: 20_000 },
  reporter: 'list',
  use: {
    baseURL: process.env.WEB_URL ?? 'http://localhost:8082',
    // Short on purpose: a message that lands off screen should fail a test.
    viewport: { width: 1000, height: 560 },
    trace: 'retain-on-failure',
  },
});
