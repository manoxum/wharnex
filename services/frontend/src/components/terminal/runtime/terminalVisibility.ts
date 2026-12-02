import type { Terminal } from '@xterm/xterm'
import type { FitAddon } from '@xterm/addon-fit'

/** A hidden TUI must keep its geometry; repaint it on return even if the dimensions did not change. */
export function refreshVisibleTerminal(root: HTMLElement | null, terminal: Terminal | null, fit: FitAddon | null) {
  if (!root || !terminal || !fit || root.clientWidth <= 0 || root.clientHeight <= 0) return
  try { fit.fit(); terminal.refresh(0, terminal.rows - 1) } catch { /* layout or terminal disposal in progress */ }
}
