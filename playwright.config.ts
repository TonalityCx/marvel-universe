import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './tests/e2e',
  outputDir: process.env.MCU_TEST_OUTPUT ?? './test-results',
  workers: 2,
  timeout: 30000,
  use: {
    baseURL: 'http://127.0.0.1:3020',
    screenshot: 'only-on-failure',
    channel: process.env.MCU_BROWSER || undefined,
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'mobile', use: { ...devices['iPhone 13'], defaultBrowserType: 'chromium' } },
  ],
  webServer: {
    command: 'node .output/server/index.mjs',
    url: 'http://127.0.0.1:3020',
    env: { NITRO_HOST: '127.0.0.1', NITRO_PORT: '3020' },
    timeout: 90000,
    reuseExistingServer: true,
  },
})
