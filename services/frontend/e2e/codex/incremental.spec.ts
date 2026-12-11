import { expect, test } from '@playwright/test'
import { openCli } from './scenarios'

// ADR-0100 retired the app-server queue: CLI guidance is human Host PTY input,
// never an automated Wharnex planner operation or a Policy plan.
test('running Codex accepts human guidance at its own PTY and retains the separate composer draft', async ({ page }) => {
  const writes: string[] = []
  await page.route('**/api/**', route => {
    if (route.request().method() === 'POST') writes.push(new URL(route.request().url()).pathname)
    return route.fulfill({ json: { items: [], files: [], artifacts: [] } })
  })
  await openCli(page)
  const terminal = page.getByLabel('Terminal interactivo')
  await terminal.click({ position: { x: 100, y: 100 } })
  await page.keyboard.type('Inclua também um teste de regressão.')
  await page.keyboard.press('Enter')
  await expect(page.locator('#terminal-input')).toContainText('Inclua também um teste de regressão.\r')
  await page.keyboard.type('Pedido para executar depois.')
  await page.keyboard.press('Enter')
  await expect(page.locator('#terminal-input')).toContainText('Pedido para executar depois.\r')
  await expect(page.getByRole('textbox', { name: 'Rascunho', exact: true })).toHaveValue('Mensagem preservada ao recolher')
  expect(writes).toEqual([])
})
