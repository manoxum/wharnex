import { primaryAppearance } from '../../../../../shared/appearance/index.mjs'

export function accentForeground(channels: readonly number[]) {
  return primaryAppearance(channels).foreground
}

/** Resolve the actual CSS fill, including preset and native accent overrides. */
export function syncAccentForeground() {
  if (typeof window.CSS?.supports !== 'function') return
  const root = document.documentElement
  if (!getComputedStyle(root).getPropertyValue('--theme-primary').trim()) {
    root.style.removeProperty('--resolved-accent-foreground')
    root.style.removeProperty('--resolved-primary-color')
    return
  }
  const probe = document.createElement('span')
  probe.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none;color:var(--theme-accent)'
  root.append(probe)
  const color = getComputedStyle(probe).color
  probe.remove()
  const rgb = color.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i)
  const srgb = color.match(/^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)/i)
  const channels = rgb ? rgb.slice(1, 4).map(Number) : srgb ? srgb.slice(1, 4).map(value => Number(value) * 255) : undefined
  if (channels) {
    const appearance = primaryAppearance(channels)
    root.style.setProperty('--resolved-accent-foreground', appearance.foreground)
    root.style.setProperty('--resolved-primary-color', appearance.background)
  } else {
    root.style.removeProperty('--resolved-accent-foreground')
    root.style.removeProperty('--resolved-primary-color')
  }
}
