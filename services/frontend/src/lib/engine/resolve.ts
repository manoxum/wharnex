import type { CliEngine, PlannerEngine, StoredEngine } from './contracts'

export const isCliEngine = (engine: unknown): engine is CliEngine => engine === 'codex' || engine === 'claude'

/** `whx` and `manual` are one backend transport mode; only CLI engines are stored on the chat. */
export function resolveEngine(chat: { engine?: StoredEngine } | undefined, transportMode?: string): PlannerEngine {
  if (isCliEngine(chat?.engine)) return chat.engine
  return transportMode === 'manual' ? 'manual' : 'whx'
}
