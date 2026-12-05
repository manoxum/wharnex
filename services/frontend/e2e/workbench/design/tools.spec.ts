import { expect, test } from '@playwright/test'

const titles: Record<string, string> = { git: 'Git', docker: 'Docker', runtime: 'Agentes', chats: 'Gestão de chats', plan: 'Unificar a experiência das ferramentas', problems: 'Erros de execução', ui: 'Teste de UI' }
for (const width of [420, 1200]) for (const tool of Object.keys(titles)) {
  test(`${tool} retains readable content and actions at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 920 })
    await page.route('**/api/**', (route) => route.fulfill({ json: {} }))
    await page.goto(`/e2e/workbench/fixture.html?surface=tools&tool=${tool}&professional=1&theme=${width === 420 ? 'light' : 'dark'}`)
    await expect(page.getByRole('heading', { name: titles[tool], exact: true })).toBeVisible()
    if (tool === 'docker') {
      await page.getByRole('button', { name: /^Compose/ }).click()
      await page.getByRole('button', { name: 'Expandir Compose atlas' }).click()
      await expect(page.getByRole('button', { name: 'Ver detalhes do container atlas-web' })).toBeVisible()
      await page.getByRole('button', { name: 'Logs', exact: true }).click()
      await expect(page.getByText('ERROR Connection refused')).toBeVisible()
      await page.getByRole('button', { name: /^Erros/ }).click()
      await expect(page.getByText('INFO Listening on port 8080')).toBeHidden()
    }
    if (tool === 'runtime') {
      await page.getByRole('listitem').filter({ hasText: 'Worker 1' }).click()
      await expect(page.getByRole('button', { name: 'Selecionar tarefas' })).toBeVisible()
    }
    if (tool === 'chats') {
      await page.getByRole('searchbox').fill('autenticação')
      await expect(page.getByText('Preparar o lançamento do Atlas', { exact: true })).toBeHidden()
      await expect(page.getByText('Simplificar o fluxo de autenticação', { exact: true })).toBeVisible()
    }
    if (tool === 'ui') {
      await page.getByRole('checkbox', { name: 'Selecionar Pesquisar ficheiros e ações' }).check()
      await expect(page.getByRole('button', { name: /Executar selecionados/ })).toBeEnabled()
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await page.screenshot({ path: testInfo.outputPath(`${tool}-${width}.png`) })
  })
}
