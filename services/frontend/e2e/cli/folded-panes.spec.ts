import { expect, test } from '@playwright/test'

test('folded panes use spaced launchers and never leave a full-height side rail', async ({ page }) => {
  await page.goto('/e2e/cli/fixture.html')
  const chat = page.locator('[data-composer-pane="chat"]')
  const terminal = page.locator('[data-composer-pane="terminal"]')
  const draft = page.getByRole('textbox', { name: 'Rascunho', exact: true })
  const assertCompact = async (pane: typeof chat) => {
    const geometry = await pane.evaluate((element) => {
      const rect = element.getBoundingClientRect()
      const style = getComputedStyle(element)
      return { height: rect.height, width: rect.width, background: style.backgroundColor, shadow: style.boxShadow }
    })
    expect(geometry.height).toBe(28)
    expect(geometry.width).toBe(28)
    expect(geometry.background).toBe('rgba(0, 0, 0, 0)')
    expect(geometry.shadow).toBe('none')
  }
  await assertCompact(terminal)
  await page.getByRole('button', { name: 'Recolher painel do chat' }).click()
  const chatLauncher = page.getByRole('button', { name: 'Expandir painel do chat' })
  const terminalLauncher = page.getByRole('button', { name: 'Expandir painel do terminal' })
  await expect(chatLauncher).toHaveText('Chat')
  await expect(terminalLauncher).toHaveText('Terminal')
  const first = (await chatLauncher.boundingBox())!
  const second = (await terminalLauncher.boundingBox())!
  expect(first.height).toBe(28)
  expect(second.y).toBe(first.y)
  expect(second.x - first.x - first.width).toBeGreaterThanOrEqual(6)
  await expect(page.getByRole('separator', { name: 'Redimensionar altura dos painéis' })).toHaveCount(0)
  await expect(page.getByRole('separator', { name: 'Redimensionar composer e terminal' })).toHaveCount(0)
  await terminalLauncher.focus()
  await page.keyboard.press('Enter')
  await assertCompact(chat)
  await expect(terminal).toHaveAttribute('data-expanded', 'true')
  await expect(draft).toBeHidden()
  await chatLauncher.click()
  await expect(draft).toHaveValue('Mensagem preservada ao recolher')
  await expect(page.getByRole('separator', { name: 'Redimensionar composer e terminal' })).toBeVisible()
  await page.getByRole('button', { name: 'Recolher painel do terminal' }).click()
  await assertCompact(terminal)
  await expect(draft).toHaveValue('Mensagem preservada ao recolher')
})
