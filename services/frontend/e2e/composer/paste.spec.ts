import { expect, test, type Locator } from '@playwright/test'

async function paste(editor: Locator, text: string, html?: string) {
  await editor.evaluate((node, { text, html }) => {
    const data = new DataTransfer()
    data.setData('text/plain', text)
    if (html) data.setData('text/html', html)
    node.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
  }, { text, html })
}

test('pasting HTML keeps the inner paragraphs and removes blank lines at the end', async ({ page }) => {
  await page.goto('/e2e/composer/identity.html')
  const editor = page.locator('.composer-rich-editor .ql-editor')
  await editor.click()
  await paste(editor, 'Primeira linha\n\nSegunda linha\n\n  \n',
    '<p>Primeira linha</p><p><br></p><p>Segunda linha</p><p><br></p><p>&nbsp;</p><p><br></p>')
  await expect(editor.locator('p')).toHaveCount(3)
  await expect(editor.locator('p').last()).toHaveText('Segunda linha')
  await page.keyboard.type(' continua')
  await expect(editor.locator('p').last()).toHaveText('Segunda linha continua')
})

test('plain text paste replaces only the selection and preserves indentation and the draft after it', async ({ page }) => {
  await page.goto('/e2e/composer/identity.html')
  const editor = page.locator('.composer-rich-editor .ql-editor')
  await editor.click()
  await paste(editor, 'prefix OLD suffix')
  await editor.evaluate((node) => {
    const line = node.querySelector('p')!.firstChild!
    const selection = window.getSelection()!
    selection.setBaseAndExtent(line, 7, line, 10)
  })
  await paste(editor, 'um\r\n  dois\r\n  \r\n')
  await expect(editor.locator('p')).toHaveCount(2)
  await page.keyboard.type('!')
  expect(await editor.locator('p').allTextContents()).toEqual(['prefix um', '  dois! suffix'])
})
