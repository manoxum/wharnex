import type { PlannerEngine } from './contracts'

/** The engine last chosen on this machine; a new chat starts on it instead of resetting to `whx`. */
const KEY = 'wharnex.engine.last.v1'
const ENGINES: readonly PlannerEngine[] = ['whx', 'manual', 'codex', 'claude']

export function loadLastEngine(storage: Pick<Storage, 'getItem'> = localStorage): PlannerEngine {
  try {
    const value = storage.getItem(KEY) as PlannerEngine | null
    return value && ENGINES.includes(value) ? value : 'whx'
  } catch { return 'whx' }
}

export function saveLastEngine(engine: PlannerEngine, storage: Pick<Storage, 'setItem'> = localStorage) {
  try { storage.setItem(KEY, engine) } catch { /* storage unavailable: new chats start on whx */ }
}
