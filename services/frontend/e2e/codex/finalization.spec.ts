import { expect, test } from '@playwright/test'
import { closeAccounts, openCli, reportWork } from './scenarios'

for (const theme of ['dark', 'light']) {
  test(`native final diff, reported commit and version survive narrow rendering in ${theme}`, async ({ page }) => {
    await openCli(page)
    await closeAccounts(page)
    await page.evaluate(value => { document.documentElement.dataset.theme = value }, theme)
    const summary = 'Execução CLI · commit abc123 · versão v1.2.3.5'
    await reportWork(page, true, new Date(Date.now() + 100).toISOString(), summary)
    await page.getByRole('button', { name: 'Resumo e diffs', exact: true }).click()
    const review = page.getByRole('dialog', { name: 'Resumo e alterações da CLI', exact: true })
    await expect(review).toContainText(summary)
    await review.getByRole('tab', { name: 'Alterações', exact: true }).click()
    await review.getByRole('button', { name: /Comparar commits/ }).click()
    await expect(review).toContainText('committed.ts')
    await review.getByRole('button', { name: 'Voltar às alterações', exact: true }).click()
    await expect(page.getByText('Alterações aplicadas', { exact: true })).toHaveCount(0)
    await page.setViewportSize({ width: 380, height: 850 })
    await expect(review).toBeVisible()
    expect(await review.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true)
    await page.screenshot({ path: `/tmp/wharnex-cli-finalization-${theme}.png` })
  })
}
