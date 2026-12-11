import { expect, test } from '@playwright/test'

for (const width of [1920, 1440, 1280, 800, 390]) {
  test(`history graph connects adjacent rows at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/e2e/git/inspection/fixture.html')
    await page.getByRole('tab', { name: /Histórico/ }).click()
    await expect(page.locator('.git-history-row')).toHaveCount(12)
    for (const scale of ['1', '1.3']) {
      await page.evaluate(value => document.documentElement.style.setProperty('--ui-font-scale', value), scale)
      const geometry = await page.locator('.git-history-row').evaluateAll(rows => rows.map(row => {
        const bounds = row.getBoundingClientRect()
        const graph = row.querySelector('.git-commit-graph-lines')!.getBoundingClientRect()
        return { top: bounds.top, bottom: bounds.bottom, graphTop: graph.top, graphBottom: graph.bottom }
      }))
      for (const [index, row] of geometry.entries()) {
        expect(Math.abs(row.graphTop - row.top)).toBeLessThan(0.1)
        expect(Math.abs(row.graphBottom - row.bottom)).toBeLessThan(0.1)
        if (index > 0) expect(Math.abs(geometry[index - 1].graphBottom - row.graphTop)).toBeLessThan(0.1)
      }
    }
    await page.screenshot({ path: `/tmp/wharnex-git-connected-${width}.png` })
  })
}
