import { expect, test } from '@playwright/test'
import { startupAppearance } from '../../../desktop/splash/appearance/index.mjs'
import { splashPage } from '../../../desktop/splash/view/index.mjs'

const cases = ['original', 'jetbrains-darcula', 'jetbrains-light', 'vscode-dark', 'vscode-light', 'high-contrast'].map(theme => ({ theme, accent: 'brand', dark: true }))
cases.push({ theme: 'original', accent: 'violet', dark: false }, { theme: 'jetbrains-darcula', accent: 'orange', dark: true })
for (const { theme, accent, dark } of cases) {
  test(`startup and compilation logs use the saved ${theme}/${accent} palette`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: dark ? 'dark' : 'light' })
    await page.goto('/e2e/workbench/appearance/contrast/fixture.html')
    const palette = await page.evaluate(async ({ theme, accent }) => {
      const { applyUIPreferences } = await import('/src/lib/workspace/preferences/uiPreferences.ts')
      const { applySystemAccent } = await import('/src/lib/workspace/preferences/systemAccent.ts')
      applyUIPreferences({ theme, accent })
      applySystemAccent('#007acc')
      const probe = document.createElement('div')
      probe.style.cssText = 'background:var(--theme-bg);color:var(--theme-accent);border-color:var(--theme-surface)'
      document.body.append(probe)
      const style = getComputedStyle(probe)
      const result = { background: style.backgroundColor, accent: style.color, surface: style.borderTopColor }
      probe.remove()
      return result
    }, { theme, accent })
    await page.setViewportSize({ width: 700, height: 570 })
    await page.setContent(splashPage('', startupAppearance({ preferences: { theme, accent }, dark, systemAccent: '#007acc' })))
    await expect(page.locator('body')).toHaveCSS('background-color', palette.background)
    await expect(page.locator('.core')).toHaveCSS('background-color', palette.accent)
    await expect(page.locator('.output')).toHaveCSS('background-color', palette.surface)
    await page.evaluate(() => window.setSplashState({ status: 'Compiling frontend…', entries: [{ stream: 'stdout', time: '12:00:00', text: 'Building application' }] }))
    await page.getByRole('button', { name: 'Expand startup logs' }).click()
    await expect(page.getByText('Building application', { exact: true }).last()).toBeVisible()
    await page.screenshot({ path: `/tmp/wharnex-startup-theme-${theme}.png` })
  })
}
