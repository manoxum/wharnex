import { expect, test } from '@playwright/test'
import { selectWorkspaceMode } from './projects/openExplorer'

test('only Editor and Agent remain available across workspace switches', async ({ page }) => {
  await page.route('**/api/**', route => route.fulfill({ json: {} }))
  await page.goto('/e2e/workbench/fixture.html')
  await page.getByRole('button', { name: 'Pesquisar e executar comandos' }).click()
  const options = page.getByRole('option', { name: /^(Editor|Agent)\b/ })
  await expect(options).toHaveCount(2)
  await expect(page.getByRole('option', { name: /Orchestrator/ })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await selectWorkspaceMode(page, 'Agent')
  await expect(page.locator('.composer-rich-editor')).toBeVisible()
  await selectWorkspaceMode(page, 'Editor')
  await expect(page.getByRole('tab', { name: 'app.ts', exact: true })).toBeVisible()
  await expect(page.locator('.orchestrator-workspace')).toHaveCount(0)
})
