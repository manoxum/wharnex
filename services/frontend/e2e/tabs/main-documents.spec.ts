import { expect, test } from '@playwright/test'
import { mainDocumentChrome } from './reference/mainDocumentChrome'

for (const theme of ['light', 'dark']) {
  test(`document dimensions and palette match the main implementation in ${theme}`, async ({ page }) => {
    await page.route('**/ui-testing*', (route) => route.fulfill({ json: { tests: [], guides: [], environments: [], runs: [], design_tasks: [], config: {}, manuals: [] } }))
    await page.route('**/automation-holds*', (route) => route.fulfill({ json: { holds: [] } }))
    await page.goto('/e2e/tabs/fixture.html')
    await page.evaluate((theme) => {
      document.documentElement.dataset.theme = theme
      document.documentElement.style.setProperty('--ui-font-scale', '1.3')
    }, theme)
    const comparison = await page.evaluate(async ({ css }) => {
      const host = document.createElement('div')
      host.style.cssText = 'position:fixed;left:-10000px;top:0;width:800px'
      document.body.append(host)
      const reference = host.attachShadow({ mode: 'open' })
      reference.innerHTML = `<style>${css}</style><div class="editor-tabs-scroll"></div>`
      const strip = reference.querySelector('.editor-tabs-scroll')!
      const pairs = Array.from(document.querySelectorAll<HTMLElement>('[aria-label="Ficheiros abertos"] [data-resource-tab]')).map(group => {
        const tab = group.querySelector<HTMLElement>('[role=tab]')!
        const main = document.createElement('div')
        main.className = `editor-document ${tab.getAttribute('aria-selected') === 'true' ? 'active' : ''}`
        const mainTab = document.createElement('button')
        const icon = document.createElement('span')
        icon.dataset.icon = ''; icon.innerHTML = tab.querySelector('[data-tab-icon]')!.innerHTML
        const title = document.createElement('span')
        title.dataset.title = ''; title.textContent = tab.getAttribute('aria-label')
        mainTab.append(icon, title)
        if (tab.querySelector('.dirty-dot')) mainTab.insertAdjacentHTML('beforeend', '<span class="editor-dirty"><i class="dirty-dot"></i></span>')
        main.append(mainTab)
        main.insertAdjacentHTML('beforeend', '<span class="editor-tab-close">×</span>')
        strip.append(main)
        return { group, tab, main, mainTab }
      })
      await document.fonts.ready
      // Both copies keep the original transitions; sample their settled appearance.
      await new Promise((resolve) => setTimeout(resolve, 250))
      const sample = (element: HTMLElement, typography: HTMLElement = element) => {
        const style = getComputedStyle(element)
        const font = getComputedStyle(typography)
        return { width: element.getBoundingClientRect().width, height: element.getBoundingClientRect().height,
          background: style.backgroundColor, color: style.color, fontSize: font.fontSize,
          fontFamily: font.fontFamily, fontWeight: font.fontWeight }
      }
      return pairs.map(({ group, tab, main, mainTab }) => ({ current: sample(group, tab), main: sample(main, mainTab) }))
    }, { css: mainDocumentChrome, theme })
    for (const pair of comparison) expect(pair.current).toEqual(pair.main)
  })
}
