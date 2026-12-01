import type { CliEngine } from './contracts'

/** Per-engine settings kept on this machine. Update handling is Wharnex's, never the CLI's blocking prompt. */
export type CliUpdateMode = 'manual' | 'auto'
export type CliSettings = { updateMode: CliUpdateMode }
const key = (engine: CliEngine) => `wharnex.${engine}.settings.v1`

export function loadCliSettings(engine: CliEngine, storage: Pick<Storage, 'getItem'> = localStorage): CliSettings {
  try {
    const parsed = JSON.parse(storage.getItem(key(engine)) || 'null')
    return { updateMode: parsed?.updateMode === 'auto' ? 'auto' : 'manual' }
  } catch { return { updateMode: 'manual' } }
}

export function saveCliSettings(engine: CliEngine, settings: CliSettings, storage: Pick<Storage, 'setItem'> = localStorage) {
  try { storage.setItem(key(engine), JSON.stringify({ updateMode: settings.updateMode === 'auto' ? 'auto' : 'manual' })) } catch { /* storage unavailable: the default stays manual */ }
}

/** How rate-limit consumption is drawn: what is left (100% falling to 0) or what has been used. A personal, global choice. */
export type UsageView = 'remaining' | 'used'
const VIEW_KEY = 'wharnex.cli.usageView.v1'

export function loadUsageView(storage: Pick<Storage, 'getItem'> = localStorage): UsageView {
  try { return storage.getItem(VIEW_KEY) === 'used' ? 'used' : 'remaining' } catch { return 'remaining' }
}
export function saveUsageView(view: UsageView, storage: Pick<Storage, 'setItem'> = localStorage) {
  try { storage.setItem(VIEW_KEY, view === 'used' ? 'used' : 'remaining') } catch { /* the default stays */ }
}
/** The percentage to draw for a window, whichever view is chosen. */
export function displayPercent(usedPercent: number, view: UsageView): number {
  const used = Math.max(0, Math.min(100, usedPercent))
  return Math.round(view === 'remaining' ? 100 - used : used)
}
