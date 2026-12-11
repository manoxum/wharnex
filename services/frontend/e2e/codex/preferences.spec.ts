import { expect, test } from '@playwright/test'
import { closeAccounts, openCli, openSettings } from './scenarios'

test('Codex restores the owning chat model, effort and update preference after UI reload', async ({ page }) => {
  await openCli(page, 'persist=1')
  await closeAccounts(page)
  let settings = await openSettings(page)
  await settings.getByRole('button', { name: 'Modelo da CLI', exact: true }).click()
  await page.getByRole('option', { name: 'GPT-6.2-Astra', exact: true }).click()
  await settings.getByRole('button', { name: 'Esforço da CLI', exact: true }).click()
  await page.getByRole('option', { name: /Máximo|Max/, exact: false }).click()
  await settings.getByRole('button', { name: 'Atualização da CLI', exact: true }).click()
  await page.getByRole('option', { name: /Automática/ }).click()
  await settings.getByRole('button', { name: 'Aplicar', exact: true }).click()
  await page.reload()
  await expect(page.getByRole('status').filter({ hasText: /^Ligado$/ })).toBeVisible()
  await closeAccounts(page)
  settings = await openSettings(page)
  await expect(settings.getByRole('button', { name: 'Modelo da CLI', exact: true })).toContainText('GPT-6.2-Astra')
  await expect(settings.getByRole('button', { name: 'Esforço da CLI', exact: true })).toContainText(/Máximo|Max/)
  await expect(settings.getByRole('button', { name: 'Atualização da CLI', exact: true })).toContainText('Automática')
  await page.setViewportSize({ width: 380, height: 850 })
  expect(await settings.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true)
})
