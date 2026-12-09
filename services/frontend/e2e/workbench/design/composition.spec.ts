import { expect, test, type Page } from '@playwright/test'
import { openProjectSettings, selectWorkspaceMode } from '../projects/openExplorer'

async function openTool(page: Page, name: string) {
  const launcher = page.getByRole('button', { name: 'Pesquisar e executar comandos' })
  await launcher.click()
  const search = page.getByRole('combobox', { name: 'Pesquisar comandos' })
  await search.fill(name)
  await search.press('Enter')
}

for (const size of [{ width: 1920, height: 1080 }, { width: 1440, height: 900 }, { width: 1280, height: 800 }]) {
  test(`reference composition with live application components at ${size.width}`, async ({ page }, testInfo) => {
    await page.setViewportSize(size)
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.route('**/api/**', (route) => route.fulfill({ json: {} }))
    await page.goto('/e2e/workbench/fixture.html?palette=original&professional=1&reference=1')
    await expect(page.getByRole('tab', { name: /app.ts/ })).toBeVisible()

    await page.getByRole('tab', { name: 'Terminal', exact: true }).click()
    await expect(page.getByTestId('fixture-terminal')).toBeVisible()
    await page.screenshot({ path: testInfo.outputPath('editor-terminal.png') })
    await page.getByRole('button', { name: 'Recolher ferramentas operacionais', exact: true }).click()

    await selectWorkspaceMode(page, 'Agent')
    await openTool(page, 'Tarefas do projeto')
    await expect(page.getByRole('heading', { name: 'Tarefas do projeto', exact: true })).toBeVisible()
    await expect(page.getByRole('group', { name: 'Ações do navegador' })).toBeVisible()
    await expect(page.getByText('Revê a apresentação do projeto Atlas.', { exact: false })).toBeVisible()
    const fifo = page.getByRole('region', { name: 'Execução FIFO integrada' })
    await expect(fifo.getByRole('listitem').nth(0)).toContainText('Verificar a navegação')
    await expect(fifo.getByRole('listitem').nth(1)).toContainText('Verificar o editor')
    await expect(fifo.getByText(/0 em execução/)).toBeVisible()
    await expect(page.getByRole('textbox', { name: 'Pesquisar tarefas' })).toBeVisible()
    const composer = page.locator('form.composer')
    const toolbar = composer.getByRole('group', { name: 'Configuração da conversa' })
    const send = composer.getByRole('button', { name: 'Enviar ao agente' })
    await page.getByRole('button', { name: 'WHX settings', exact: true }).click()
    await expect(page.getByRole('combobox', { name: 'Automação de execução' })).toBeInViewport()
    await page.keyboard.press('Escape')
    await expect(toolbar).toBeVisible()
    await expect(send).toBeInViewport()
    const composerBounds = (await composer.boundingBox())!
    const sendBounds = (await send.boundingBox())!
    expect(sendBounds.y + sendBounds.height).toBeLessThanOrEqual(composerBounds.y + composerBounds.height)

    await page.screenshot({ path: testInfo.outputPath('workspace-chat-fifo.png') })

    await openProjectSettings(page)
    await page.getByRole('dialog', { name: 'Configurações', exact: true }).getByRole('button', { name: /^Contexto/ }).click()
    await expect(page.getByRole('heading', { name: 'Contexto do projeto', exact: true })).toBeVisible()
    await expect(page.getByRole('list', { name: 'Ficheiros do contexto' }).getByText('src/app.ts')).toBeVisible()
    await page.screenshot({ path: testInfo.outputPath('settings-context.png') })
    await page.getByRole('searchbox', { name: 'Pesquisar no contexto' }).fill('readme')
    await expect(page.getByRole('list', { name: 'Ficheiros do contexto' }).getByRole('listitem')).toHaveCount(1)
    await expect(page.getByRole('button', { name: 'Reconstruir', exact: true })).toBeEnabled()

    await page.goto('/e2e/workbench/fixture.html?surface=tools&tool=git&palette=original&reference=1')
    await page.getByRole('tab', { name: 'Contribuidores', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Mapa de contribuições', exact: true })).toBeVisible()
    await expect(page.getByRole('img', { name: /Commits por semana em 12 semanas/ })).toBeVisible()
    await expect(page.getByRole('listitem').filter({ hasText: 'Alice' })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await page.screenshot({ path: testInfo.outputPath('git-insights.png') })
  })
}
