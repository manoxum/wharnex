import { expect, test, type Page } from '@playwright/test'
import { openProjectSettings, openWorkspaceTool, selectWorkspaceMode } from '../projects/openExplorer'

async function openDesk(page: Page, size: { width: number; height: number }) {
  await page.setViewportSize(size)
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.route('**/api/**', route => route.fulfill({ json: {} }))
  await page.goto('/e2e/workbench/fixture.html?surface=desk&palette=original')
  return {
    left: page.getByRole('complementary', { name: 'Ferramentas do workspace', exact: true }),
    reader: page.locator('[data-workbench-centre]'),
  }
}

for (const size of [{ width: 1920, height: 1080 }, { width: 1440, height: 900 }, { width: 1280, height: 800 }]) {
  test(`structural workbench follows the reference compositions at ${size.width}`, async ({ page }, testInfo) => {
    const { left, reader } = await openDesk(page, size)
    await expect(page.getByRole('heading', { name: 'Tarefas do projeto', exact: true })).toBeVisible()
    await expect(reader.getByRole('button', { name: 'Ocultar assistente', exact: true })).toBeVisible()
    await page.screenshot({ path: testInfo.outputPath('01-workspace-chat.png') })

    await page.getByRole('button', { name: 'Detalhes de Rever o projeto Atlas' }).click()
    await expect(page.getByRole('complementary', { name: 'Detalhes da tarefa' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Fechar detalhes da tarefa' })).toBeFocused()
    await page.screenshot({ path: testInfo.outputPath('02-tarefa-detalhes.png') })
    await page.keyboard.press('Escape')
    await expect(page.getByRole('complementary', { name: 'Detalhes da tarefa' })).toBeHidden()

    const library = page.locator('[data-panel-side=right][data-panel-tool=library]:not([hidden])')
    await left.getByRole('button', { name: 'Biblioteca de ficheiros', exact: true }).click()
    await expect(library.getByRole('heading', { name: 'Biblioteca de ficheiros' })).toBeVisible()
    await expect(library.getByText('Nenhum ficheiro', { exact: true })).toBeVisible()
    await expect(reader.locator('[data-desk-chat]')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Tarefas do projeto', exact: true })).toBeHidden()
    await page.screenshot({ path: testInfo.outputPath('06-biblioteca.png') })

    await left.getByRole('button', { name: 'Git do projeto', exact: true }).click()
    await expect(library).toBeHidden()
    await expect(page.getByRole('heading', { name: 'Git', exact: true })).toBeVisible()
    await page.screenshot({ path: testInfo.outputPath('03-git-editor.png') })
    await page.getByRole('tab', { name: 'Contribuidores', exact: true }).click()
    const contributionMap = page.getByRole('heading', { name: 'Mapa de contribuições' })
    await expect(contributionMap).toBeVisible()
    await expect(reader.locator('[data-desk-chat]')).toBeVisible()
    await expect(library).toBeHidden()
    await expect(page.getByRole('tablist', { name: 'Secções do Git' })).toHaveAttribute('aria-orientation', 'horizontal')
    const repositoryNav = (await page.locator('[data-git-repository-nav]').boundingBox())!
    expect((await contributionMap.boundingBox())!.y).toBeGreaterThanOrEqual(repositoryNav.y + repositoryNav.height)
    const publication = page.getByRole('region', { name: 'Publicação completa do projeto' })
    const publish = publication.getByRole('button', { name: 'Publicar projeto' })
    await expect(publish).toBeDisabled()
    await expect(publish).toHaveAttribute('title', /configure um remoto antes do push/)
    const publishBounds = (await publish.boundingBox())!
    expect(publishBounds.x + publishBounds.width).toBeLessThanOrEqual(size.width)
    await page.screenshot({ path: testInfo.outputPath('11-git-insights.png') })
    await page.getByRole('tab', { name: 'Contribuidores', exact: true }).press('ArrowLeft')
    await expect(page.getByRole('tab', { name: 'Histórico', exact: false })).toHaveAttribute('aria-selected', 'true')
    await expect(reader.locator('[data-desk-chat]')).toBeVisible()

    await left.getByRole('button', { name: /Conhecimento do projeto/ }).click()
    const knowledge = page.locator('[data-panel-tool=knowledge]:not([hidden])')
    await expect(knowledge.getByText('Arquitetura do Atlas')).toBeVisible()
    expect((await knowledge.boundingBox())!.width).toBeGreaterThan(300)
    await expect(reader.locator('[data-desk-chat]')).toBeVisible()
    await page.screenshot({ path: testInfo.outputPath('04-conhecimento.png') })

    await openWorkspaceTool(page, 'Contas CLI')
    const accounts = page.locator('[data-panel-tool=cli-accounts]:not([hidden])')
    await expect(accounts.getByRole('heading', { name: 'Contas e consumo' })).toBeVisible()
    await accounts.getByRole('tab', { name: 'Claude Code' }).click()
    await accounts.getByRole('button', { name: /Predefinida: detalhes/ }).click()
    await expect(accounts.getByRole('button', { name: 'Entrar', exact: true })).toBeEnabled()
    await expect(accounts.getByRole('button', { name: 'Usar neste chat' })).toHaveCount(0)
    await page.screenshot({ path: testInfo.outputPath('07-contas-consumo.png') })

  })

  test(`Editor and settings retain the reference composition at ${size.width}`, async ({ page }, testInfo) => {
    const { reader } = await openDesk(page, size)
    // Recreate the preceding journey's final destination and account selection.
    await openWorkspaceTool(page, 'Contas CLI')
    const accounts = page.locator('[data-panel-tool=cli-accounts]:not([hidden])')
    await expect(accounts.getByRole('heading', { name: 'Contas e consumo' })).toBeVisible()
    await accounts.getByRole('tab', { name: 'Claude Code' }).click()
    await accounts.getByRole('button', { name: /Predefinida: detalhes/ }).click()

    await selectWorkspaceMode(page, 'Editor')
    await expect(reader.getByRole('tab', { name: /app.ts/ })).toBeVisible()
    await expect(reader.getByRole('button', { name: 'Ocultar assistente', exact: true })).toBeVisible()
    await page.getByRole('tab', { name: 'Terminal', exact: true }).click()
    const terminal = page.getByTestId('desk-terminal')
    const editor = reader.locator('[data-desk-editor]')
    const assistant = reader.locator('[data-desk-chat]')
    await expect(terminal).toBeVisible()
    expect((await terminal.boundingBox())!.width).toBeGreaterThan((await reader.boundingBox())!.width)
    expect((await assistant.boundingBox())!.x).toBeGreaterThan((await editor.boundingBox())!.x)
    await page.screenshot({ path: testInfo.outputPath('05-editor-terminal.png') })

    await openProjectSettings(page)
    await page.getByRole('dialog', { name: 'Configurações', exact: true }).getByRole('button', { name: /^Aparência/ }).click()
    await page.locator('summary').filter({ hasText: 'Pré-visualização' }).click()
    const preview = page.getByRole('complementary', { name: 'Pré-visualização da aparência' })
    await preview.scrollIntoViewIfNeeded()
    await expect(preview).toBeInViewport({ ratio: 0.8 })
    await page.screenshot({ path: testInfo.outputPath('09-configuracoes-aparencia.png') })
    const settings = page.getByRole('dialog', { name: 'Configurações', exact: true })
    await settings.getByRole('button', { name: /^Contexto/ }).click()
    await expect(settings.getByRole('list', { name: 'Ficheiros do contexto' })).toBeVisible()
    await page.screenshot({ path: testInfo.outputPath('08-configuracoes-contexto.png') })
    await settings.getByRole('button', { name: /^Dados locais/ }).click()
    await expect(settings.getByRole('heading', { name: 'Dados e armazenamento' })).toBeVisible()
    await page.screenshot({ path: testInfo.outputPath('10-configuracoes-dados.png') })
  })
}

test('compact Editor keeps its terminal mounted while the assistant is open', async ({ page }) => {
  await page.setViewportSize({ width: 920, height: 800 })
  await page.route('**/api/**', (route) => route.fulfill({ json: {} }))
  await page.goto('/e2e/workbench/fixture.html?surface=desk&palette=original')
  const chat = page.locator('[data-desk-chat]')
  await expect(chat.getByRole('button', { name: 'Ocultar assistente', exact: true })).toBeVisible()
  await selectWorkspaceMode(page, 'Editor')
  const editor = page.locator('[data-desk-editor]')
  await expect(chat.getByRole('button', { name: 'Ocultar assistente' })).toBeVisible()
  await expect.poll(async () => (await chat.boundingBox())!.x).toBe((await editor.boundingBox())!.x)
  await chat.getByRole('button', { name: 'Ocultar assistente' }).click()
  await page.getByRole('tab', { name: 'Terminal', exact: true }).click()
  const terminal = page.getByTestId('desk-terminal')
  await expect(terminal).toHaveAttribute('data-active', 'true')
  await editor.getByRole('button', { name: 'Mostrar assistente', exact: true }).click()
  await expect(terminal).toBeAttached()
  await expect(terminal).toBeVisible()
  await chat.getByRole('button', { name: 'Ocultar assistente' }).click()
  await expect(terminal).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(920)
})

test('compact task details open above the overlaid task list', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 800 })
  await page.route('**/api/**', (route) => route.fulfill({ json: {} }))
  await page.goto('/e2e/workbench/fixture.html?surface=desk&palette=original')
  await page.getByRole('button', { name: 'Ocultar assistente', exact: true }).click()
  const opener = page.getByRole('button', { name: 'Detalhes de Rever o projeto Atlas' })
  await opener.click()
  const close = page.getByRole('button', { name: 'Fechar detalhes da tarefa' })
  await expect(close).toBeFocused()
  await close.click()
  await expect(close).toBeHidden()
  await expect(opener).toBeFocused()
})
