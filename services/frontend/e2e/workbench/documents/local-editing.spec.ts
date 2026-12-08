import { expect, test } from '@playwright/test'

test('search uses text from Monaco and the disabled save icon stays transparent', async ({ page }) => {
  await page.route('**/api/sessions/*/search', async (route) => {
    expect(route.request().postDataJSON()).toMatchObject({ query: 'greet' })
    await route.fulfill({ json: { matches: [], truncated: false } })
  })
  await page.goto('/e2e/workbench/fixture.html?theme=dark', { waitUntil: 'domcontentloaded' })
  await page.getByRole('tab', { name: 'app.ts', exact: true }).waitFor()
  const editor = page.locator('.monaco-editor-host')
  await expect(editor.getByText('greet', { exact: true })).toBeVisible()
  const save = page.getByRole('button', { name: 'Guardar agora' })
  await expect(save).toBeDisabled()
  await expect(save).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  await editor.getByText('greet', { exact: true }).dblclick()
  await page.keyboard.press('Control+Shift+F')
  const search = page.getByRole('textbox', { name: 'Texto a pesquisar' })
  await expect(search).toHaveValue('greet')
  expect((await search.boundingBox())!.height).toBeLessThanOrEqual(30)
  await page.getByRole('button', { name: 'Substituir…', exact: true }).click()
  const replacement = page.getByRole('textbox', { name: 'Texto de substituição' })
  await expect(replacement).toBeVisible()
  expect((await replacement.boundingBox())!.height).toBeLessThanOrEqual(30)
  const dialog = page.getByRole('dialog', { name: 'Pesquisar em todo o projeto' })
  expect((await dialog.boundingBox())!.width).toBeLessThanOrEqual(560)
  await page.setViewportSize({ width: 360, height: 640 })
  await expect(replacement).toBeVisible()
  expect(await dialog.evaluate((node) => node.scrollWidth)).toBeLessThanOrEqual(336)
})

test('opens a read-only comparison of local versions independently of Git', async ({ page }) => {
  await page.route('**/api/sessions/*/file/history?*', async (route) => {
    const params = new URL(route.request().url()).searchParams
    expect(params.get('path')).toBe('src/app.ts')
    const version = params.get('version')
    await route.fulfill({ json: version ? { content: 'const previous = "Atlas"\n' } : { versions: [
      { id: 'new', saved_at: '2026-12-08T09:00:00Z' },
      { id: 'old', saved_at: '2026-12-08T08:00:00Z' },
    ] } })
  })
  await page.goto('/e2e/workbench/fixture.html?theme=dark')
  await page.getByRole('button', { name: 'Histórico local', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Histórico local' })
  await expect(dialog.getByLabel('Versão anterior')).toHaveValue('old')
  await expect(dialog.getByLabel('Comparar com')).toHaveValue('current')
  await expect(dialog.getByLabel('Comparação de src/app.ts')).toBeVisible()
})

test('shared settings fields fit regular and narrow windows', async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 780 })
  await page.goto('/e2e/workbench/fixture.html?theme=dark')
  await page.getByRole('button', { name: 'Workspace actions', exact: true }).click()
  await page.getByRole('button', { name: 'Project settings', exact: true }).click()
  const field = page.getByRole('textbox', { name: 'Pesquisar definições', exact: true })
  await expect(field).toBeVisible()
  expect((await field.boundingBox())!.height).toBe(32)
  await page.setViewportSize({ width: 720, height: 780 })
  const category = page.getByRole('combobox', { name: 'Categoria das configurações' })
  await expect(category).toBeVisible()
  expect((await category.boundingBox())!.height).toBe(28)
})
