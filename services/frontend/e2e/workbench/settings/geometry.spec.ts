import { expect, test } from '@playwright/test'

test('settings keep the same geometry across categories and fit a narrow window', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/e2e/workbench/fixture.html?theme=dark')
  await page.getByRole('button', { name: 'Workspace actions', exact: true }).click()
  await page.getByRole('button', { name: 'Project settings', exact: true }).click()
  const frame = page.locator('[data-workbench-settings]')
  await expect(frame).toBeVisible()
  const initial = (await frame.boundingBox())!
  for (const name of ['Composer', 'Workspace', 'Idioma', 'Dados locais', 'Aparência']) {
    await frame.getByRole('button', { name: new RegExp(`^${name}`) }).click()
    const box = (await frame.boundingBox())!
    expect(box.width).toBe(initial.width)
    expect(box.height).toBe(initial.height)
  }
  await page.screenshot({ path: '/tmp/wharnex-settings-rework.png' })
  await page.setViewportSize({ width: 390, height: 740 })
  const categories = frame.getByRole('combobox', { name: 'Categoria das configurações' })
  await expect(categories).toBeVisible()
  await categories.selectOption('workspace')
  expect(await frame.evaluate(node => node.scrollWidth)).toBeLessThanOrEqual(390)
  await expect(frame.getByRole('combobox', { name: 'Comportamento ao abrir projetos' })).toBeVisible()
})
