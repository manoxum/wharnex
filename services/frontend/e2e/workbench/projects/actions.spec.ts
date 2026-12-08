import { expect, test } from '@playwright/test'

test('project actions use a compact header and keep long paths on one line', async ({ page }) => {
  await page.goto('/e2e/workbench/fixture.html?theme=dark')
  await page.getByRole('button', { name: 'Switch project: atlas' }).click()
  await page.getByRole('button', { name: 'Project actions for atlas' }).click()
  const menu = page.getByRole('dialog', { name: 'Projetos abertos' })
  await expect(menu.getByRole('button', { name: 'Voltar aos projetos' })).toBeVisible()
  await expect(menu.getByText('Projects', { exact: true })).toHaveCount(0)
  const box = (await menu.boundingBox())!
  expect(box.width).toBeLessThanOrEqual(320)
  expect(box.height).toBeLessThan(220)
  await expect(menu.locator('code')).toHaveCSS('white-space', 'nowrap')
  await page.screenshot({ path: '/tmp/wharnex-project-actions.png' })
  await menu.getByRole('button', { name: 'Voltar aos projetos' }).click()
  await expect(menu.getByRole('textbox', { name: 'Pesquisar projetos' })).toBeFocused()
})
