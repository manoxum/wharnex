import { expect, test } from '@playwright/test'

test('native work events drive the green chat indicator, task progress and summary/diff review', async ({ page }) => {
  await page.setViewportSize({ width: 1650, height: 900 })
  await page.goto('/e2e/cli/fixture.html')
  await page.getByRole('textbox', { name: 'Rascunho', exact: true }).waitFor()
  const signal = async (completed: boolean) => page.evaluate((done) => window.dispatchEvent(new CustomEvent('fixture-native-work', { detail: {
    engine: 'codex', baseline: true, work: { state: done ? 'idle' : 'working', completed: done, live: true,
      at: new Date(Date.now() + 100).toISOString(), cycleAt: '', tasksAt: '', summary: done ? 'Implementation complete; tests passed.' : '', summaryTruncated: false,
      tasks: [{ id: 'one', title: 'Implement requested change', status: 'completed', source: 'WharnexTodo' }, { id: 'two', title: 'Verify the change', status: done ? 'completed' : 'in_progress', source: 'WharnexTodo' }],
    },
  } })), completed)
  await signal(false)
  const dot = page.locator('[data-chat-id="a"] [data-cli-activity]')
  await expect(dot).toHaveAttribute('data-cli-activity', 'working')
  await expect(dot).toHaveCSS('background-color', 'oklch(0.696 0.17 162.48)')
  await page.getByRole('button', { name: 'Tarefas da CLI: 1 de 2 concluídas' }).click()
  await expect(page.getByRole('dialog', { name: 'Tarefas da CLI' })).toContainText('Verify the change')
  await page.keyboard.press('Escape')
  await signal(true)
  await expect(page.getByRole('button', { name: 'Tarefas da CLI: 2 de 2 concluídas' })).toBeVisible()
  await expect(dot).toHaveAttribute('data-cli-activity', 'idle')
  await page.getByRole('button', { name: 'Resumo e diffs' }).click()
  const review = page.getByRole('dialog', { name: 'Resumo e alterações da CLI' })
  await expect(review).toContainText('Implementation complete; tests passed.')
  await review.getByRole('tab', { name: 'Alterações', exact: true }).click()
  await expect(review).toContainText('Já existiam 1 ficheiros alterados')
  await review.getByRole('button', { name: /Comparar commits/ }).click()
  await expect(review).toContainText('committed.ts')
  await review.getByRole('button', { name: 'Voltar às alterações', exact: true }).click()
  await review.getByRole('button', { name: 'Abrir diff de current.ts', exact: true }).click()
  await expect(review).toContainText('current.ts')
  await expect(review.getByRole('button', { name: 'Voltar às alterações', exact: true })).toBeVisible()
})

test('composer retains the send control at narrow split widths with the extra work indicators', async ({ page }) => {
  await page.goto('/e2e/cli/fixture.html')
  await page.getByRole('button', { name: 'Expandir painel do terminal' }).click()
  const splitter = page.getByRole('separator', { name: 'Redimensionar composer e terminal' })
  await splitter.focus(); await page.keyboard.press('Home')
  const pane = (await page.locator('[data-composer-pane="chat"]').boundingBox())!
  const send = (await page.getByRole('button', { name: 'Enviar', exact: true }).boundingBox())!
  expect(send.x).toBeGreaterThanOrEqual(pane.x)
  expect(send.x + send.width).toBeLessThanOrEqual(pane.x + pane.width)
})
