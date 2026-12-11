import { expect, type Page } from '@playwright/test'

export async function openCli(page: Page, query = '') {
  await page.setViewportSize({ width: 1650, height: 950 })
  await page.goto(`/e2e/codex/fixture.html?${query}`, { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('status').filter({ hasText: /^Ligado$/ })).toBeVisible()
}
export async function closeAccounts(page: Page) {
  await page.getByRole('button', { name: 'Opções do painel Contas CLI', exact: true }).click()
  await page.getByRole('button', { name: 'Fechar painel', exact: true }).click()
}
export async function reportWork(page: Page, completed: boolean, at: string, summary = 'CLI terminou; testes relatados pelo próprio processo.') {
  await page.evaluate(({ completed, at, summary }) => window.dispatchEvent(new CustomEvent('fixture-native-work', { detail: {
    engine: 'codex', baseline: true, work: { state: completed ? 'idle' : 'working', completed, live: true, at, cycleAt: '', tasksAt: '',
      summary: completed ? summary : '', summaryTruncated: false, tasks: [{ id: 'retry', title: 'Corrigir retry', status: completed ? 'completed' : 'in_progress', source: 'WharnexTodo' }] },
  } })), { completed, at, summary })
}
export async function openSettings(page: Page) {
  await page.getByRole('button', { name: 'Configurações da CLI', exact: true }).click()
  return page.getByRole('dialog', { name: 'Configurações da CLI', exact: true })
}
