import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/smoke',
  forbidOnly: true,
  retries: 1,
  use: { baseURL: 'https://sevelova.dev', trace: 'retain-on-failure' },
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report/production' }]]
});
