import { defineConfig, mergeConfig } from 'vite'
import { resolve } from 'node:path'
import frontendConfig from '../../../vite.config'
export default defineConfig(environment => mergeConfig(frontendConfig(environment), {
  build: { outDir: '/tmp/wharnex-docker-inspection-browser', emptyOutDir: true, rollupOptions: { input: resolve(import.meta.dirname, '../health/fixture.html') } },
}))
