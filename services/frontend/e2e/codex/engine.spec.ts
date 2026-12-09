import { expect, test } from '@playwright/test'
import { closeAccounts, openCli, openSettings, reportWork } from './scenarios'

// ADR-0100 replaced the former app-server planner with an explicit human CLI.
// Keep the host activity, questions, account isolation and permission checks at
// that surface; CLI output must never claim Wharnex validation or Apply.
for (const theme of ['dark', 'light']) {
  test(`native host activity and interactive answers in ${theme}`, async ({ page }) => {
    await openCli(page)
    await closeAccounts(page)
    await page.evaluate(value => { document.documentElement.dataset.theme = value }, theme)
    await expect(page.getByRole('region', { name: 'Codex CLI', exact: true })).toContainText('Acesso ao host')
    await expect(page.locator('.xterm-rows')).toContainText('A history line 179')
    await page.getByRole('button', { name: 'Responder perguntas na CLI', exact: true }).click()
    await page.getByRole('button', { name: 'Opção seguinte', exact: true }).click()
    await expect(page.locator('#terminal-input')).toContainText('\x1b[B')
    await page.getByLabel('Resposta à pergunta da CLI').fill('Corrigir agora')
    await page.getByRole('button', { name: 'Responder', exact: true }).click()
    await expect(page.locator('#terminal-input')).toContainText('Corrigir agora')
    await expect(page.getByLabel('Resposta à pergunta da CLI')).toHaveValue('')
    await reportWork(page, true, new Date(Date.now() + 100).toISOString(), 'Retry corrigido; a CLI relata 3 testes passados.')
    await page.getByRole('button', { name: 'Resumo e diffs', exact: true }).click()
    await expect(page.getByRole('dialog', { name: 'Resumo e alterações da CLI' })).toContainText('Retry corrigido; a CLI relata 3 testes passados.')
    await expect(page.getByText(/Bundle entregue|bundle válido|Alterações aplicadas/)).toHaveCount(0)
    await page.setViewportSize({ width: 380, height: 850 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  })

  test(`native Codex account, streaming, permissions and composer in ${theme}`, async ({ page }) => {
    await openCli(page)
    await page.evaluate(value => { document.documentElement.dataset.theme = value }, theme)
    await page.getByRole('button', { name: 'Predefinida: detalhes', exact: true }).click()
    await expect(page.getByRole('region', { name: 'Detalhes da conta' })).toContainText('Sessão iniciada')
    await closeAccounts(page)
    const settings = await openSettings(page)
    await settings.getByRole('button', { name: 'Permissões da CLI', exact: true }).click()
    await page.getByRole('option', { name: /Pedir aprovação/ }).click()
    await settings.getByRole('button', { name: 'Aplicar', exact: true }).click()
    await expect(page.getByRole('region', { name: 'Codex CLI', exact: true })).toContainText('Pedir')
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('fixture-cli-frame', { detail: { name: 'A', data: '\r\nStreaming human CLI output\r\n' } })))
    await expect(page.locator('.xterm-rows')).toContainText('Streaming human CLI output')
    await expect(page.getByRole('textbox', { name: 'Rascunho', exact: true })).toHaveValue('Mensagem preservada ao recolher')
    await expect(page.getByText(/Validação concluída.*plano segue/)).toHaveCount(0)
  })
}

test('manual quota continuation chooses a different isolated account without automatic planner execution', async ({ page }) => {
  await openCli(page, 'quota=1')
  await closeAccounts(page)
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('fixture-cli-chat', { detail: { id: 'a', patch: {
    cliHold: { kind: 'limit', engine: 'codex', accountId: 'default', since: Date.now(), message: 'Fixture quota exhausted', resetAt: Date.now() + 3600000 },
  } } })))
  await expect(page.getByText('Limite de uso atingido', { exact: true })).toBeVisible()
  await expect(page.getByRole('checkbox', { name: 'Retomar automaticamente' })).not.toBeChecked()
  const settings = await openSettings(page)
  await settings.getByRole('button', { name: 'Conta da CLI', exact: true }).click()
  await page.getByRole('option', { name: 'Segunda conta', exact: true }).click()
  await expect(page.getByText('Limite de uso atingido', { exact: true })).toBeVisible()
  await settings.getByRole('button', { name: 'Aplicar', exact: true }).click()
  await expect(page.getByText('Limite de uso atingido', { exact: true })).toHaveCount(0)
  await expect(page.getByRole('status').filter({ hasText: /^Ligado$/ })).toBeVisible()
  await expect(page.getByText('Auto Evolution', { exact: true })).toHaveCount(0)
})

test('an older quota-interrupted conversation retains a reachable continuation outside long terminal output', async ({ page }) => {
  await openCli(page, 'quota=1')
  await closeAccounts(page)
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('fixture-cli-chat', { detail: { id: 'a', patch: {
    cliHold: { kind: 'limit', engine: 'codex', accountId: 'default', since: 1, message: 'Fixture quota exhausted' },
  } } })))
  const resume = page.getByRole('button', { name: 'Retomar agora', exact: true })
  await expect(resume).toBeInViewport()
  await page.getByLabel('Terminal interactivo').hover()
  await page.mouse.wheel(0, -10000)
  await expect(resume).toBeInViewport()
  await page.setViewportSize({ width: 380, height: 850 })
  await expect(resume).toBeInViewport()
  await resume.click()
  await expect(resume).toHaveCount(0)
  await expect(page.getByRole('textbox', { name: 'Rascunho', exact: true })).toHaveValue('Mensagem preservada ao recolher')
})
