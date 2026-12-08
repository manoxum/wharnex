import { expect, test } from '@playwright/test'

test('pending commits keep natural row heights in tall and narrow panels', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1000 })
  await page.goto('/e2e/git/unpushed/fixture.html')
  const rows = page.locator('[data-unpushed-commits] > li')
  await expect(rows).toHaveCount(3)
  for (const row of await rows.all()) {
    expect((await row.boundingBox())!.height).toBeLessThan(72)
  }
  const first = (await rows.first().boundingBox())!
  const last = (await rows.last().boundingBox())!
  expect(last.y - first.y).toBeLessThan(144)
  await page.screenshot({ path: '/tmp/wharnex-pending-commits.png' })
  await page.getByRole('checkbox', { name: 'Selecionar Alteração 2' }).check()
  await expect(page.getByRole('button', { name: 'Push selecionado (2)' })).toBeEnabled()
  await page.setViewportSize({ width: 390, height: 740 })
  expect(await page.locator('body').evaluate(node => node.scrollWidth)).toBeLessThanOrEqual(390)
  for (const row of await rows.all()) expect((await row.boundingBox())!.height).toBeLessThan(72)
})
