import { expect, test } from '@playwright/test'

test('Theme accent follows the operating system in every theme preset', async ({ page }) => {
  await page.goto('/e2e/composer/identity.html')
  const results = await page.evaluate(`(async () => {
    const { applyUIPreferences, UI_THEME_REGISTRY } = await import('/src/lib/workspace/preferences/uiPreferences.ts')
    const { applySystemAccent } = await import('/src/lib/workspace/preferences/systemAccent.ts')
    const read = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim()
    const results = []
    for (const theme of UI_THEME_REGISTRY) {
      applyUIPreferences({ theme: theme.id, accent: 'brand' })
      applySystemAccent('#cc5500')
      const first = read('--theme-accent')
      applySystemAccent('#1166aa')
      const updated = read('--theme-accent')
      const foreground = read('--theme-on-primary')
      applySystemAccent()
      const fallback = read('--theme-accent')
      results.push({ theme: theme.id, first, updated, foreground, fallback })
    }
    return results
  })()`)
  expect(results).toHaveLength(6)
  for (const result of results) {
    expect(result.first, result.theme).toBe('#cc5500')
    expect(result.updated, result.theme).toBe('#1166aa')
    expect(result.foreground, result.theme).toBe('#ffffff')
    expect(result.fallback, result.theme).not.toBe('#1166aa')
  }
})
