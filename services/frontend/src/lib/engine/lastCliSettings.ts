import type { CliEngine } from './contracts'

/** The model and effort last applied to each CLI engine on this machine; new chats and engine switches start from them. */
const KEY = 'wharnex.cli.last-settings.v1'
export type LastCliSettings = { model: string; effort: string }
const EMPTY: LastCliSettings = { model: '', effort: '' }
const ENGINES: readonly CliEngine[] = ['codex', 'claude']

function read(storage: Pick<Storage, 'getItem'>): Partial<Record<CliEngine, Partial<LastCliSettings>>> {
  try {
    const parsed: unknown = JSON.parse(storage.getItem(KEY) ?? '{}')
    return parsed && typeof parsed === 'object' ? parsed as never : {}
  } catch { return {} }
}

export function loadLastCliSettings(engine: CliEngine, storage: Pick<Storage, 'getItem'> = localStorage): LastCliSettings {
  const stored = read(storage)[engine]
  return {
    model: typeof stored?.model === 'string' ? stored.model : EMPTY.model,
    effort: typeof stored?.effort === 'string' ? stored.effort : EMPTY.effort,
  }
}

export function saveLastCliSettings(engine: CliEngine, settings: Partial<LastCliSettings>, storage: Pick<Storage, 'getItem' | 'setItem'> = localStorage) {
  if (!ENGINES.includes(engine) || (settings.model === undefined && settings.effort === undefined)) return
  try {
    const all = read(storage)
    storage.setItem(KEY, JSON.stringify({ ...all, [engine]: { ...loadLastCliSettings(engine, storage), ...settings } }))
  } catch { /* storage unavailable: new chats use the CLI defaults */ }
}
