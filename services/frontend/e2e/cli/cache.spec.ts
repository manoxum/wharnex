import { expect, test, type Page } from '@playwright/test'
import type { CliUsageSnapshot } from '../../src/lib/transport/http/api'

async function report(page: Page, engine: 'claude' | 'codex', usage: CliUsageSnapshot | null) {
  await page.evaluate(({ engine, usage }) => {
    window.dispatchEvent(new CustomEvent('fixture-cli-usage', { detail: { engine, usage } }))
  }, { engine, usage })
}
const usage = (engine: 'claude' | 'codex', ttl = 0): CliUsageSnapshot => ({ engine, context_tokens: 10000, context_window: 200000, cache_read_tokens: 9000, cache_ttl_seconds: ttl, last_activity_at: new Date().toISOString() })

for (const theme of ['light', 'dark']) {
  test(`cache stays visible and follows the native conversation in ${theme}`, async ({ page }) => {
    test.setTimeout(60000) // The real workbench and terminal must finish loading in the review container.
    await page.setViewportSize({ width: 600, height: 850 })
    await page.goto('/e2e/cli/fixture.html')
    await page.evaluate((theme) => { document.documentElement.dataset.theme = theme }, theme)
    await page.getByRole('button', { name: 'Opções do painel Contas CLI' }).click()
    await page.getByRole('button', { name: 'Fechar painel' }).click()
    const cache = page.getByLabel('Cache do prompt', { exact: true })
    await expect(cache).toBeVisible()
    await report(page, 'codex', usage('codex'))
    await expect(cache).toHaveText('Cache 90%')
    await expect(cache).not.toHaveAttribute('role', 'timer')
    await page.getByRole('button', { name: 'Chat B', exact: true }).click()
    await report(page, 'claude', usage('claude', 3600))
    await expect(cache).toHaveText('~60m')
    await expect(cache).toHaveAttribute('title', /estimativa/)
    await expect(cache).toBeInViewport()
    await page.screenshot({ path: `/tmp/wharnex-cache-${theme}.png` })
    await report(page, 'claude', { ...usage('claude', 300), last_activity_at: new Date(Date.now() - 301000).toISOString() })
    await expect(cache).toHaveText('frio')
    await page.getByRole('button', { name: 'Chat A', exact: true }).click()
    await expect(cache).toHaveText('Cache 90%')
    await report(page, 'codex', null)
    await expect(cache).toHaveText('Cache —')
    await report(page, 'codex', { ...usage('codex'), cache_read_tokens: 0 })
    await expect(cache).toHaveText('Cache auto')
    await expect(page.locator('#terminal-input')).toHaveText('')
  })
}
