import { desktopBridge } from '../../desktop/bridge/desktop'

export function applySystemAccent(color?: string) {
  const root = document.documentElement
  if (!color || !/^#[0-9a-f]{6}$/i.test(color)) {
    root.removeAttribute('data-system-accent')
    root.style.removeProperty('--system-accent')
    root.style.removeProperty('--system-accent-foreground')
    return
  }

  root.style.setProperty('--system-accent', color)
  const channels = [1, 3, 5].map(start => {
    const value = parseInt(color.slice(start, start + 2), 16) / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  })
  const luminance = channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722
  root.style.setProperty('--system-accent-foreground', luminance > 0.179 ? '#000000' : '#ffffff')
  root.dataset.systemAccent = 'true'
}

export function initializeSystemAccent() {
  const windows = desktopBridge()?.windows
  if (!windows) return () => {}
  let active = true
  let observed = false
  const unsubscribe = windows.onSystemAccent?.(color => {
    observed = true
    applySystemAccent(color)
  })
  void windows.info().then(info => {
    if (active && !observed) applySystemAccent(info.systemAccent)
  }).catch(() => {})
  return () => { active = false; unsubscribe?.() }
}
