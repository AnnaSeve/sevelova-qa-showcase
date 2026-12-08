import { defineConfig, devices } from '@playwright/test';

const baseURL = 'http://127.0.0.1:4173';
const isCI = Boolean(process.env.CI);

// API and unit specs never open a browser; mobile specs run on a phone profile only.
const apiSpecs = /(-api|\.unit)\.spec\.ts$/;
const mobileSpecs = /mobile\.spec\.ts$/;

export default defineConfig({
  testDir: './tests',
  testIgnore: '**/smoke/**',
  forbidOnly: isCI,
  // Retries on CI surface flaky tests in the report ("flaky") without failing the build on a one-off.
  retries: isCI ? 2 : 0,
  // One worker: every spec shares the same server and in-memory database, and the
  // reservation API spec tests concurrency on purpose.
  workers: 1,
  reporter: isCI
    ? [['github'], ['list'], ['html', { open: 'never' }]]
    : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'api', testMatch: apiSpecs },
    { name: 'desktop', testIgnore: [apiSpecs, mobileSpecs, '**/smoke/**'], use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', testMatch: mobileSpecs, use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: 'pnpm start',
    env: { TRAILHEAD_DB: ':memory:', PORTFOLIO_EMAIL_TEST: '1' },
    url: baseURL,
    reuseExistingServer: false,
    timeout: 15_000,
  },
});
