import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  workers: 2,
  fullyParallel: true,
  use: { baseURL: 'http://127.0.0.1:5173' },
  webServer: {
    command: 'npm run dev',
    url: 'http://127.0.0.1:5173',
    reuseExistingServer: true,
  },
})
