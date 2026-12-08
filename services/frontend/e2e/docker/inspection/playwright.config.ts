import { defineConfig } from '@playwright/test'
import { resolve } from 'node:path'
export default defineConfig({
  testDir: '..', testMatch: '**/*.spec.ts', workers: 2,
  outputDir: resolve(import.meta.dirname, '../../../test-results/docker-inspection'),
  use: { baseURL: 'http://127.0.0.1:5183', launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH, args: ['--no-sandbox', '--disable-dev-shm-usage'] } },
  webServer: { cwd: resolve(import.meta.dirname, '../../..'), command: 'npx vite build --config e2e/docker/inspection/vite.config.ts && npx vite preview --config e2e/docker/inspection/vite.config.ts --host 127.0.0.1 --port 5183 --strictPort', url: 'http://127.0.0.1:5183/e2e/docker/health/fixture.html', reuseExistingServer: false },
})
