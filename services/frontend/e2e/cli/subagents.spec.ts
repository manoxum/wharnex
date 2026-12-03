import { expect, test } from '@playwright/test'

test('composer counts native subagents and opens read-only live transcripts in both engines', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('wharnex.interface-language.v1', 'pt'))
  await page.goto('/e2e/cli/fixture.html')
  await page.locator('main').evaluate((main) => { main.style.maxWidth = '330px' })
  const more = page.getByRole('button', { name: 'Mais controlos da CLI' })
  for (const engine of ['codex', 'claude']) {
    if (engine === 'claude') await page.getByRole('button', { name: 'Chat B', exact: true }).click()
    await more.click()
    await page.getByRole('dialog', { name: 'Mais controlos da CLI' }).getByRole('button', { name: 'Subagentes: 1 a trabalhar' }).click()
    await expect(page.getByRole('dialog', { name: 'Subagentes da sessão' })).toBeVisible()
    await page.getByRole('button', { name: `Acompanhar ${engine} · Inspect routes` }).click()
    const dialog = page.getByRole('dialog', { name: `${engine} · Inspect routes` })
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('log', { name: 'Transcript do subagente' })).toContainText('Route inspection is in progress.')
    await dialog.getByText('Ver chamada', { exact: true }).click()
    await expect(dialog.getByText('routes.ts', { exact: true })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(more).toHaveAttribute('aria-expanded', 'true')
    await page.keyboard.press('Escape')
    await expect(more).toBeFocused()
    await expect(page.getByRole('textbox', { name: 'Rascunho', exact: true })).toHaveValue('Mensagem preservada ao recolher')
  }
})
