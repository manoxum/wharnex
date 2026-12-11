import { expect, test } from '@playwright/test'

test('Theme accent follows the operating system in every theme preset', async ({ page }) => {
  await page.goto('/e2e/composer/identity.html')
  const results = await page.evaluate(`(async () => {
    const { applyUIPreferences, UI_THEME_REGISTRY } = await import('/src/lib/workspace/preferences/uiPreferences.ts')
    const { applySystemAccent } = await import('/src/lib/workspace/preferences/systemAccent.ts')
    const read = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim()
    const probe = document.createElement('span')
    probe.style.color = 'var(--theme-on-primary)'
    document.body.append(probe)
    const results = []
    for (const theme of UI_THEME_REGISTRY) {
      applyUIPreferences({ theme: theme.id, accent: 'brand' })
      applySystemAccent('#cc5500')
      const first = read('--theme-accent')
      applySystemAccent('#1166aa')
      const updated = read('--theme-accent')
      const foreground = getComputedStyle(probe).color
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
    expect(result.foreground, result.theme).toBe('rgb(255, 255, 255)')
    expect(result.fallback, result.theme).not.toBe('#1166aa')
  }
})

test('quick appearance follows native changes while retaining a manual accent and fitting narrow windows', async ({ page }) => {
  await page.setViewportSize({ width: 960, height: 800 })
  await page.goto('/e2e/workbench/fixture.html?surface=desk&lang=en')
  await page.evaluate(`(async () => {
    const { initializeSystemAccent } = await import('/src/lib/workspace/preferences/systemAccent.ts')
    window.wharnessDesktop.windows = {
      ...window.wharnessDesktop.windows,
      info: async () => ({ systemAccent: '#336699' }),
      onSystemAccent: callback => {
        const listener = event => callback(event.detail)
        window.addEventListener('fixture-system-accent', listener)
        return () => window.removeEventListener('fixture-system-accent', listener)
      },
    }
    initializeSystemAccent()
  })()`)
  const trigger = page.getByRole('button', { name: 'Quick appearance', exact: true })
  await trigger.click()
  const popup = page.getByRole('dialog', { name: 'Quick appearance', exact: true })
  const compactBounds = (await popup.boundingBox())!
  expect(compactBounds.width).toBeLessThanOrEqual(300)
  expect(compactBounds.height).toBeLessThan(240)
  expect(compactBounds.height).toBeLessThan(200)
  const theme = popup.getByRole('combobox', { name: 'Interface theme' })
  const content = popup.getByRole('combobox', { name: 'Content color scheme' })
  const accents = popup.getByRole('group', { name: 'Accent color', exact: true })
  await expect(accents).toBeVisible()
  const swatches = await accents.getByRole('button').all()
  expect(swatches).toHaveLength(6)
  const swatchBounds = await Promise.all(swatches.map(button => button.boundingBox()))
  for (const bounds of swatchBounds) expect(bounds!.y).toBeCloseTo(swatchBounds[0]!.y, 1)
  await expect(content).toBeVisible()
  const themeBounds = (await theme.boundingBox())!
  const contentBounds = (await content.boundingBox())!
  expect(themeBounds.x).toBeCloseTo(contentBounds.x)
  expect(themeBounds.width).toBeCloseTo(contentBounds.width)
  await expect(popup.getByText('Toolbars', { exact: true })).toHaveCount(0)
  const system = popup.getByRole('button', { name: 'Accent: System', exact: true })
  await system.click()
  const accent = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--theme-accent').trim())
  await expect.poll(accent).toBe('#336699')
  await expect(system).toHaveAccessibleDescription('Uses your operating system’s accent color.')
  const selectedName = accents.getByText('System', { exact: true })
  const selectedNameBounds = (await selectedName.boundingBox())!
  expect(selectedNameBounds.y + selectedNameBounds.height).toBeLessThanOrEqual(swatchBounds[0]!.y)
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('fixture-system-accent', { detail: '#cc5500' })))
  await expect.poll(accent).toBe('#cc5500')
  const blue = accents.getByRole('button', { name: 'Accent: Blue', exact: true })
  await blue.click()
  await expect(blue).toHaveAttribute('aria-pressed', 'true')
  await expect(accents.getByText('Blue', { exact: true })).toBeVisible()
  await expect(system).toHaveAttribute('aria-pressed', 'false')
  const manual = await accent()
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('fixture-system-accent', { detail: '#22aa77' })))
  await expect(system.locator('span').first()).toHaveCSS('background-color', 'rgb(34, 170, 119)')
  await expect.poll(accent).toBe(manual)
  await system.click()
  await expect.poll(accent).toBe('#22aa77')
  await page.setViewportSize({ width: 320, height: 700 })
  await expect(system).toBeVisible()
  const bounds = await popup.boundingBox()
  expect(bounds!.x).toBeGreaterThanOrEqual(0)
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(320)
  await popup.screenshot({ path: '/tmp/wharnex-appearance-system-narrow.png' })
  await page.keyboard.press('Escape')
  await page.evaluate(`(async () => {
    const { applyUIPreferences, loadUIPreferences } = await import('/src/lib/workspace/preferences/uiPreferences.ts')
    applyUIPreferences({ ...loadUIPreferences(), scale: 1.6 })
  })()`)
  await trigger.click()
  await expect(popup).toHaveCSS('--ui-font-scale', '1.92')
  expect((await theme.boundingBox())!.width).toBeGreaterThan(260)
  expect(await popup.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true)
  await popup.screenshot({ path: '/tmp/wharnex-appearance-system-scaled.png' })
  await page.keyboard.press('Escape')
  await expect(popup).toHaveCount(0)
  await expect(trigger).toBeFocused()
})
