import { expect, test } from '@playwright/test'

test('only Editor and Agent remain available across workspace switches', async ({ page }) => {
  await page.route('**/api/**', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
  await page.goto('/e2e/workbench/fixture.html')
  const modes = page.getByRole('group', { name: 'Modo do workspace' })
  await expect(modes.getByRole('button')).toHaveCount(2)
  await expect(modes.getByRole('button', { name: 'Orchestrator' })).toHaveCount(0)
  await modes.getByRole('button', { name: 'Agent', exact: true }).click()
  await expect(page.locator('.composer-rich-editor')).toBeVisible()
  await modes.getByRole('button', { name: 'Editor', exact: true }).click()
  await expect(page.getByRole('tab', { name: 'app.ts', exact: true })).toBeVisible()
  await expect(page.locator('.orchestrator-workspace')).toHaveCount(0)
})
