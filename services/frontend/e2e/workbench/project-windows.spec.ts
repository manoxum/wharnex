import { expect, test } from '@playwright/test'

test('desktop uses the workspace canvas for a project window and the catalogue for a chooser', async ({ page }) => {
  await page.setViewportSize({ width: 720, height: 520 })
  await page.route('**/api/**', (route) => route.fulfill({ json: {} }))
  await page.addInitScript(() => {
    const windows = {
      info: async () => ({ windowId: 'test', windowCount: 1, maximized: true }),
      recovery: () => new URLSearchParams(location.search).get('wharnexWindowRole') === 'workspace'
        ? new Promise(() => {})
        : Promise.resolve({ active: false, projects: [], activeProject: '' }),
    }
    window.wharnessDesktop = { windows } as unknown as WharnessDesktopBridge
  })
  await page.goto('/?wharnessWindow=test&wharnexWindowRole=workspace')
  await expect(page.getByRole('status', { name: 'A restaurar o workspace' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Restore window' })).toBeVisible()
  await expect(page.getByText('Recent projects', { exact: true })).toHaveCount(0)

  await page.goto('/?wharnessWindow=test&wharnexWindowRole=chooser')
  await expect(page.getByRole('complementary', { name: 'Recent projects' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Restore window' })).toHaveCount(0)
  await expect(page.getByText('Opening workspace…')).toHaveCount(0)
})
