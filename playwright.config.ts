import { defineConfig, devices } from '@playwright/test';

// Without BASE_URL the tests start the built site themselves.
const external = process.env.BASE_URL;
const port = 14321;

export default defineConfig({
  testDir: 'tests/e2e',
  workers: 4,
  forbidOnly: !!process.env.CI,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: external ?? `http://127.0.0.1:${port}`,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: external
    ? undefined
    : {
        command: 'node ./dist/server/entry.mjs',
        env: { HOST: '127.0.0.1', PORT: String(port) },
        url: `http://127.0.0.1:${port}/`,
        ignoreHTTPSErrors: true,
      },
});
