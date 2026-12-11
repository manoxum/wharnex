import { expect, test } from '@playwright/test'

for (const options of [
  { width: 1280, theme: 'jetbrains-darcula', scale: 1, count: 30 },
  { width: 390, theme: 'original', scale: 1, count: 30 },
  { width: 1280, theme: 'original', scale: 1.4, count: 120 },
]) {
  test(`saved conversation count stays beside its label at ${JSON.stringify(options)}`, async ({ page }) => {
    await page.setViewportSize({ width: options.width, height: 900 })
    await page.goto(`/e2e/workbench/navigation/fixture.html?theme=${options.theme}&scale=${options.scale}&count=${options.count}`)
    await page.getByRole('button', { name: 'More tools', exact: true }).click()
    const menu = page.getByRole('dialog', { name: 'More tools', exact: true })
    const row = menu.locator('[data-workspace-tool=archive]')
    const badge = row.locator('b')
    await expect(badge).toHaveText(options.count > 99 ? '99+' : '30')
    const label = (await row.locator(':scope > span').boundingBox())!
    const icon = (await row.locator(':scope > svg').boundingBox())!
    const number = (await badge.boundingBox())!
    const bounds = (await row.boundingBox())!
    expect(Math.abs(number.y + number.height / 2 - label.y - label.height / 2)).toBeLessThan(1)
    expect(Math.abs(number.y + number.height / 2 - icon.y - icon.height / 2)).toBeLessThan(1)
    expect(number.x).toBeGreaterThanOrEqual(label.x + label.width)
    expect(number.x + number.width).toBeLessThanOrEqual(bounds.x + bounds.width)
    expect(await row.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true)
    if (options.scale === 1) expect(await row.locator(':scope > span').evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true)
    await menu.screenshot({ path: `/tmp/wharnex-saved-count-${options.width}-${options.scale}.png` })
    await page.keyboard.press('Escape')
    await expect(menu).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'More tools', exact: true })).toBeFocused()
  })
}
