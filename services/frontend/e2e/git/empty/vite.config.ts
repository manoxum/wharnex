import { defineConfig, mergeConfig } from 'vite'
import { resolve } from 'node:path'
import frontendConfig from '../../../vite.config'

// Use the shipped bundle and Monaco workers without development reloads during edits.
export default defineConfig(environment => mergeConfig(frontendConfig(environment), {
  build: { outDir: '/tmp/wharnex-git-review-browser', emptyOutDir: true, rollupOptions: { input: ['fixture.html', '../inspection/fixture.html', '../changes/fixture.html'].map(file => resolve(import.meta.dirname, file)) } },
}))
