import { expect, test } from '@playwright/test'

for (const width of [1180, 390, 256]) {
  test(`account header keeps refresh beside tabs and actions aligned at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width: Math.max(width, 320), height: 800 })
    await page.goto('/e2e/accounts/browser/fixture.html?locale=en')
    await page.locator('main').evaluate((node, size) => { node.style.width = `${size}px` }, width)
    const tabs = page.getByRole('tablist', { name: 'CLI engine' })
    const refresh = page.getByRole('button', { name: 'Refresh usage' })
    await expect(tabs).toBeVisible()
    await expect(refresh).toBeEnabled()
    const tabBounds = (await tabs.boundingBox())!
    const refreshBounds = (await refresh.boundingBox())!
    expect(Math.abs(tabBounds.y + tabBounds.height / 2 - refreshBounds.y - refreshBounds.height / 2)).toBeLessThan(1)
    expect(refreshBounds.x).toBeGreaterThanOrEqual(tabBounds.x + tabBounds.width)
    const add = page.getByRole('button', { name: 'Add account', exact: true })
    const importSession = page.getByRole('button', { name: 'Import session', exact: true })
    const addBounds = (await add.boundingBox())!
    const importBounds = (await importSession.boundingBox())!
    expect(addBounds.y).toBeCloseTo(importBounds.y, 1)
    expect(addBounds.height).toBeCloseTo(importBounds.height, 1)
    expect(addBounds.height).toBeLessThanOrEqual(34)
    expect(addBounds.width).toBeCloseTo(importBounds.width, 1)
    expect(addBounds.y).toBeGreaterThanOrEqual(refreshBounds.y + refreshBounds.height)
    for (const button of [add, importSession]) expect(await button.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true)
    await page.getByRole('tab', { name: 'Codex', exact: true }).press('ArrowRight')
    await expect(page.getByRole('tab', { name: 'Claude Code', exact: true })).toHaveAttribute('aria-selected', 'true')
    await page.screenshot({ path: `/tmp/wharnex-accounts-header-${width}.png` })
    expect(refreshBounds.x + refreshBounds.width).toBeLessThanOrEqual(width)
    expect(await page.getByRole('complementary', { name: 'Account list' }).evaluate(node => node.scrollWidth)).toBeLessThanOrEqual(width)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(Math.max(width, 320))
  })
}
