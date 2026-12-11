import { expect, test } from '@playwright/test'

test('search icon stays centred with empty and populated filters at multiple scales', async ({ page }) => {
  await page.goto('/e2e/workbench/appearance/contrast/fixture.html')
  const search = page.getByRole('searchbox', { name: 'Search knowledge' })
  for (const scale of ['1', '1.2', '1.92']) {
    await page.evaluate(value => document.documentElement.style.setProperty('--ui-font-scale', value), scale)
    for (const value of ['', 'filter']) {
      await search.fill(value)
      const input = (await search.boundingBox())!
      const icon = (await search.locator('..').locator(':scope > span > svg').boundingBox())!
      expect(Math.abs(icon.y + icon.height / 2 - input.y - input.height / 2)).toBeLessThan(0.6)
    }
  }
})

test('primary buttons pick black or white for live system and manual accents, including the fallback renderer', async ({ page }) => {
  await page.goto('/e2e/workbench/appearance/contrast/fixture.html')
  const button = page.getByRole('button', { name: 'Consolidate with GPT' })
  for (const fallback of [false, true]) {
    if (fallback) await page.evaluate(() => {
      const removeContrast = (sheet: CSSStyleSheet) => {
        for (let i = sheet.cssRules.length - 1; i >= 0; i--) {
          const rule = sheet.cssRules[i]
          if (rule instanceof CSSSupportsRule && rule.conditionText.includes('contrast-color')) sheet.deleteRule(i)
          else if ('cssRules' in rule) removeContrast(rule as unknown as CSSStyleSheet)
        }
      }
      for (const sheet of document.styleSheets) removeContrast(sheet)
    })
    for (const [accent, expected] of [['#112233', 'rgb(255, 255, 255)'], ['#ffcc00', 'rgb(0, 0, 0)'], ['#b39164', 'rgb(0, 0, 0)'], ['#005a9e', 'rgb(255, 255, 255)'], ['#007acc', 'rgb(255, 255, 255)'], ['#6e8394', 'rgb(255, 255, 255)']]) {
      await page.evaluate(async ({ accent }) => {
        const { applyUIPreferences } = await import('/src/lib/workspace/preferences/uiPreferences.ts')
        const { applySystemAccent } = await import('/src/lib/workspace/preferences/systemAccent.ts')
        applyUIPreferences({ theme: 'jetbrains-darcula', accent: 'brand' })
        applySystemAccent(accent)
      }, { accent })
      await expect(button).toHaveCSS('color', expected)
    }
    for (const [color, expected] of [['#112233', 'rgb(255, 255, 255)'], ['#ffcc00', 'rgb(0, 0, 0)']]) {
      await page.evaluate(async ({ color }) => {
        const { applyUIPreferences } = await import('/src/lib/workspace/preferences/uiPreferences.ts')
        document.documentElement.style.setProperty('--theme-accent-blue', color)
        applyUIPreferences({ theme: 'vscode-light', accent: 'blue' })
      }, { color })
      await expect(button).toHaveCSS('color', expected)
    }
  }
  await page.evaluate(async () => {
    const { applyUIPreferences } = await import('/src/lib/workspace/preferences/uiPreferences.ts')
    const { applySystemAccent } = await import('/src/lib/workspace/preferences/systemAccent.ts')
    applyUIPreferences({ theme: 'jetbrains-darcula', accent: 'brand' })
    applySystemAccent('#6e8394')
  })
  await expect(button).toHaveCSS('color', 'rgb(255, 255, 255)')
  await page.screenshot({ path: '/tmp/wharnex-knowledge-filter-contrast.png' })
})
