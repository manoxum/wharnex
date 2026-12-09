import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { startupAppearance } from '../../../desktop/splash/appearance/index.mjs'

const require = createRequire(import.meta.url)
const setup = require('../../../../desk/desktop-shell/src/setup.js')
const source = readFileSync(new URL('../../../../desk/desktop-shell/src/setup.html', import.meta.url), 'utf8')

for (const width of [1000, 390]) {
  test(`packaged setup uses the application palette and retains its complete flow at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.evaluate(data => {
      window.wharnexSetup = {
        init: async () => data,
        validate: async () => ({}),
        save: async () => ({ ok: true }),
        onProgress: () => undefined,
        diagnose: async () => ({}),
      }
    }, { steps: setup.STEPS, values: setup.defaults() })
    const appearance = startupAppearance({ preferences: { theme: 'jetbrains-darcula', accent: 'brand' }, systemAccent: '#6e8394' })
    await page.setContent(source.replace('<html lang="pt">', `<html lang="pt" ${appearance.attributes}>`).replace('</style>', `${appearance.css}</style>`).replace('<script>', `<script>${appearance.script}`))
    const next = page.getByRole('button', { name: 'Seguinte', exact: true })
    await expect(next).toHaveCSS('color', 'rgb(255, 255, 255)')
    await expect(page.getByRole('heading', { name: 'Vamos preparar o seu workspace.' })).toBeVisible()
    await expect(page.locator('#steps [aria-current=step]')).toHaveCount(1)
    await expect(page.getByRole('listitem', { name: '1. Acesso', exact: true })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    await page.screenshot({ path: `/tmp/wharnex-installer-${width}.png` })
    await page.getByLabel('Etiqueta da instância').fill('workstation')
    for (let i = 0; i < setup.STEPS.length; i++) await next.click()
    await expect(page.getByRole('heading', { name: 'Revisão', exact: true })).toBeVisible()
    await expect(page.locator('table')).toContainText('workstation')
    await page.getByRole('button', { name: 'Voltar', exact: true }).click()
    await next.click()
    await page.getByRole('button', { name: 'Concluir e iniciar' }).click()
    await expect(page.getByRole('status')).toHaveText('Configuração concluída. A abrir o Wharnex Desk…')
  })
}
