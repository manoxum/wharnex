import { expect, test } from '@playwright/test'

test('spotlight actions expand the chip only when needed and stay keyboard operable', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('wharnex.interface-language.v1', 'pt')
    localStorage.setItem('kernl.workspace.composer-draft.v1:/workspace/Wharnex:identity-chat', JSON.stringify({
      message: 'Revê @{[see]upload|mock.png}',
    }))
  })
  await page.goto('/e2e/composer/identity.html')
  const editor = page.locator('.ql-editor')
  const chip = editor.locator('.composer-directive-chip.see')
  await expect(chip).toBeVisible()
  await expect(chip.locator('.composer-directive-chip-badge svg')).toBeVisible()
  await expect(chip).not.toContainText('SEE')

  await page.mouse.move(0, 0)
  const width = async () => (await chip.boundingBox())!.width
  const collapsed = await width()
  await chip.hover()
  await expect.poll(width).toBeGreaterThan(collapsed + 30)
  await page.mouse.move(0, 0)
  await expect.poll(width).toBeCloseTo(collapsed, 0)

  const remove = chip.getByRole('button', { name: 'Remover' })
  await remove.focus()
  await expect.poll(width).toBeGreaterThan(collapsed + 30)
  await remove.press('Enter')
  await expect(chip).toHaveCount(0)
  await expect(editor).toContainText('Revê')
})

test('attach folder chips keep their icon, label and expanding actions separate', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('wharnex.interface-language.v1', 'pt')
    localStorage.setItem('kernl.workspace.composer-draft.v1:/workspace/Wharnex:identity-chat', JSON.stringify({
      message: '@{[attach]/home/user/Pictures}',
    }))
  })
  await page.goto('/e2e/composer/identity.html')
  const chip = page.locator('.composer-directive-chip.attach')
  const badge = chip.locator('.composer-directive-chip-badge')
  await expect(badge.locator('svg')).toBeVisible()
  await expect(badge).not.toContainText('EXT')
  const label = chip.locator('.composer-directive-chip-label')
  await expect(label).toHaveText('Pictures')
  const bounds = await badge.boundingBox()
  const labelBounds = await label.boundingBox()
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(labelBounds!.x)
  await chip.hover()
  await chip.getByRole('button', { name: 'Remover', exact: true }).click()
  await expect(chip).toHaveCount(0)
})
