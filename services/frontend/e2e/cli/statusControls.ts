import type { Page } from '@playwright/test'

/** Compact CLI chrome moves controls into its shared overflow popover. */
export async function revealStatusControl(page: Page, label: string) {
  const control = page.getByRole('button', { name: label, exact: true })
  if (!await control.isVisible()) await page.getByRole('button', { name: 'Mais controlos da CLI', exact: true }).click()
  return control
}
