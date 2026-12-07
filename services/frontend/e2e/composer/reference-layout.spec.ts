import { expect, test } from '@playwright/test'

test('spotlight actions expand the chip only when needed and stay keyboard operable', async ({ page }) => {
  await page.addInitScript(() => {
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
