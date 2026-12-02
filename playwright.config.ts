import { defineConfig, devices } from '@playwright/test';

const baseURL = 'http://127.0.0.1:4173';

export default defineConfig({
  testDir: './tests',
  forbidOnly: Boolean(process.env.CI),
  // Tests share the local inventory. The reservation API spec tests concurrency explicitly.
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop', testIgnore: '**/mobile.spec.ts', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', testMatch: /mobile\.spec\.ts/, use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: 'npm start',
    env: { TRAILHEAD_DB: ':memory:', PORTFOLIO_EMAIL_TEST: '1' },
    url: baseURL,
    timeout: 15_000,
  },
});
