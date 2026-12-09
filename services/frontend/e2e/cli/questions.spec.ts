import { expect, test } from '@playwright/test'
import { revealStatusControl } from './statusControls'

test('opens Codex queued questions, sends native selection and text, and preserves the chat draft', async ({ page }) => {
  await page.goto('/e2e/cli/fixture.html')
  await expect(page.getByLabel('Terminal interactivo')).toBeVisible()
  await (await revealStatusControl(page, 'Responder perguntas na CLI')).click()
  await expect(page.getByRole('group', { name: 'Teclas da pergunta na CLI' })).toBeVisible()
  await expect(page.locator('#terminal-input')).toContainText('\x1b[1;2D')
  await page.getByRole('button', { name: 'Opção seguinte' }).click()
  await expect(page.locator('#terminal-input')).toContainText('\x1b[B')
  await page.getByLabel('Resposta à pergunta da CLI').fill('a segunda opção')
  await page.getByRole('button', { name: 'Responder', exact: true }).click()
  await expect(page.locator('#terminal-input')).toContainText('a segunda opção')
  await expect(page.getByLabel('Resposta à pergunta da CLI')).toHaveValue('')
  await expect(page.getByRole('textbox', { name: 'Rascunho', exact: true })).toHaveValue('Mensagem preservada ao recolher')
  await page.getByRole('button', { name: 'Chat B', exact: true }).click()
  await (await revealStatusControl(page, 'Responder perguntas na CLI')).click()
  await expect(page.locator('[data-cli-chat="b"]').getByLabel('Resposta à pergunta da CLI')).toBeVisible()
  await expect(page.locator('[data-cli-chat="b"] .xterm-helper-textarea')).toBeFocused()
})

test('independent panes keep surfaces beside each other and persist disclosure and geometry', async ({ page }) => {
  await page.goto('/e2e/cli/fixture.html')
  await page.getByRole('button', { name: 'Expandir painel do terminal' }).click()
  const draft = page.getByRole('textbox', { name: 'Rascunho', exact: true })
  const divider = page.getByRole('separator', { name: 'Redimensionar composer e terminal' })
  await expect(divider).toHaveAttribute('aria-orientation', 'vertical')
  const before = await draft.boundingBox()
  const separator = await divider.boundingBox()
  expect(before!.x + before!.width).toBeLessThanOrEqual(separator!.x + 1)
  await divider.focus()
  await page.keyboard.press('ArrowRight')
  await expect(divider).toHaveAttribute('aria-valuenow', '55')
  const body = await page.locator('[data-composer-layout="split"]').boundingBox()
  const handle = await divider.boundingBox()
  await page.mouse.move(handle!.x + handle!.width / 2, handle!.y + 20)
  await page.mouse.down()
  await page.mouse.move(body!.x + body!.width * 0.65, handle!.y + 20)
  await page.mouse.up()
  await expect(divider).toHaveAttribute('aria-valuenow', '65')
  await expect(draft).toHaveValue('Mensagem preservada ao recolher')
  await page.reload()
  await expect(page.getByRole('separator', { name: 'Redimensionar composer e terminal' })).toHaveAttribute('aria-valuenow', '65')
  await expect(page.getByRole('tablist', { name: 'Composer e terminal' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Recolher painel do chat' }).click()
  await expect(draft).toBeHidden()
  await page.getByRole('button', { name: 'Expandir painel do chat' }).click()
  await expect(draft).toHaveValue('Mensagem preservada ao recolher')
})


test('context values keep their natural width beside the composer icons', async ({ page }) => {
  await page.setViewportSize({ width: 1650, height: 950 })
  await page.goto('/e2e/cli/fixture.html')
  const context = page.getByRole('button', { name: 'Compactar contexto da CLI' })
  const questions = page.getByRole('button', { name: 'Responder perguntas na CLI' })
  await expect(context).toBeVisible()
  const meterBounds = await context.boundingBox()
  const iconBounds = await questions.boundingBox()
  expect(meterBounds!.width).toBeGreaterThan(40)
  expect(iconBounds!.x).toBeGreaterThanOrEqual(meterBounds!.x + meterBounds!.width)
})


test('floating panes have a compact header, outer breathing room and one rounded surface', async ({ page }) => {
  await page.goto('/e2e/cli/fixture.html')
  await page.getByRole('button', { name: 'Expandir painel do terminal' }).click()
  const chat = page.locator('[data-composer-pane="chat"]')
  const terminal = page.locator('[data-composer-pane="terminal"]')
  const layout = page.locator('[data-composer-layout="split"]')
  const geometry = await chat.evaluate((pane) => {
    const header = pane.querySelector('header')!
    const styles = getComputedStyle(pane)
    const wrapper = pane.parentElement!.parentElement!
    return { header: header.getBoundingClientRect().height, radius: parseFloat(styles.borderRadius),
      shadow: styles.boxShadow, gutter: parseFloat(getComputedStyle(wrapper).paddingLeft) }
  })
  expect(geometry.header).toBeLessThanOrEqual(26)
  expect(geometry.radius).toBeGreaterThanOrEqual(10)
  expect(geometry.shadow).not.toBe('none')
  expect(geometry.gutter).toBeGreaterThanOrEqual(12)
  await expect(terminal.locator(':scope > header')).toHaveCount(0)
  const bounds = await layout.boundingBox()
  const terminalBounds = await terminal.boundingBox()
  expect(terminalBounds!.x + terminalBounds!.width).toBeLessThanOrEqual(bounds!.x + bounds!.width + 1)
})
