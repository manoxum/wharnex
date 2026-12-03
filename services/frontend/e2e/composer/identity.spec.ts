import { expect, test } from '@playwright/test'

for (const theme of ['light', 'dark']) {
  test(`project identity stays inside the composer in ${theme} at narrow widths`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 650 })
    await page.goto('/e2e/composer/identity.html')
    await page.evaluate((theme) => { document.documentElement.dataset.theme = theme }, theme)
    const composer = page.locator('form.composer')
    const editor = page.locator('.ql-editor')
    const watermark = page.locator('.composer-project-watermark')
    await expect(watermark).toHaveText('Wharnex')
    await expect(editor).toHaveText('')
    const original = await composer.evaluate((element) => getComputedStyle(element).backgroundColor)
    await page.evaluate(() => document.documentElement.style.setProperty('--theme-accent', '#cc6633'))
    await expect.poll(() => composer.evaluate((element) => getComputedStyle(element).backgroundColor)).not.toBe(original)
    expect(await page.locator('.composer-scroll-area').evaluate((element) => getComputedStyle(element).backgroundColor)).toBe('rgba(0, 0, 0, 0)')
    await page.screenshot({ path: `/tmp/wharnex-composer-empty-${theme}.png` })
    await editor.fill('Confirmar projeto')
    await expect(watermark).toHaveCount(0)
    const status = page.getByRole('status', { name: 'Projeto ativo: Wharnex' })
    await expect(status).toBeVisible()
    const badge = (await status.boundingBox())!
    const frame = (await composer.boundingBox())!
    const text = (await editor.boundingBox())!
    expect(badge.y).toBeGreaterThanOrEqual(frame.y)
    expect(badge.y + badge.height).toBeLessThanOrEqual(text.y)
    expect(badge.x + badge.width).toBeLessThanOrEqual(frame.x + frame.width)
    await page.screenshot({ path: `/tmp/wharnex-composer-${theme}.png` })
    await editor.fill('')
    await expect(watermark).toHaveText('Wharnex')
  })
}

test('keeps long project names readable at increased UI scale', async ({ page }) => {
  const project = 'projeto-com-um-nome-completo-muito-longo-para-confirmar'
  await page.setViewportSize({ width: 390, height: 650 })
  await page.goto(`/e2e/composer/identity.html?project=/workspace/${project}`)
  await page.evaluate(() => document.documentElement.style.setProperty('--ui-font-scale', '1.5'))
  const editor = page.locator('.ql-editor')
  await editor.fill('Confirmar')
  const badge = page.getByRole('status', { name: `Projeto ativo: ${project}` })
  await expect(badge).toBeVisible()
  const bounds = (await badge.boundingBox())!
  const frame = (await page.locator('form.composer').boundingBox())!
  expect(bounds.y).toBeGreaterThanOrEqual(frame.y)
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(frame.x + frame.width)
  expect(bounds.y + bounds.height).toBeLessThanOrEqual((await editor.boundingBox())!.y)
  expect(await badge.locator('strong').evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true)
})
