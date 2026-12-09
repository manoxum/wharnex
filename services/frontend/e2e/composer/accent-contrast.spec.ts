import { expect, test } from '@playwright/test'

for (const surface of ['Chat', 'Editor assistant']) {
  test(`${surface} send button contrasts with the resolved accent and its disabled surface`, async ({ page }) => {
    const assistant = surface === 'Editor assistant'
    await page.goto(`/e2e/composer/identity.html?engine=whx${assistant ? '&assistant' : ''}`)
    const send = page.locator('form.composer button[type="submit"]')
    const luminance = (color: string) => {
      const channels = color.match(/\d+/g)!.map(Number).map(channel => channel / 255)
        .map(channel => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
      return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]
    }
    const colors = () => send.evaluate(button => {
      const { backgroundColor, color, opacity } = getComputedStyle(button)
      return { backgroundColor, color, opacity }
    })
    const contrast = async () => {
      const { backgroundColor, color } = await colors()
      const [low, high] = [luminance(backgroundColor), luminance(color)].sort((a, b) => a - b)
      return (high + 0.05) / (low + 0.05)
    }

    await page.evaluate(`(async () => {
      const { applyUIPreferences } = await import('/src/lib/workspace/preferences/uiPreferences.ts')
      const { applySystemAccent } = await import('/src/lib/workspace/preferences/systemAccent.ts')
      applyUIPreferences({ theme: 'jetbrains-darcula', accent: 'brand' })
      applySystemAccent('#d6a458')
    })()`)
    await expect(send).toBeDisabled()
    expect((await colors()).opacity).toBe('1')
    expect(await contrast()).toBeGreaterThanOrEqual(4.5)
    const disabled = await colors()

    await page.locator('.ql-editor').fill('Testar o contraste')
    await expect(send).toBeEnabled()
    await expect(send).toHaveCSS('background-color', 'rgb(214, 164, 88)')
    await expect(send).toHaveCSS('color', 'rgb(0, 0, 0)')
    expect(await contrast()).toBeGreaterThanOrEqual(4.5)
    await page.evaluate(`import('/src/lib/workspace/preferences/systemAccent.ts').then(({ applySystemAccent }) => applySystemAccent('#302745'))`)
    await expect(send).toHaveCSS('background-color', 'rgb(48, 39, 69)')
    await expect(send).toHaveCSS('color', 'rgb(255, 255, 255)')
    expect(await contrast()).toBeGreaterThanOrEqual(4.5)

    await page.locator('.ql-editor').fill('')
    await expect(send).toBeDisabled()
    expect(await colors()).toEqual(disabled)

    await page.locator('.ql-editor').fill('Testar as cores manuais')
    for (const accent of ['blue', 'violet', 'orange', 'rose', 'cyan']) {
      await page.evaluate(`import('/src/lib/workspace/preferences/uiPreferences.ts').then(({ applyUIPreferences }) =>
        applyUIPreferences({ theme: 'jetbrains-darcula', accent: ${JSON.stringify(accent)} }))`)
      expect(await contrast(), accent).toBeGreaterThanOrEqual(4.5)
    }
  })
}
