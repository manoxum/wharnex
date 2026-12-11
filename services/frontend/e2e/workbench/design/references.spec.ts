import { expect, test } from '@playwright/test'

const sizes = [{ width: 1920, height: 1080 }, { width: 1440, height: 900 }, { width: 1280, height: 800 }]
for (const size of sizes) {
  test(`reference workbench and settings at ${size.width}`, async ({ page }, testInfo) => {
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.setViewportSize(size)
    await page.route('**/api/**', (route) => route.fulfill({ json: {} }))
    await page.goto('/e2e/workbench/fixture.html?palette=original&professional=1', { waitUntil: 'domcontentloaded' })
    await page.locator('.monaco-editor').waitFor()
    await expect(page.getByRole('button', { name: 'Fechar src/app.ts', exact: true })).toBeVisible()
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--theme-bg').trim())).toBe('#13161b')
    await page.screenshot({ path: testInfo.outputPath('editor.png') })
    await page.getByRole('button', { name: 'Pesquisar e executar comandos', exact: true }).click()
    await page.getByRole('dialog', { name: 'Pesquisar e executar comandos' }).getByRole('combobox').fill('Agent')
    await page.getByRole('option', { name: /^Agent\b/ }).click()
    await page.getByRole('button', { name: 'WHX settings', exact: true }).click()
    await expect(page.getByRole('combobox', { name: 'Automação de execução' })).toBeVisible()
    await expect(page.getByRole('combobox', { name: 'Nível de esforço' })).toBeVisible()
    await page.keyboard.press('Escape')
    await page.screenshot({ path: testInfo.outputPath('chat.png') })
    await page.getByRole('button', { name: 'Workspace actions', exact: true }).click()
    await page.getByRole('button', { name: 'Project settings', exact: true }).click()
    await expect(page.getByRole('radiogroup', { name: /Tema/ })).toBeVisible()
    await page.screenshot({ path: testInfo.outputPath('appearance.png') })
    await page.getByRole('button', { name: 'Destaque: Azul', exact: true }).click()
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--theme-accent').trim())).toBe('#3574f0')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await page.getByRole('button', { name: /^Dados locais/ }).click()
    await expect(page.getByRole('heading', { name: 'Dados e armazenamento', exact: true })).toBeVisible()
    await page.screenshot({ path: testInfo.outputPath('storage.png') })
  })
  for (const tool of ['library', 'knowledge', 'accounts', 'git', 'docker', 'runtime', 'chats', 'plan', 'problems', 'ui']) {
    test(`reference ${tool} at ${size.width}`, async ({ page }, testInfo) => {
      await page.emulateMedia({ colorScheme: 'dark' })
      await page.setViewportSize(size)
      await page.route('**/api/**', (route) => route.fulfill({ json: {} }))
      await page.goto(`/e2e/workbench/fixture.html?surface=tools&tool=${tool}&palette=original${tool === 'accounts' ? '&reference=1' : ''}`)
      await expect(page.locator('h2,h3').first()).toBeVisible()
      if (tool === 'accounts') {
        await page.getByRole('tab', { name: 'Claude Code', exact: true }).click()
        await page.getByRole('button', { name: 'Predefinida: detalhes', exact: true }).click()
        await expect(page.getByRole('button', { name: 'Entrar', exact: true })).toBeEnabled()
        await expect(page.getByRole('region', { name: 'Detalhes da conta' }).getByText('Sem sessão', { exact: true })).toBeVisible()
        await expect(page.getByRole('region', { name: 'Detalhes da conta' }).getByRole('button', { name: 'Usar', exact: true })).toHaveCount(0)
      }
      if (tool === 'knowledge') await expect(page.getByRole('button', { name: /architecture/ })).toBeVisible()
      if (tool === 'library') {
        const empty = page.getByText('Nenhum ficheiro', { exact: true })
        await expect(empty).toBeVisible()
        const box = await empty.boundingBox()
        expect(Math.abs(box!.x + box!.width / 2 - size.width / 2)).toBeLessThan(2)
        await expect(page.getByRole('button', { name: 'Carregar ficheiros', exact: true })).toBeEnabled()
        await expect(page.getByText('A carregar biblioteca de ficheiros', { exact: true })).toBeHidden()
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      await page.screenshot({ path: testInfo.outputPath(`${tool}.png`) })
    })
  }
}
