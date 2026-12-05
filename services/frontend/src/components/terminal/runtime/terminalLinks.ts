import type { ILinkHandler } from '@xterm/xterm'

const OPENABLE_PROTOCOLS = new Set(['http:', 'https:'])

/** The web URL a terminal hyperlink may open, or '' for any other scheme. */
export function openableTerminalLink(uri: string) {
  try {
    const url = new URL(uri)
    return OPENABLE_PROTOCOLS.has(url.protocol) ? url.href : ''
  } catch { return '' }
}

/**
 * Replaces xterm's default hyperlink handler, which asks through the native
 * `confirm()` (forbidden by SoT/UI_UX.md) and then calls `window.open()`
 * without a URL. The Desktop window-open handler sees only `about:blank`,
 * denies it, and the link never opens. Opening the real URL lets the Desktop
 * route it to the system browser and a plain browser open a new tab.
 */
export function terminalLinkHandler(open: (url: string) => void = (url) => { window.open(url, '_blank', 'noopener,noreferrer') }): ILinkHandler {
  return {
    allowNonHttpProtocols: false,
    activate: (event, uri) => {
      const url = openableTerminalLink(uri)
      if (!url) return
      event.preventDefault()
      open(url)
    },
  }
}
