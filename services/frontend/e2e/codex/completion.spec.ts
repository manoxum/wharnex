import { expect, test } from '@playwright/test'
import { openCli, reportWork } from './scenarios'

test('native completion reaches the shared Desktop notification channel once', async ({ page }) => {
  await openCli(page, 'notifications=1')
  const notices = page.getByLabel('Notificações de conclusão')
  await expect(notices).toHaveText('0 · A aguardar conclusão')
  const at = new Date(Date.now() + 100).toISOString()
  await reportWork(page, false, at)
  await expect(notices).toHaveText('0 · A aguardar conclusão')
  await reportWork(page, true, at)
  await expect(notices).toHaveText('1 · CLI concluída')
  await expect(notices).toHaveAttribute('data-chat-id', 'a')
  await reportWork(page, true, at)
  await expect(notices).toHaveText('1 · CLI concluída')
})
