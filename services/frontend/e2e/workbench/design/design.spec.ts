import { expect, test } from '@playwright/test'

for (const theme of ['dark', 'light']) {
  for (const width of [720, 1440]) {
    test(`${theme} at ${width}px keeps the welcome and command search usable`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height: 900 })
      await page.route('**/api/**', (route) => route.fulfill({ json: {} }))
      await page.goto(`/e2e/workbench/fixture.html?theme=${theme}&scale=1.25`)
      const leftToggle = page.getByRole('button', { name: 'Alternar painel esquerdo', exact: true })
      if (await leftToggle.getAttribute('aria-pressed') === 'true') await leftToggle.click()
      await page.getByRole('button', { name: 'Fechar src/app.ts', exact: true }).click()
      const welcome = page.getByRole('region', { name: 'Editor sem ficheiro aberto' })
      await expect(welcome).toBeVisible()
      await expect(welcome.getByText('Pesquisar ficheiros', { exact: true })).toBeVisible()
      expect(await welcome.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true)
      await page.screenshot({ path: testInfo.outputPath('editor-welcome.png') })
      await page.getByRole('button', { name: 'Pesquisar e executar comandos', exact: true }).click()
      const palette = page.getByRole('dialog', { name: 'Pesquisar e executar comandos' })
      const search = palette.getByRole('combobox')
      await expect(search).toBeFocused()
      await search.fill('terminal')
      await expect(palette.getByRole('option').first()).toBeVisible()
      expect(await palette.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true)
      await page.screenshot({ path: testInfo.outputPath('command-search.png') })
      await search.press('Escape')
      await expect(palette).toBeHidden()
      await expect(page.getByRole('button', { name: 'Pesquisar e executar comandos', exact: true })).toBeFocused()
    })
  }
}
