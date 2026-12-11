import type { Page } from '@playwright/test'

export async function openProjectExplorer(page: Page) {
  const control = page.getByRole('button', { name: 'Explorador do projeto', exact: true })
  if (await control.getAttribute('aria-pressed') !== 'true') await control.click()
}
export async function openProjectSettings(page: Page) {
  await page.getByRole('button', { name: 'Workspace actions', exact: true }).click()
  await page.getByRole('button', { name: 'Project settings', exact: true }).click()
}
export async function selectWorkspaceMode(page: Page, mode: 'Editor' | 'Agent') {
  await page.getByRole('button', { name: 'Pesquisar e executar comandos', exact: true }).click()
  await page.getByRole('dialog', { name: 'Pesquisar e executar comandos' }).getByRole('combobox').fill(mode)
  await page.getByRole('option', { name: new RegExp(`^${mode}\\b`) }).click()
}
export async function openWorkspaceTool(page: Page, label: string) {
  const control = page.getByRole('button', { name: label, exact: true })
  if (!await control.isVisible()) await page.getByRole('button', { name: 'Mais ferramentas', exact: true }).click()
  if (await control.getAttribute('aria-pressed') !== 'true') await control.click()
  else await page.keyboard.press('Escape')
}
