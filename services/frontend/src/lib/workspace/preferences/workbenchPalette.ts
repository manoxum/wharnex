/** Colours shared with canvas renderers when content follows the interface. */
export function workbenchPalette() {
  const root = document.documentElement
  if (root.dataset.contentSchemePreference !== 'follow-ui') return undefined
  const style = getComputedStyle(root)
  const read = (name: string) => {
    const value = style.getPropertyValue(name).trim()
    if (/^#[\da-f]{6}$/i.test(value)) return value
    const rgb = value.match(/^rgb\(\s*(\d+)[, ]+\s*(\d+)[, ]+\s*(\d+)\s*\)$/)
    return rgb ? `#${rgb.slice(1).map(part => Number(part).toString(16).padStart(2, '0')).join('')}` : undefined
  }
  const background = read('--theme-bg'), foreground = read('--theme-text'), accent = read('--theme-accent'), surface = read('--theme-surface')
  return background && foreground && accent && surface ? { background, foreground, accent, surface } : undefined
}
