import { expect, test } from '@playwright/test'

for (const locale of ['en', 'pt']) {
  test(`accounts use one locale and single pane dividers in ${locale}`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(`/e2e/workbench/fixture.html?surface=tools&tool=accounts&lang=${locale}`)
    await expect(page.getByText(locale === 'en' ? 'Select an account' : 'Selecione uma conta')).toBeVisible()
    await expect(page.getByPlaceholder(locale === 'en' ? 'Find an account…' : 'Procurar uma conta…')).toBeVisible()
    await expect(page.getByRole('button', { name: locale === 'en' ? 'Add account' : 'Adicionar conta' })).toBeVisible()
    const list = page.getByRole('complementary', { name: locale === 'en' ? 'Account list' : 'Lista de contas' })
    const details = page.getByRole('region', { name: locale === 'en' ? 'Account details' : 'Detalhes da conta' })
    expect(await list.evaluate(element => getComputedStyle(element).borderLeftWidth)).toBe('0px')
    expect(await details.evaluate(element => getComputedStyle(element).borderLeftWidth)).toBe('0px')
    expect(await list.evaluate(element => getComputedStyle(element).borderRightWidth)).toBe('1px')
    await page.screenshot({ path: `/tmp/wharnex-accounts-pane-${locale}.png` })
  })
}

test('editor supporting panel adds no repeated left contour', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/e2e/workbench/fixture.html?surface=desk&lang=en', { waitUntil: 'domcontentloaded' })
  await page.locator('[data-workspace-tool=project]').first().click()
  const drawer = page.locator('[data-panel-tool=project]:not([hidden])')
  await expect(drawer).toBeVisible()
  expect(await drawer.evaluate(element => getComputedStyle(element).borderLeftWidth)).toBe('0px')
  expect(await drawer.evaluate(element => getComputedStyle(element).borderTopLeftRadius)).toBe('0px')
  await page.getByRole('button', { name: 'Open package.json', exact: true }).click()
  await page.getByRole('tab', { name: 'package.json', exact: true }).waitFor()
  const editor = page.locator('.editor-area:visible')
  await expect(editor).toBeVisible()
  expect(await editor.evaluate(element => getComputedStyle(element).borderLeftWidth)).toBe('0px')
  await expect(page.getByText('Isolated context', { exact: true })).toBeVisible()
  await expect(page.getByText('Context ready', { exact: true })).toBeVisible()
  await expect(page.getByText('You', { exact: true })).toBeVisible()
  await page.screenshot({ path: '/tmp/wharnex-editor-pane-border.png' })
})
