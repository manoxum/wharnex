import { expect, test, type Locator } from '@playwright/test'

async function selectionPaint(surface: Locator, accent: string) {
  return surface.evaluate((element, accent) => {
    const styles = getComputedStyle(element)
    const actual = { border: styles.borderTopColor, background: styles.backgroundColor, width: styles.borderTopWidth, radius: styles.borderRadius }
    const probe = document.createElement('span')
    probe.style.position = 'absolute'
    probe.style.color = `color-mix(in srgb, ${accent} 38%, var(--theme-border))`
    probe.style.backgroundColor = `color-mix(in srgb, ${accent} 9%, var(--theme-surface))`
    element.append(probe)
    const expected = { border: getComputedStyle(probe).color, background: getComputedStyle(probe).backgroundColor, width: '1px', radius: '8px' }
    probe.remove()
    return { actual, expected }
  }, accent)
}

for (const theme of ['light', 'dark']) {
  test(`preserves resource geometry and rounded selection in ${theme}`, async ({ page }) => {
    await page.route('**/ui-testing*', (route) => route.fulfill({ json: { tests: [], guides: [], environments: [], runs: [], design_tasks: [], config: {}, manuals: [] } }))
    await page.route('**/automation-holds*', (route) => route.fulfill({ json: { holds: [] } }))
    await page.goto('/e2e/tabs/fixture.html')
    await page.evaluate((theme) => {
      document.documentElement.dataset.theme = theme
      document.documentElement.dataset.uiTheme = 'original'
      document.documentElement.dataset.uiAccent = 'orange'
      document.documentElement.style.setProperty('--ui-font-scale', '1.3')
    }, theme)
    const terminal = page.getByRole('tablist', { name: 'Instâncias do terminal' })
    await expect(terminal).toHaveAttribute('data-density', 'full')
    expect((await terminal.boundingBox())?.height).toBe(34)
    const terminalTab = terminal.getByRole('tab', { selected: true })
    const terminalStyle = await terminalTab.evaluate((tab) => ({
      font: parseFloat(getComputedStyle(tab).fontSize), width: tab.parentElement!.getBoundingClientRect().width,
      height: tab.parentElement!.getBoundingClientRect().height,
      minWidth: getComputedStyle(tab.parentElement!).minWidth,
      maxWidth: getComputedStyle(tab.parentElement!).maxWidth,
    }))
    expect(terminalStyle.font).toBeCloseTo(10.2 * 1.3, 2)
    expect(terminalStyle.width).toBeLessThan(138)
    expect(terminalStyle.height).toBe(28)
    expect(terminalStyle.minWidth).toBe('0px')
    expect(terminalStyle.maxWidth).toBe('240px')
    const accent = await terminal.evaluate((strip) => getComputedStyle(strip).getPropertyValue('--theme-tab-active').trim())
    expect(accent).toBe('#d97706')
    const terminalSelection = await selectionPaint(terminalTab.locator('..'), 'var(--theme-tab-active)')
    expect(terminalSelection.actual).toEqual(terminalSelection.expected)
    await expect(terminalTab.locator('[data-tab-icon] svg')).toHaveCount(0)
    await expect(terminalTab.locator('[data-tab-label]')).toBeVisible()
    await expect(terminalTab.locator('[data-tab-badge]')).toHaveCount(0)
    const conversations = page.getByRole('tablist', { name: 'Conversas abertas' })
    const conversation = conversations.getByRole('tab', { name: 'Conversa inicial', exact: true })
    const conversationStyle = await conversation.evaluate((tab) => ({
      font: parseFloat(getComputedStyle(tab).fontSize), weight: getComputedStyle(tab).fontWeight,
      height: tab.parentElement!.getBoundingClientRect().height,
    }))
    expect(conversationStyle.font).toBeCloseTo(11 * 1.3, 2)
    expect(conversationStyle.weight).toBe('600')
    expect(conversationStyle.height).toBe(28)
    const conversationWidth = await conversation.evaluate((tab) => tab.parentElement!.getBoundingClientRect().width)
    const conversationLimit = await conversation.locator('..').evaluate((group) => getComputedStyle(group).maxWidth)
    expect(conversationLimit).toBe('210px')
    expect(conversationWidth).toBeLessThan(210)
    const longConversation = conversations.getByRole('tab', { name: /Conversa seguinte/ })
    const longConversationWidth = await longConversation.locator('..').evaluate((group) => group.getBoundingClientRect().width)
    expect(longConversationWidth).toBeGreaterThan(conversationWidth)
    expect(longConversationWidth).toBeLessThanOrEqual(210)
    const conversationSelection = await selectionPaint(conversation.locator('..'), 'var(--theme-tab-active)')
    expect(conversationSelection.actual).toEqual(conversationSelection.expected)
    await expect(conversation.locator('svg')).toHaveCount(0)
    await expect(conversation.locator('[data-tab-badge]')).toHaveCount(0)
    await expect(conversation.locator('[data-tab-label] + [data-tab-icon] .linked')).toBeVisible()
    await page.locator('#conversation-owner').evaluate((owner) => { owner.style.width = '160px' })
    await expect(conversations).toHaveAttribute('data-density', 'full')
    await expect(conversation.locator('[data-tab-label]')).toBeVisible()
    expect(await conversations.evaluate((strip) => strip.scrollWidth > strip.clientWidth)).toBe(true)
    await conversation.focus(); await page.keyboard.press('ArrowRight')
    await expect(conversations.getByRole('tab', { name: /Conversa seguinte/ })).toHaveAttribute('aria-selected', 'true')

    const projects = page.getByRole('tablist', { name: 'Projetos vinculados' })
    const project = projects.getByRole('tab', { name: 'alpha', exact: true })
    const projectStyle = await project.evaluate((tab) => ({
      height: tab.getBoundingClientRect().height, radius: getComputedStyle(tab).borderRadius,
      unbind: getComputedStyle(tab.parentElement!.querySelector('button:last-child')!).position,
    }))
    expect(projectStyle).toEqual({ height: 30, radius: '8px', unbind: 'absolute' })
    const projectWidth = await project.evaluate((tab) => tab.parentElement!.getBoundingClientRect().width)
    expect(projectWidth).toBeLessThan(160)
    const longProject = projects.getByRole('tab', { name: 'project-with-a-very-long-title', exact: true })
    const fullTitle = await longProject.locator('[data-tab-label]').evaluate((label) => ({
      width: label.clientWidth, textWidth: label.scrollWidth, overflow: getComputedStyle(label).textOverflow,
    }))
    expect(fullTitle.width).toBe(fullTitle.textWidth)
    expect(fullTitle.overflow).toBe('clip')
    expect(await longProject.evaluate((tab) => tab.parentElement!.getBoundingClientRect().width)).toBeGreaterThan(projectWidth)
    await expect(project.locator('[data-project-mark]')).toBeVisible()
    expect(await project.evaluate((tab) => getComputedStyle(tab).animationName)).toBe('wharnex-project-composer-pulse')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    expect(await project.evaluate((tab) => getComputedStyle(tab).animationName)).toBe('none')
    expect(await project.evaluate((tab) => getComputedStyle(tab).outlineWidth)).toBe('2px')
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await expect(projects).toHaveAttribute('data-density', 'full')
    await project.focus(); await page.keyboard.press('ArrowRight')
    const beta = projects.getByRole('tab', { name: 'beta', exact: true })
    await expect(beta).toHaveAttribute('aria-selected', 'true')
    const projectAccent = 'hsl(35 70% 48%)'
    const projectSelection = await selectionPaint(beta, projectAccent)
    await expect.poll(async () => (await selectionPaint(beta, projectAccent)).actual).toEqual(projectSelection.expected)
    await expect(projects.getByRole('button', { name: 'Desvincular beta desta janela' })).toBeVisible()
    await page.locator('#projects-owner').evaluate((owner) => { owner.style.width = '160px' })
    await expect(projects).toHaveAttribute('data-density', 'full')
    expect(await projects.evaluate((strip) => strip.scrollWidth > strip.clientWidth)).toBe(true)
    expect(await longProject.locator('[data-tab-label]').evaluate((label) => label.clientWidth)).toBe(fullTitle.width)
  })
}
