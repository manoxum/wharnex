import { expect, test } from '@playwright/test'

test('completed tasks and stopped required services have different stack states', async ({ page }) => {
  await page.goto('/e2e/docker/health/fixture.html')
  await page.getByRole('tab', { name: /^Compose/ }).click()
  const healthy = page.getByRole('button', { name: 'Expandir Compose app' })
  await expect(healthy).toContainText('1 ativo · 1 terminado')
  await healthy.click()
  await expect(page.getByRole('button', { name: 'Ver detalhes do container migration' })).toContainText('Terminado')
  await page.getByRole('button', { name: 'Expandir Compose attention' }).click()
  await expect(page.getByRole('button', { name: 'Ver detalhes do container worker' })).toContainText('Serviço parado')
  await page.screenshot({ path: '/tmp/wharnex-docker-states.png' })
})
